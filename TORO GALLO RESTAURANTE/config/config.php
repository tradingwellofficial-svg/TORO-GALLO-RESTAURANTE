<?php
/**
 * Configuración local de TORO GALLO.
 * En producción cambia las credenciales y desactiva auto_install.
 */
return [
    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'toro_gallo',
        'user' => 'root',
        'pass' => '',
    ],
    'app' => [
        'env' => 'local',
        'debug' => false,
        'auto_install' => true,
        'timezone' => 'America/Caracas',
        'session_name' => 'toro_gallo_admin',
        'uploads_dir' => __DIR__ . '/../uploads',
        'max_proof_bytes' => 5 * 1024 * 1024,
        'version' => '1.1.3',
    ],
];
