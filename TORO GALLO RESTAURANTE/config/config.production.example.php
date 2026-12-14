<?php
/**
 * Configuración de PRODUCCIÓN para TORO GALLO.
 * Copia este archivo a config.php y ajusta los valores para tu servidor.
 *
 * IMPORTANTE: Nunca subas este archivo con credenciales reales a un repositorio público.
 */

return [
    'db' => [
        // Reemplaza con los datos de tu hosting (cPanel, Plesk, etc.)
        'host' => 'localhost',        // o '127.0.0.1', o el host remoto de tu base de datos
        'port' => 3306,
        'name' => 'toro_gallo',       // nombre de la base de datos que crees
        'user' => 'tu_usuario_db',    // usuario de la base de datos
        'pass' => 'tu_contraseña_db', // contraseña de la base de datos
    ],
    'app' => [
        'env' => 'production',
        'debug' => false,             // IMPORTANTE: false en producción
        'auto_install' => false,      // false en producción (la DB se importa manualmente)
        'timezone' => 'America/Caracas',
        'session_name' => 'toro_gallo_admin',
        'uploads_dir' => __DIR__ . '/../uploads',
        'max_proof_bytes' => 5 * 1024 * 1024,
        'version' => '1.1.3',
        // URL base del sitio (usada para enlaces absolutos si se necesitan)
        'base_url' => 'https://tu-dominio.com', // CAMBIAR por tu dominio real
    ],
];
