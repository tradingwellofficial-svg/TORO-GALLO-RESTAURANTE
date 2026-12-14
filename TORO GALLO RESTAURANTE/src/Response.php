<?php

final class Response
{
    public static function json(mixed $payload, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, max-age=0');
        header('X-Content-Type-Options: nosniff');
        echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function ok(mixed $data = null, array $meta = []): never
    {
        $payload = ['ok' => true];
        if ($data !== null) {
            $payload['data'] = $data;
        }
        if ($meta) {
            $payload['meta'] = $meta;
        }
        self::json($payload);
    }

    public static function error(string $message, int $status = 422, array $extra = []): never
    {
        self::json(array_merge(['ok' => false, 'error' => $message], $extra), $status);
    }
}
