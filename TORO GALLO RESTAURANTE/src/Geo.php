<?php

/**
 * Geocodificación y cobertura de delivery.
 * Usa Nominatim (OpenStreetMap) desde el servidor y guarda caché local.
 */
final class Geo
{
    private const CACHE_TTL = 2592000; // 30 días
    private const NOMINATIM = 'https://nominatim.openstreetmap.org';
    private const USER_AGENT = 'TORO-GALLO-Delivery/1.1 (admin@torogallo.com)';

    public static function validCoords(mixed $lat, mixed $lng): bool
    {
        if (!is_numeric($lat) || !is_numeric($lng)) {
            return false;
        }
        $latitude = (float)$lat;
        $longitude = (float)$lng;
        return $latitude >= -90 && $latitude <= 90 && $longitude >= -180 && $longitude <= 180;
    }

    public static function haversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earth = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;
        return $earth * 2 * atan2(sqrt($a), sqrt(max(0.0, 1 - $a)));
    }

    /**
     * Devuelve la zona activa más cercana que cubra las coordenadas.
     * Si ninguna cubre el punto, devuelve ['zone' => zona más cercana, 'in_coverage' => false].
     */
    public static function resolveZone(float $lat, float $lng): array
    {
        $stmt = Database::pdo()->query('
            SELECT id, name, fee, eta_min, eta_max, center_lat, center_lng, radius_km
            FROM delivery_zones
            WHERE active = 1 AND center_lat IS NOT NULL AND center_lng IS NOT NULL AND radius_km > 0
        ');
        $zones = $stmt->fetchAll();
        $nearest = null;
        $nearestDistance = null;
        $covered = null;
        $coveredDistance = null;
        foreach ($zones as $zone) {
            $distance = self::haversineKm($lat, $lng, (float)$zone['center_lat'], (float)$zone['center_lng']);
            $zone['distance_km'] = round($distance, 2);
            $zone['fee'] = (float)$zone['fee'];
            $zone['eta_min'] = (int)$zone['eta_min'];
            $zone['eta_max'] = (int)$zone['eta_max'];
            if ($nearestDistance === null || $distance < $nearestDistance) {
                $nearest = $zone;
                $nearestDistance = $distance;
            }
            if ($distance <= (float)$zone['radius_km'] && ($coveredDistance === null || $distance < $coveredDistance)) {
                $covered = $zone;
                $coveredDistance = $distance;
            }
        }
        if ($covered) {
            return ['zone' => $covered, 'in_coverage' => true, 'distance_km' => $covered['distance_km']];
        }
        return [
            'zone' => $nearest,
            'in_coverage' => false,
            'distance_km' => $nearest['distance_km'] ?? null,
        ];
    }

    public static function reverse(float $lat, float $lng): array
    {
        $lat = round($lat, 6);
        $lng = round($lng, 6);
        $key = 'reverse-' . $lat . '-' . $lng;
        $cached = self::cacheGet($key);
        if ($cached !== null) {
            $cached['cached'] = true;
            return $cached;
        }
        $data = self::request('/reverse?' . http_build_query([
            'format' => 'jsonv2',
            'lat' => $lat,
            'lon' => $lng,
            'addressdetails' => 1,
            'accept-language' => 'es',
            'zoom' => 18,
        ]));
        $result = ['address' => '', 'label' => '', 'road' => '', 'cached' => false];
        if (is_array($data) && !empty($data['address']) && is_array($data['address'])) {
            $result = array_merge($result, self::formatAddress($data));
        } elseif (is_array($data) && !empty($data['display_name'])) {
            $result['address'] = mb_substr((string)$data['display_name'], 0, 480);
            $result['label'] = $result['address'];
        }
        if ($result['address'] !== '') {
            self::cacheSet($key, $result);
        }
        return $result;
    }

    public static function search(string $query): array
    {
        $query = trim(mb_substr($query, 0, 180));
        if (mb_strlen($query) < 4) {
            return [];
        }
        $key = 'search-' . md5(mb_strtolower($query));
        $cached = self::cacheGet($key);
        if ($cached !== null && isset($cached['results'])) {
            return $cached['results'];
        }
        $data = self::request('/search?' . http_build_query([
            'format' => 'jsonv2',
            'q' => $query,
            'addressdetails' => 1,
            'limit' => 6,
            'countrycodes' => 've',
            'accept-language' => 'es',
            'viewbox' => '-69.45,10.35,-68.75,9.85',
            'bounded' => 0,
        ]));
        $results = [];
        if (is_array($data)) {
            foreach ($data as $item) {
                if (!is_array($item) || !isset($item['lat'], $item['lon'])) {
                    continue;
                }
                $formatted = !empty($item['address']) && is_array($item['address']) ? self::formatAddress($item) : [];
                $label = $formatted['address'] ?? (string)($item['display_name'] ?? '');
                $label = trim((string)$label);
                if ($label === '') {
                    continue;
                }
                $results[] = [
                    'label' => mb_substr($label, 0, 240),
                    'short' => mb_substr((string)($formatted['label'] ?? $label), 0, 120),
                    'lat' => (float)$item['lat'],
                    'lng' => (float)$item['lon'],
                    'type' => (string)($item['type'] ?? ''),
                ];
            }
        }
        self::cacheSet($key, ['results' => $results]);
        return $results;
    }

    private static function formatAddress(array $data): array
    {
        $a = is_array($data['address'] ?? null) ? $data['address'] : [];
        $road = trim((string)($a['road'] ?? $a['pedestrian'] ?? $a['footway'] ?? $a['path'] ?? ''));
        $house = trim((string)($a['house_number'] ?? ''));
        $neighbourhood = trim((string)($a['neighbourhood'] ?? $a['quarter'] ?? ''));
        $suburb = trim((string)($a['suburb'] ?? ''));
        $city = trim((string)($a['city'] ?? $a['town'] ?? $a['village'] ?? $a['municipality'] ?? ''));
        $county = trim((string)($a['county'] ?? ''));
        $state = trim((string)($a['state'] ?? ''));

        $line = $road !== '' ? $road . ($house !== '' ? ' #' . $house : '') : '';
        $parts = [];
        foreach ([$line, $neighbourhood, $suburb, $city, $county, $state] as $part) {
            if ($part !== '' && !in_array($part, $parts, true)) {
                $parts[] = $part;
            }
        }
        $address = $parts ? implode(', ', $parts) : trim((string)($data['display_name'] ?? ''));
        $shortParts = array_values(array_filter([$line ?: $road, $neighbourhood ?: $suburb, $city], fn($v) => $v !== ''));
        $short = $shortParts ? implode(', ', array_unique($shortParts)) : $address;
        return [
            'address' => mb_substr($address, 0, 480),
            'label' => mb_substr($short, 0, 160),
            'road' => mb_substr($line ?: $road, 0, 160),
        ];
    }

    private static function request(string $path): ?array
    {
        self::throttle();
        $url = self::NOMINATIM . $path;
        $payload = null;
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => 6,
                CURLOPT_CONNECTTIMEOUT => 4,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_USERAGENT => self::USER_AGENT,
                CURLOPT_HTTPHEADER => ['Accept: application/json', 'Accept-Language: es'],
            ]);
            $body = curl_exec($ch);
            curl_close($ch);
            if (is_string($body) && $body !== '') {
                $payload = json_decode($body, true);
            }
        } else {
            $context = stream_context_create([
                'http' => [
                    'timeout' => 6,
                    'header' => "User-Agent: " . self::USER_AGENT . "\r\nAccept: application/json\r\nAccept-Language: es\r\n",
                ],
            ]);
            $body = @file_get_contents($url, false, $context);
            if (is_string($body) && $body !== '') {
                $payload = json_decode($body, true);
            }
        }
        return is_array($payload) ? $payload : null;
    }

    private static function throttle(): void
    {
        $last = (float)($_SESSION['geo_last_request'] ?? 0);
        $now = microtime(true);
        if ($last > 0 && ($now - $last) < 1.05) {
            $wait = 1.05 - ($now - $last);
            usleep((int)round($wait * 1000000));
        }
        $_SESSION['geo_last_request'] = microtime(true);
    }

    private static function cachePath(string $key): string
    {
        return (app_config('app.uploads_dir') ?: sys_get_temp_dir()) . '/cache/geo/' . md5($key) . '.json';
    }

    private static function cacheGet(string $key): ?array
    {
        $path = self::cachePath($key);
        if (!is_file($path)) {
            return null;
        }
        $raw = @file_get_contents($path);
        if ($raw === false) {
            return null;
        }
        $data = json_decode($raw, true);
        if (!is_array($data) || (int)($data['expires'] ?? 0) < time()) {
            return null;
        }
        return is_array($data['value'] ?? null) ? $data['value'] : null;
    }

    private static function cacheSet(string $key, array $value): void
    {
        $path = self::cachePath($key);
        $directory = dirname($path);
        if (!is_dir($directory) && !@mkdir($directory, 0775, true) && !is_dir($directory)) {
            return;
        }
        @file_put_contents($path, json_encode([
            'expires' => time() + self::CACHE_TTL,
            'value' => $value,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
}
