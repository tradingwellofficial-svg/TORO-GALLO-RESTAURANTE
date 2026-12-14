<?php

final class Settings
{
    private static ?array $cache = null;

    public static function all(): array
    {
        if (self::$cache !== null) {
            return self::$cache;
        }
        $rows = Database::pdo()->query('SELECT setting_key, setting_value FROM settings')->fetchAll();
        $settings = [];
        foreach ($rows as $row) {
            $settings[$row['setting_key']] = $row['setting_value'];
        }
        self::$cache = $settings;
        return $settings;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $all = self::all();
        return $all[$key] ?? $default;
    }

    public static function exchangeRate(): float
    {
        $rate = (float)self::get('exchange_rate', 40);
        return $rate > 0 ? $rate : 40.0;
    }

    public static function hours(): array
    {
        $raw = self::get('business_hours', '');
        $decoded = json_decode((string)$raw, true);
        if (!is_array($decoded)) {
            return [];
        }
        return $decoded;
    }

    public static function openStatus(?DateTimeImmutable $now = null): array
    {
        $hours = self::hours();
        $now ??= now_local();
        $dayMap = [
            'mon' => 'Lunes',
            'tue' => 'Martes',
            'wed' => 'Miércoles',
            'thu' => 'Jueves',
            'fri' => 'Viernes',
            'sat' => 'Sábado',
            'sun' => 'Domingo',
        ];
        $keys = array_keys($dayMap);
        $todayKey = day_key($now);
        $todayIndex = array_search($todayKey, $keys, true);
        $todaySchedule = $hours[$todayKey] ?? null;

        $yesterday = $now->modify('-1 day');
        $yesterdayKey = day_key($yesterday);
        $yesterdaySchedule = $hours[$yesterdayKey] ?? null;

        $isOpen = false;
        $closesAt = null;

        // Turno que comenzó ayer y cruza la medianoche.
        if (is_array($yesterdaySchedule) && empty($yesterdaySchedule['closed'])) {
            $open = self::timeOnDate($yesterday, $yesterdaySchedule['open'] ?? '00:00');
            $close = self::timeOnDate($yesterday, $yesterdaySchedule['close'] ?? '23:59');
            if ($close <= $open) {
                $close = $close->modify('+1 day');
            }
            if ($now >= $open && $now < $close) {
                $isOpen = true;
                $closesAt = $close;
            }
        }

        if (!$isOpen && is_array($todaySchedule) && empty($todaySchedule['closed'])) {
            $open = self::timeOnDate($now, $todaySchedule['open'] ?? '07:00');
            $close = self::timeOnDate($now, $todaySchedule['close'] ?? '23:00');
            if ($close <= $open) {
                $close = $close->modify('+1 day');
            }
            if ($now >= $open && $now < $close) {
                $isOpen = true;
                $closesAt = $close;
            }
        }

        $label = 'Cerrado';
        if ($isOpen && $closesAt) {
            $label = 'Abierto ahora · cierra a las ' . self::friendlyTime($closesAt);
        } else {
            for ($i = 0; $i < 8; $i++) {
                $date = $now->modify('+' . $i . ' day');
                $key = day_key($date);
                $schedule = $hours[$key] ?? null;
                if (!is_array($schedule) || !empty($schedule['closed'])) {
                    continue;
                }
                $open = self::timeOnDate($date, $schedule['open'] ?? '07:00');
                if ($open <= $now) {
                    continue;
                }
                $dayLabel = $i === 0 ? 'hoy' : ($i === 1 ? 'mañana' : $dayMap[$key]);
                $label = 'Cerrado · abre ' . $dayLabel . ' a las ' . self::friendlyTime($open);
                break;
            }
            if ($label === 'Cerrado') {
                $label = 'Cerrado temporalmente';
            }
        }

        return [
            'is_open' => $isOpen,
            'label' => $label,
            'closes_at' => $closesAt?->format('H:i'),
            'today' => $todaySchedule,
            'day_name' => $dayMap[$todayKey] ?? '',
        ];
    }

    private static function timeOnDate(DateTimeImmutable $date, string $time): DateTimeImmutable
    {
        $time = preg_match('/^\d{2}:\d{2}$/', $time) ? $time : '00:00';
        return new DateTimeImmutable($date->format('Y-m-d') . ' ' . $time, $date->getTimezone());
    }

    private static function friendlyTime(DateTimeImmutable $time): string
    {
        $hour = (int)$time->format('G');
        $minutes = $time->format('i');
        $suffix = $hour < 12 ? 'a. m.' : 'p. m.';
        $hour12 = $hour % 12;
        if ($hour12 === 0) {
            $hour12 = 12;
        }
        return $hour12 . ':' . $minutes . ' ' . $suffix;
    }

    public static function paymentAccounts(bool $onlyActive = true, string $method = 'pago_movil'): array
    {
        try {
            $conditions = [];
            $params = [];
            if ($method !== '') {
                $conditions[] = 'method = ?';
                $params[] = $method;
            }
            if ($onlyActive) {
                $conditions[] = 'active = 1';
            }
            $sql = 'SELECT id, method, label, bank, phone, cedula, holder, email, active, sort_order FROM payment_accounts';
            if ($conditions) {
                $sql .= ' WHERE ' . implode(' AND ', $conditions);
            }
            $sql .= ' ORDER BY sort_order, id';
            $stmt = Database::pdo()->prepare($sql);
            $stmt->execute($params);
            $rows = $stmt->fetchAll();
        } catch (Throwable $e) {
            return [];
        }
        foreach ($rows as &$row) {
            $row['id'] = (int)$row['id'];
            $row['active'] = (int)$row['active'];
            $row['sort_order'] = (int)$row['sort_order'];
        }
        unset($row);
        return $rows;
    }

    public static function publicPayload(): array
    {
        $all = self::all();
        $open = self::openStatus();
        $rate = self::exchangeRate();
        $accounts = self::paymentAccounts(true);

        $keys = [
            'business_name', 'tagline', 'whatsapp_number', 'whatsapp_display', 'address', 'landmark',
            'instagram_url', 'facebook_url', 'threads_url', 'telegram_url', 'x_url', 'youtube_url',
            'twitch_url', 'discord_url', 'linkedin_url', 'tiktok_url', 'map_lat', 'map_lng', 'map_zoom',
            'delivery_enabled', 'pickup_enabled', 'dinein_enabled',
            'delivery_note', 'pickup_note', 'dinein_note', 'delivery_min_order', 'pickup_eta_min',
            'pickup_eta_max', 'loyalty_enabled', 'loyalty_rate', 'payment_pago_movil_enabled',
            'payment_pago_movil_bank', 'payment_pago_movil_phone', 'payment_pago_movil_cedula',
            'payment_pago_movil_holder', 'payment_zelle_enabled', 'payment_zelle_email',
            'payment_zelle_holder', 'payment_cash_enabled', 'payment_pos_enabled',
            'payment_c2p_enabled', 'payment_instructions', 'delivery_fee_note',
            'announcement', 'meta_description', 'exchange_rate_note',
        ];
        $public = [];
        foreach ($keys as $key) {
            $public[$key] = $all[$key] ?? null;
        }
        foreach (['delivery_enabled', 'pickup_enabled', 'dinein_enabled', 'loyalty_enabled', 'payment_pago_movil_enabled', 'payment_zelle_enabled', 'payment_cash_enabled', 'payment_pos_enabled', 'payment_c2p_enabled'] as $flag) {
            $public[$flag] = (bool)($public[$flag] ?? false);
        }
        $public['exchange_rate'] = $rate;
        $public['exchange_rate_updated_at'] = $all['exchange_rate_updated_at'] ?? null;
        $public['business_hours'] = self::hours();
        $public['open_status'] = $open;
        $public['payment_accounts'] = $accounts;

        $pagoMovilConfigured = false;
        foreach ($accounts as $account) {
            if (($account['method'] ?? '') !== 'pago_movil') {
                continue;
            }
            $bank = (string)($account['bank'] ?? '');
            $cedula = (string)($account['cedula'] ?? '');
            if ($bank !== '' && !str_contains($bank, 'Configurar') && $cedula !== '' && !str_contains($cedula, 'Configurar')) {
                $pagoMovilConfigured = true;
                break;
            }
        }
        $legacyBank = (string)($all['payment_pago_movil_bank'] ?? '');
        $legacyCedula = (string)($all['payment_pago_movil_cedula'] ?? '');
        if ($legacyBank !== '' && !str_contains($legacyBank, 'Configurar') && $legacyCedula !== '' && !str_contains($legacyCedula, 'Configurar')) {
            $pagoMovilConfigured = true;
        }
        $zelleEmail = (string)($all['payment_zelle_email'] ?? '');
        $public['payment_config_warning'] = (
            (!empty($all['payment_pago_movil_enabled']) && !$pagoMovilConfigured) ||
            (!empty($all['payment_zelle_enabled']) && ($zelleEmail === '' || str_contains($zelleEmail, 'Configurar')))
        );
        return $public;
    }

    public static function update(array $values): void
    {
        $allowed = [
            'business_name', 'tagline', 'whatsapp_number', 'whatsapp_display', 'address', 'landmark',
            'instagram_url', 'facebook_url', 'threads_url', 'telegram_url', 'x_url', 'youtube_url',
            'twitch_url', 'discord_url', 'linkedin_url', 'tiktok_url', 'map_lat', 'map_lng', 'map_zoom',
            'exchange_rate', 'exchange_rate_note', 'business_hours',
            'delivery_enabled', 'pickup_enabled', 'dinein_enabled', 'delivery_note', 'pickup_note',
            'dinein_note', 'delivery_min_order', 'pickup_eta_min', 'pickup_eta_max', 'loyalty_enabled',
            'loyalty_rate', 'payment_pago_movil_enabled', 'payment_pago_movil_bank',
            'payment_pago_movil_phone', 'payment_pago_movil_cedula', 'payment_pago_movil_holder',
            'payment_zelle_enabled', 'payment_zelle_email', 'payment_zelle_holder',
            'payment_cash_enabled', 'payment_pos_enabled', 'payment_c2p_enabled',
            'payment_instructions', 'delivery_fee_note', 'whatsapp_order_footer', 'announcement',
            'meta_description', 'public_email',
        ];
        $socialKeys = [
            'instagram_url', 'facebook_url', 'threads_url', 'telegram_url', 'x_url', 'youtube_url',
            'twitch_url', 'discord_url', 'linkedin_url', 'tiktok_url',
        ];
        $stmt = Database::pdo()->prepare('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)');
        foreach ($values as $key => $value) {
            if (!in_array($key, $allowed, true)) {
                continue;
            }
            if (is_bool($value)) {
                $value = $value ? '1' : '0';
            }
            if (is_array($value)) {
                $value = json_encode($value, JSON_UNESCAPED_UNICODE);
            }
            if (in_array($key, $socialKeys, true)) {
                $value = trim((string)$value);
                if ($value !== '' && !preg_match('#^https?://#i', $value)) {
                    $value = 'https://' . ltrim($value, '/@ ');
                }
            }
            if ($key === 'map_lat' || $key === 'map_lng') {
                $value = trim((string)$value);
                if ($value === '') {
                    $value = '';
                } else {
                    $numeric = (float)$value;
                    $limit = $key === 'map_lat' ? 90 : 180;
                    if ($numeric < -$limit || $numeric > $limit) {
                        continue;
                    }
                    $value = number_format($numeric, 6, '.', '');
                }
            }
            if ($key === 'map_zoom') {
                $value = (string)safe_int($value, 16, 3, 21);
            }
            if ($key === 'exchange_rate') {
                $numeric = (float)$value;
                if ($numeric <= 0) {
                    continue;
                }
                $value = number_format($numeric, 4, '.', '');
            }
            $stmt->execute([$key, (string)$value]);
        }
        if (array_key_exists('exchange_rate', $values)) {
            $stmt->execute(['exchange_rate_updated_at', date('Y-m-d H:i:s')]);
        }
        self::$cache = null;
    }
}
