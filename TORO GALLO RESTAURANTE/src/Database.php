<?php

final class Database
{
    private static ?PDO $pdo = null;

    public static function pdo(): PDO
    {
        if (self::$pdo instanceof PDO) {
            return self::$pdo;
        }

        $db = app_config('db');
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $db['host'],
            $db['port'],
            $db['name']
        );

        try {
            self::$pdo = new PDO($dsn, $db['user'], $db['pass'], Installer::pdoOptions());
        } catch (PDOException $e) {
            if (app_config('app.auto_install') && (int)$e->getCode() === 1049) {
                Installer::createDatabaseAndInstall();
                self::$pdo = new PDO($dsn, $db['user'], $db['pass'], Installer::pdoOptions());
            } else {
                throw $e;
            }
        }

        self::$pdo->exec("SET time_zone = '-04:00'");

        if (app_config('app.auto_install')) {
            try {
                $exists = self::$pdo->query("SHOW TABLES LIKE 'settings'")->fetchColumn();
                if (!$exists) {
                    Installer::migrate(self::$pdo);
                    Installer::seedIfNeeded(self::$pdo);
                } else {
                    Installer::upgrade(self::$pdo);
                }
            } catch (Throwable $e) {
                error_log('TORO GALLO install check: ' . $e->getMessage());
            }
        }

        return self::$pdo;
    }
}
