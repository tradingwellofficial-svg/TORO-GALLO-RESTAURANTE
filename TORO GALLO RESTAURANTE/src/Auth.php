<?php

final class Auth
{
    public const ROLES = [
        'owner' => 'Administrador',
        'manager' => 'Encargado',
        'cashier' => 'Cajero',
    ];

    public const PERMISSIONS = [
        'dashboard.view' => ['label' => 'Ver resumen', 'group' => 'General'],
        'orders.view' => ['label' => 'Ver pedidos', 'group' => 'Pedidos'],
        'orders.manage' => ['label' => 'Atender y cambiar estados', 'group' => 'Pedidos'],
        'orders.payments' => ['label' => 'Verificar pagos', 'group' => 'Pedidos'],
        'drivers.view' => ['label' => 'Ver repartidores y entregas', 'group' => 'Delivery'],
        'drivers.manage' => ['label' => 'Gestionar repartidores y asignaciones', 'group' => 'Delivery'],
        'menu.view' => ['label' => 'Ver menú y productos', 'group' => 'Menú'],
        'menu.manage' => ['label' => 'Crear y editar menú', 'group' => 'Menú'],
        'inventory.view' => ['label' => 'Ver inventario', 'group' => 'Inventario'],
        'inventory.manage' => ['label' => 'Registrar entradas y salidas', 'group' => 'Inventario'],
        'customers.view' => ['label' => 'Ver clientes y fidelidad', 'group' => 'Clientes'],
        'settings.view' => ['label' => 'Ver ajustes', 'group' => 'Ajustes'],
        'settings.manage' => ['label' => 'Editar ajustes y pagos', 'group' => 'Ajustes'],
        'users.view' => ['label' => 'Ver usuarios', 'group' => 'Usuarios'],
        'users.manage' => ['label' => 'Crear, editar y eliminar usuarios', 'group' => 'Usuarios'],
    ];

    public static function user(): ?array
    {
        $id = $_SESSION['admin_user_id'] ?? null;
        if (!$id) {
            return null;
        }
        $stmt = Database::pdo()->prepare('SELECT id, name, email, role, permissions, active, last_login_at FROM admin_users WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $user = $stmt->fetch();
        if (!$user || !(int)$user['active']) {
            self::logout();
            return null;
        }
        $user['id'] = (int)$user['id'];
        $user['active'] = (int)$user['active'];
        $user['permissions'] = self::permissionsFor($user);
        $user['is_owner'] = $user['role'] === 'owner';
        unset($user['password_hash']);
        return $user;
    }

    public static function requireUser(): array
    {
        $user = self::user();
        if (!$user) {
            Response::error('Debes iniciar sesión.', 401);
        }
        return $user;
    }

    public static function attempt(string $email, string $password): array
    {
        $attempts = $_SESSION['login_attempts'] ?? ['count' => 0, 'until' => 0];
        if (($attempts['until'] ?? 0) > time()) {
            Response::error('Demasiados intentos. Espera unos minutos.', 429);
        }

        $stmt = Database::pdo()->prepare('SELECT * FROM admin_users WHERE email = ? AND active = 1 LIMIT 1');
        $stmt->execute([strtolower(trim($email))]);
        $user = $stmt->fetch();
        if (!$user || !password_verify($password, $user['password_hash'])) {
            $attempts['count'] = (int)($attempts['count'] ?? 0) + 1;
            if ($attempts['count'] >= 5) {
                $attempts = ['count' => 0, 'until' => time() + 300];
            }
            $_SESSION['login_attempts'] = $attempts;
            Response::error('Correo o contraseña incorrectos.', 401);
        }

        unset($_SESSION['login_attempts']);
        session_regenerate_id(true);
        $_SESSION['admin_user_id'] = (int)$user['id'];
        $_SESSION['admin_csrf'] = bin2hex(random_bytes(32));
        Database::pdo()->prepare('UPDATE admin_users SET last_login_at = NOW() WHERE id = ?')->execute([$user['id']]);

        $current = self::user();
        if ($current) {
            return $current;
        }
        return [
            'id' => (int)$user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'role' => $user['role'],
            'permissions' => self::permissionsFor($user),
        ];
    }

    public static function logout(): void
    {
        unset($_SESSION['admin_user_id'], $_SESSION['admin_csrf'], $_SESSION['login_attempts']);
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
    }

    public static function csrf(): string
    {
        if (empty($_SESSION['admin_csrf'])) {
            $_SESSION['admin_csrf'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['admin_csrf'];
    }

    public static function requireCsrf(): void
    {
        self::requireUser();
        $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['_csrf'] ?? '');
        if (!is_string($token) || !hash_equals(self::csrf(), $token)) {
            Response::error('Token de seguridad inválido. Recarga la página.', 419);
        }
    }

    public static function sessionPayload(array $user): array
    {
        $current = self::user();
        if ($current) {
            $user = $current;
        }
        if (!isset($user['permissions']) || !is_array($user['permissions'])) {
            $user['permissions'] = self::permissionsFor($user);
        }
        $user['is_owner'] = ($user['role'] ?? '') === 'owner';
        return [
            'user' => $user,
            'csrf' => self::csrf(),
        ];
    }

    public static function permissionsCatalog(): array
    {
        $catalog = [];
        foreach (self::PERMISSIONS as $key => $meta) {
            $catalog[] = ['key' => $key, 'label' => $meta['label'], 'group' => $meta['group']];
        }
        return $catalog;
    }

    public static function allPermissions(): array
    {
        return array_keys(self::PERMISSIONS);
    }

    public static function defaultPermissions(string $role): array
    {
        $all = self::allPermissions();
        if ($role === 'owner') {
            return $all;
        }
        if ($role === 'manager') {
            return array_values(array_filter($all, fn($key) => !in_array($key, ['users.view', 'users.manage'], true)));
        }
        return [
            'dashboard.view',
            'orders.view',
            'orders.manage',
            'orders.payments',
            'drivers.view',
            'menu.view',
            'inventory.view',
            'customers.view',
        ];
    }

    public static function permissionsFor(array $user): array
    {
        $role = (string)($user['role'] ?? 'cashier');
        if ($role === 'owner') {
            return self::allPermissions();
        }
        $raw = $user['permissions'] ?? null;
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
        } elseif (is_array($raw)) {
            $decoded = $raw;
        } else {
            $decoded = null;
        }
        if (!is_array($decoded)) {
            return self::defaultPermissions($role);
        }
        $valid = array_values(array_intersect(self::allPermissions(), $decoded));
        if (!in_array('dashboard.view', $valid, true)) {
            $valid[] = 'dashboard.view';
        }
        return $valid;
    }

    public static function can(array $user, string $permission): bool
    {
        $permissions = $user['permissions'] ?? self::permissionsFor($user);
        if (!is_array($permissions)) {
            $permissions = self::permissionsFor($user);
        }
        return in_array($permission, $permissions, true);
    }

    public static function requirePermission(array $user, string $permission): void
    {
        if (!self::can($user, $permission)) {
            Response::error('No tienes permisos para realizar esta acción.', 403);
        }
    }

    public static function listUsers(): array
    {
        $rows = Database::pdo()->query('
            SELECT id, name, email, role, permissions, active, last_login_at, created_at
            FROM admin_users
            ORDER BY (role = \'owner\') DESC, name
        ')->fetchAll();
        $users = [];
        foreach ($rows as $row) {
            $row['id'] = (int)$row['id'];
            $row['active'] = (int)$row['active'];
            $row['permissions'] = self::permissionsFor($row);
            $row['is_owner'] = ($row['role'] === 'owner');
            $users[] = $row;
        }
        return [
            'users' => $users,
            'permissions' => self::permissionsCatalog(),
            'roles' => self::ROLES,
            'defaults' => [
                'owner' => self::defaultPermissions('owner'),
                'manager' => self::defaultPermissions('manager'),
                'cashier' => self::defaultPermissions('cashier'),
            ],
        ];
    }

    public static function saveUser(array $payload, array $actor): array
    {
        $pdo = Database::pdo();
        $id = safe_int($payload['id'] ?? 0);
        $name = trim((string)($payload['name'] ?? ''));
        $email = strtolower(trim((string)($payload['email'] ?? '')));
        $role = (string)($payload['role'] ?? 'cashier');
        $active = array_key_exists('active', $payload) ? (!empty($payload['active']) ? 1 : 0) : 1;
        $password = (string)($payload['password'] ?? '');
        $permissions = is_array($payload['permissions'] ?? null) ? $payload['permissions'] : null;

        if ($name === '' || mb_strlen($name) > 120) {
            Response::error('El nombre del usuario es obligatorio.');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Response::error('Escribe un correo válido.');
        }
        if (!isset(self::ROLES[$role])) {
            Response::error('Selecciona un rol válido.');
        }
        if (!$id && strlen($password) < 8) {
            Response::error('La contraseña debe tener al menos 8 caracteres.');
        }
        if ($password !== '' && strlen($password) < 8) {
            Response::error('La nueva contraseña debe tener al menos 8 caracteres.');
        }

        $existing = null;
        if ($id) {
            $stmt = $pdo->prepare('SELECT * FROM admin_users WHERE id = ?');
            $stmt->execute([$id]);
            $existing = $stmt->fetch();
            if (!$existing) {
                Response::error('Usuario no encontrado.', 404);
            }
        }

        if (($admin = $actor) && ($admin['role'] ?? '') !== 'owner' && ($role === 'owner' || ($existing && $existing['role'] === 'owner'))) {
            Response::error('Solo un administrador principal puede gestionar cuentas de administrador.');
        }

        $uniqueStmt = $pdo->prepare('SELECT id FROM admin_users WHERE email = ? AND id <> ? LIMIT 1');
        $uniqueStmt->execute([$email, $id]);
        if ($uniqueStmt->fetch()) {
            Response::error('Ya existe un usuario con ese correo.');
        }

        if ($existing && $existing['role'] === 'owner' && ($role !== 'owner' || !$active)) {
            $owners = (int)$pdo->query("SELECT COUNT(*) FROM admin_users WHERE role = 'owner' AND active = 1")->fetchColumn();
            if ($owners <= 1) {
                Response::error('Debe existir al menos un administrador principal activo.');
            }
        }

        if ($role === 'owner') {
            $permissions = self::allPermissions();
        } elseif ($permissions === null) {
            $permissions = self::defaultPermissions($role);
        } else {
            $permissions = array_values(array_intersect(self::allPermissions(), array_map('strval', $permissions)));
            if (!in_array('dashboard.view', $permissions, true)) {
                $permissions[] = 'dashboard.view';
            }
        }
        $permissionsJson = json_encode(array_values($permissions), JSON_UNESCAPED_UNICODE);

        if ($id) {
            $fields = [$name, $email, $role, $permissionsJson, $active];
            if ($password !== '') {
                $pdo->prepare('UPDATE admin_users SET name=?, email=?, role=?, permissions=?, active=?, password_hash=? WHERE id=?')
                    ->execute([...$fields, password_hash($password, PASSWORD_DEFAULT), $id]);
            } else {
                $pdo->prepare('UPDATE admin_users SET name=?, email=?, role=?, permissions=?, active=? WHERE id=?')
                    ->execute([...$fields, $id]);
            }
        } else {
            $pdo->prepare('INSERT INTO admin_users (name, email, role, permissions, active, password_hash) VALUES (?, ?, ?, ?, ?, ?)')
                ->execute([$name, $email, $role, $permissionsJson, $active, password_hash($password, PASSWORD_DEFAULT)]);
            $id = (int)$pdo->lastInsertId();
        }
        return ['id' => $id];
    }

    public static function deleteUser(int $id, array $actor): void
    {
        if ($id === (int)$actor['id']) {
            Response::error('No puedes eliminar tu propia cuenta.');
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, role FROM admin_users WHERE id = ?');
        $stmt->execute([$id]);
        $user = $stmt->fetch();
        if (!$user) {
            Response::error('Usuario no encontrado.', 404);
        }
        if ($user['role'] === 'owner') {
            if (($actor['role'] ?? '') !== 'owner') {
                Response::error('Solo un administrador principal puede eliminar otra cuenta de administrador.');
            }
            $owners = (int)$pdo->query("SELECT COUNT(*) FROM admin_users WHERE role = 'owner' AND active = 1")->fetchColumn();
            if ($owners <= 1) {
                Response::error('Debe existir al menos un administrador principal activo.');
            }
        }
        $pdo->prepare('DELETE FROM admin_users WHERE id = ?')->execute([$id]);
    }
}
