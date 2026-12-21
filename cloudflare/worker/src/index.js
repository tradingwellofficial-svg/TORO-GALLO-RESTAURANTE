// TORO GALLO · Worker de Cloudflare (Fase 1)
// Sirve el sitio público de clientes y la API de lectura (bootstrap, health) sobre D1.
// Las demás rutas de la API PHP (pedidos, admin, repartidores) se migran en las siguientes fases.

const VERSION = '1.1.3-cf2';
const STATIC_BASE = 'https://raw.githubusercontent.com/tradingwellofficial-svg/TORO-GALLO-RESTAURANTE/cloudflare-migration/cloudflare/public';
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_NAMES = { mon: 'Lunes', tue: 'Martes', wed: 'Miércoles', thu: 'Jueves', fri: 'Viernes', sat: 'Sábado', sun: 'Domingo' };
const MIME = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'application/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  ico: 'image/x-icon', txt: 'text/plain; charset=utf-8', xml: 'application/xml; charset=utf-8',
};
const PUBLIC_KEYS = [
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
const FLAGS = ['delivery_enabled', 'pickup_enabled', 'dinein_enabled', 'loyalty_enabled', 'payment_pago_movil_enabled',
  'payment_zelle_enabled', 'payment_cash_enabled', 'payment_pos_enabled', 'payment_c2p_enabled'];

// ---- utilidades ----
const json = (payload, status = 200, extra = {}) => new Response(JSON.stringify(payload), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', ...extra },
});
const ok = (data = null) => json(data === null ? { ok: true } : { ok: true, data });
const fail = (message, status = 422) => json({ ok: false, error: message }, status);
// Equivalente a empty() de PHP para cadenas de ajustes.
const truthy = v => !(v === null || v === undefined || v === '' || v === '0' || v === 0 || v === false);
const pad = n => String(n).padStart(2, '0');

// Hora de Caracas (UTC-4, sin horario de verano) tratada como "hora local".
function localNow() {
  const d = new Date(Date.now() - 4 * 3600 * 1000);
  return { dayIdx: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    iso: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}-04:00` };
}
const toMin = t => { const m = /^(\d{2}):(\d{2})$/.exec(t || ''); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
function friendly(min) {
  min = ((min % 1440) + 1440) % 1440;
  const h = Math.floor(min / 60); const m = min % 60;
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}
function openStatus(hours) {
  const now = localNow();
  const todayKey = DAYS[now.dayIdx];
  const today = hours[todayKey] || null;
  const yest = hours[DAYS[(now.dayIdx + 6) % 7]] || null;
  let isOpen = false; let closes = null;
  if (yest && !yest.closed) { // turno que cruza la medianoche
    const o = toMin(yest.open || '00:00'); const c = toMin(yest.close || '23:59');
    if (c <= o && now.minutes < c) { isOpen = true; closes = c; }
  }
  if (!isOpen && today && !today.closed) {
    const o = toMin(today.open || '07:00'); let c = toMin(today.close || '23:00'); if (c <= o) c += 1440;
    if (now.minutes >= o && now.minutes < c) { isOpen = true; closes = c; }
  }
  let label = 'Cerrado';
  if (isOpen) {
    label = `Abierto ahora · cierra a las ${friendly(closes)}`;
  } else {
    for (let i = 0; i < 8; i++) {
      const key = DAYS[(now.dayIdx + i) % 7]; const sc = hours[key];
      if (!sc || sc.closed) continue;
      const o = toMin(sc.open || '07:00');
      if (i === 0 && o <= now.minutes) continue;
      label = `Cerrado · abre ${i === 0 ? 'hoy' : i === 1 ? 'mañana' : DAY_NAMES[key]} a las ${friendly(o)}`;
      break;
    }
    if (label === 'Cerrado') label = 'Cerrado temporalmente';
  }
  const cm = closes === null ? null : ((closes % 1440) + 1440) % 1440;
  return { is_open: isOpen, label, closes_at: cm === null ? null : `${pad(Math.floor(cm / 60))}:${pad(cm % 60)}`, today, day_name: DAY_NAMES[todayKey] || '' };
}

// ---- bootstrap (equivale a Catalog::publicMenu + Settings::publicPayload) ----
const VISIBLE = `SELECT p.id FROM products p INNER JOIN categories c ON c.id = p.category_id WHERE p.available = 1 AND c.active = 1`;
async function bootstrap(DB) {
  const q = sql => DB.prepare(sql);
  const [settingsR, catsR, prodsR, varsR, groupsR, optsR, ingR, zonesR, accR] = await DB.batch([
    q('SELECT setting_key, setting_value FROM settings'),
    q('SELECT id, name, slug, description, emoji, accent, sort_order FROM categories WHERE active = 1 ORDER BY sort_order, id'),
    q(`SELECT p.id, p.category_id, p.name, p.slug, p.description, p.base_price, p.emoji, p.badge, p.featured, p.prep_minutes, p.sort_order
       FROM products p INNER JOIN categories c ON c.id = p.category_id
       WHERE p.available = 1 AND c.active = 1 ORDER BY c.sort_order, p.sort_order, p.id`),
    q(`SELECT id, product_id, name, price, is_default, sort_order FROM product_variants WHERE product_id IN (${VISIBLE}) ORDER BY sort_order, id`),
    q(`SELECT id, product_id, name, group_type, is_required, min_select, max_select, pricing_rule, helper_text, sort_order
       FROM option_groups WHERE product_id IN (${VISIBLE}) ORDER BY sort_order, id`),
    q(`SELECT id, group_id, name, price_delta, is_default, active, sort_order FROM options
       WHERE group_id IN (SELECT id FROM option_groups WHERE product_id IN (${VISIBLE})) ORDER BY sort_order, id`),
    q(`SELECT pi.product_id, pi.quantity, ii.name, ii.stock FROM product_ingredients pi
       INNER JOIN inventory_items ii ON ii.id = pi.inventory_item_id
       WHERE pi.quantity > 0 AND pi.product_id IN (${VISIBLE})`),
    q('SELECT id, name, fee, eta_min, eta_max, center_lat, center_lng, radius_km FROM delivery_zones WHERE active = 1 ORDER BY sort_order, id'),
    q(`SELECT id, method, label, bank, phone, cedula, holder, email, active, sort_order FROM payment_accounts WHERE method = 'pago_movil' AND active = 1 ORDER BY sort_order, id`),
  ]);

  // Disponibilidad por inventario
  const avail = {};
  for (const r of ingR.results) {
    const a = avail[r.product_id] || (avail[r.product_id] = { available: true, max_quantity: 30, limiting: null });
    const stock = Number(r.stock); const need = Number(r.quantity);
    const servings = need > 0 ? Math.floor((stock + 0.000001) / need) : 30;
    if (servings < a.max_quantity) a.max_quantity = Math.max(0, servings);
    if (stock + 0.000001 < need) { a.available = false; a.limiting = r.name; }
  }
  for (const a of Object.values(avail)) if (a.max_quantity <= 0) a.available = false;

  const optionsByGroup = {};
  for (const o of optsR.results) {
    (optionsByGroup[o.group_id] ||= []).push({ ...o, price_delta: Number(o.price_delta), is_default: !!o.is_default });
  }
  const groupsByProduct = {};
  for (const g of groupsR.results) {
    (groupsByProduct[g.product_id] ||= []).push({ ...g, min_select: +g.min_select, max_select: +g.max_select, is_required: !!g.is_required, options: optionsByGroup[g.id] || [] });
  }
  const variantsByProduct = {};
  for (const v of varsR.results) (variantsByProduct[v.product_id] ||= []).push({ ...v, price: Number(v.price) });

  const byCategory = new Map(catsR.results.map(c => [c.id, { ...c, products: [] }]));
  for (const p of prodsR.results) {
    const info = avail[p.id] || { available: true, max_quantity: 30, limiting: null };
    const product = {
      ...p, base_price: Number(p.base_price), price: Number(p.base_price),
      in_stock: !!info.available, max_quantity: info.max_quantity,
      stock_note: info.available ? '' : `Agotado por ahora${info.limiting ? ' · falta ' + info.limiting : ''}`,
      variants: variantsByProduct[p.id] || [], option_groups: groupsByProduct[p.id] || [],
    };
    byCategory.get(p.category_id)?.products.push(product);
  }

  // Ajustes públicos
  const all = Object.fromEntries(settingsR.results.map(r => [r.setting_key, r.setting_value]));
  let hours = [];
  try { const d = JSON.parse(all.business_hours || ''); if (d && typeof d === 'object') hours = d; } catch (_) { hours = []; }
  const rate = Number(all.exchange_rate) > 0 ? Number(all.exchange_rate) : 40;
  const settings = {};
  for (const k of PUBLIC_KEYS) settings[k] = all[k] ?? null;
  for (const f of FLAGS) settings[f] = truthy(settings[f]);
  settings.exchange_rate = rate;
  settings.exchange_rate_updated_at = all.exchange_rate_updated_at ?? null;
  settings.business_hours = hours;
  settings.open_status = openStatus(Array.isArray(hours) ? {} : hours);
  const accounts = accR.results.map(a => ({ ...a, id: +a.id, active: +a.active, sort_order: +a.sort_order }));
  settings.payment_accounts = accounts;
  const configured = (bank, ced) => bank !== '' && !bank.includes('Configurar') && ced !== '' && !ced.includes('Configurar');
  let pmOk = accounts.some(a => a.method === 'pago_movil' && configured(String(a.bank ?? ''), String(a.cedula ?? '')));
  if (configured(String(all.payment_pago_movil_bank ?? ''), String(all.payment_pago_movil_cedula ?? ''))) pmOk = true;
  const zelle = String(all.payment_zelle_email ?? '');
  settings.payment_config_warning = (truthy(all.payment_pago_movil_enabled) && !pmOk) || (truthy(all.payment_zelle_enabled) && (zelle === '' || zelle.includes('Configurar')));

  const zones = zonesR.results.map(z => ({
    ...z, fee: Number(z.fee), eta_min: +z.eta_min, eta_max: +z.eta_max,
    center_lat: z.center_lat !== null ? Number(z.center_lat) : null, center_lng: z.center_lng !== null ? Number(z.center_lng) : null,
    radius_km: Number(z.radius_km),
  }));
  return { settings, zones, categories: [...byCategory.values()], app: { version: VERSION, server_time: localNow().iso, currency_base: 'USD' } };
}


// =====================================================================
// Seguridad: contraseñas (PBKDF2), sesiones firmadas (cookie HttpOnly) y CSRF
// =====================================================================
const enc = new TextEncoder();
const b64u = bytes => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = str => { const s = str.replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s + '='.repeat((4 - (s.length % 4)) % 4)), c => c.charCodeAt(0)); };
const safeEq = (a, b) => { a = String(a); b = String(b); if (a.length !== b.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
async function pbkdf2(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$100000$${b64u(salt)}$${b64u(await pbkdf2(password, salt, 100000))}`;
}
async function verifyPassword(password, stored) {
  const p = String(stored || '').split('$');
  if (p.length !== 4 || p[0] !== 'pbkdf2') return false;
  return safeEq(b64u(await pbkdf2(password, unb64u(p[2]), parseInt(p[1], 10))), p[3]);
}
let SECRET_CACHE = null;
async function sessionSecret(DB) {
  if (SECRET_CACHE) return SECRET_CACHE;
  let row = await DB.prepare("SELECT value FROM app_secrets WHERE key = 'session_secret'").first();
  if (!row) {
    await DB.prepare("INSERT OR IGNORE INTO app_secrets (key, value) VALUES ('session_secret', ?)").bind(b64u(crypto.getRandomValues(new Uint8Array(32)))).run();
    row = await DB.prepare("SELECT value FROM app_secrets WHERE key = 'session_secret'").first();
  }
  return (SECRET_CACHE = row.value);
}
async function sign(DB, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(await sessionSecret(DB)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data))));
}
const COOKIE = 'tg_admin';
const SESSION_TTL = 8 * 3600;
const CLEAR_COOKIE = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function parseCookies(request) {
  const out = {};
  for (const raw of (request.headers.get('Cookie') || '').split(';')) { const part = raw.trim(); const i = part.indexOf('='); if (i > 0) out[part.slice(0, i)] = part.slice(i + 1); }
  return out;
}
async function readSession(request, DB) {
  const raw = parseCookies(request)[COOKIE];
  if (!raw) return null;
  const [p, sig] = raw.split('.');
  if (!p || !sig || !safeEq(await sign(DB, p), sig)) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(unb64u(p)));
    return d && d.e > Math.floor(Date.now() / 1000) ? d : null;
  } catch (_) { return null; }
}
async function makeCookie(DB, data) {
  const p = b64u(enc.encode(JSON.stringify(data)));
  return `${COOKIE}=${p}.${await sign(DB, p)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL}`;
}
async function jsonBody(request) {
  try { const d = JSON.parse(await request.text()); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch (_) { return {}; }
}
const safeInt = (v, min = -Infinity, max = Infinity) => { let n = parseInt(v, 10); if (Number.isNaN(n)) n = 0; return Math.min(max, Math.max(min, n)); };
const safeFloat = (v, def = 0) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? def : Number(v));
const nowSql = () => new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 19).replace('T', ' ');
const mbSub = (s, n) => Array.from(String(s)).slice(0, n).join('');

// =====================================================================
// Roles y permisos (equivale a Auth.php)
// =====================================================================
const ROLES = { owner: 'Administrador', manager: 'Encargado', cashier: 'Cajero' };
const PERMISSIONS = {
  'dashboard.view': ['Ver resumen', 'General'], 'orders.view': ['Ver pedidos', 'Pedidos'],
  'orders.manage': ['Atender y cambiar estados', 'Pedidos'], 'orders.payments': ['Verificar pagos', 'Pedidos'],
  'drivers.view': ['Ver repartidores y entregas', 'Delivery'], 'drivers.manage': ['Gestionar repartidores y asignaciones', 'Delivery'],
  'menu.view': ['Ver menú y productos', 'Menú'], 'menu.manage': ['Crear y editar menú', 'Menú'],
  'inventory.view': ['Ver inventario', 'Inventario'], 'inventory.manage': ['Registrar entradas y salidas', 'Inventario'],
  'customers.view': ['Ver clientes y fidelidad', 'Clientes'], 'settings.view': ['Ver ajustes', 'Ajustes'],
  'settings.manage': ['Editar ajustes y pagos', 'Ajustes'], 'users.view': ['Ver usuarios', 'Usuarios'],
  'users.manage': ['Crear, editar y eliminar usuarios', 'Usuarios'],
};
const ALL_PERMS = Object.keys(PERMISSIONS);
const PERMISSION_FOR_ACTION = {
  'admin/dashboard': 'dashboard.view', 'admin/orders': 'orders.view', 'admin/order': 'orders.view', 'admin/order/status': 'orders.manage',
  'admin/order/payment': 'orders.payments', 'admin/order/whatsapp': 'orders.view', 'admin/menu': 'menu.view', 'admin/product/save': 'menu.manage',
  'admin/product/delete': 'menu.manage', 'admin/category/save': 'menu.manage', 'admin/category/delete': 'menu.manage', 'admin/inventory': 'inventory.view',
  'admin/inventory/save': 'inventory.manage', 'admin/inventory/movement': 'inventory.manage', 'admin/customers': 'customers.view',
  'admin/settings': 'settings.view', 'admin/settings/save': 'settings.manage', 'admin/drivers': 'drivers.view', 'admin/driver': 'drivers.view',
  'admin/driver/save': 'drivers.manage', 'admin/driver/delete': 'drivers.manage', 'admin/order/assign': 'orders.manage',
  'admin/users': 'users.view', 'admin/user/save': 'users.manage', 'admin/user/delete': 'users.manage',
};
const defaultPermissions = role => role === 'owner' ? [...ALL_PERMS]
  : role === 'manager' ? ALL_PERMS.filter(k => !['users.view', 'users.manage'].includes(k))
    : ['dashboard.view', 'orders.view', 'orders.manage', 'orders.payments', 'drivers.view', 'menu.view', 'inventory.view', 'customers.view'];
function permissionsFor(user) {
  const role = String(user.role || 'cashier');
  if (role === 'owner') return [...ALL_PERMS];
  let decoded = null;
  if (typeof user.permissions === 'string' && user.permissions !== '') { try { decoded = JSON.parse(user.permissions); } catch (_) { decoded = null; } }
  else if (Array.isArray(user.permissions)) decoded = user.permissions;
  if (!Array.isArray(decoded)) return defaultPermissions(role);
  const valid = ALL_PERMS.filter(k => decoded.includes(k));
  if (!valid.includes('dashboard.view')) valid.push('dashboard.view');
  return valid;
}
async function currentUser(DB, sess) {
  if (!sess) return null;
  const u = await DB.prepare('SELECT id, name, email, role, permissions, active, last_login_at FROM admin_users WHERE id = ?').bind(sess.u).first();
  if (!u || !+u.active) return null;
  return { ...u, active: +u.active, permissions: permissionsFor(u), is_owner: u.role === 'owner' };
}
const ownersCount = async DB => +(await DB.prepare("SELECT COUNT(*) AS n FROM admin_users WHERE role = 'owner' AND active = 1").first()).n;

async function adminLogin(request, env) {
  const DB = env.DB; const body = await jsonBody(request);
  const email = String(body.email ?? '').trim().toLowerCase(); const password = String(body.password ?? '');
  const now = Math.floor(Date.now() / 1000);
  const key = `login:${request.headers.get('CF-Connecting-IP') || 'local'}`;
  const row = await DB.prepare('SELECT count, until FROM login_attempts WHERE key = ?').bind(key).first();
  if (row && row.until > now) return fail('Demasiados intentos. Espera unos minutos.', 429);
  const user = await DB.prepare('SELECT * FROM admin_users WHERE email = ? AND active = 1 LIMIT 1').bind(email).first();
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    let count = (row ? row.count : 0) + 1; let until = 0;
    if (count >= 5) { count = 0; until = now + 300; }
    await DB.prepare('INSERT INTO login_attempts (key, count, until) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET count = excluded.count, until = excluded.until').bind(key, count, until).run();
    return fail('Correo o contraseña incorrectos.', 401);
  }
  await DB.batch([DB.prepare('DELETE FROM login_attempts WHERE key = ?').bind(key), DB.prepare('UPDATE admin_users SET last_login_at = ? WHERE id = ?').bind(nowSql(), user.id)]);
  const sess = { u: user.id, c: b64u(crypto.getRandomValues(new Uint8Array(32))), e: now + SESSION_TTL };
  const me = await currentUser(DB, sess);
  return json({ ok: true, data: { user: me, csrf: sess.c } }, 200, { 'Set-Cookie': await makeCookie(DB, sess) });
}

// ---- usuarios ----
async function listUsers(DB) {
  const { results } = await DB.prepare("SELECT id, name, email, role, permissions, active, last_login_at, created_at FROM admin_users ORDER BY (role = 'owner') DESC, name").all();
  return {
    users: results.map(r => ({ ...r, active: +r.active, permissions: permissionsFor(r), is_owner: r.role === 'owner' })),
    permissions: ALL_PERMS.map(k => ({ key: k, label: PERMISSIONS[k][0], group: PERMISSIONS[k][1] })),
    roles: ROLES,
    defaults: { owner: defaultPermissions('owner'), manager: defaultPermissions('manager'), cashier: defaultPermissions('cashier') },
  };
}
async function saveUser(DB, payload, actor) {
  const id = safeInt(payload.id ?? 0); const name = String(payload.name ?? '').trim();
  const email = String(payload.email ?? '').trim().toLowerCase(); const role = String(payload.role ?? 'cashier');
  const active = 'active' in payload ? (truthy(payload.active) ? 1 : 0) : 1;
  const password = String(payload.password ?? '');
  let permissions = Array.isArray(payload.permissions) ? payload.permissions : null;
  if (name === '' || Array.from(name).length > 120) return fail('El nombre del usuario es obligatorio.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Escribe un correo válido.');
  if (!(role in ROLES)) return fail('Selecciona un rol válido.');
  if (!id && password.length < 8) return fail('La contraseña debe tener al menos 8 caracteres.');
  if (password !== '' && password.length < 8) return fail('La nueva contraseña debe tener al menos 8 caracteres.');
  let existing = null;
  if (id) { existing = await DB.prepare('SELECT * FROM admin_users WHERE id = ?').bind(id).first(); if (!existing) return fail('Usuario no encontrado.', 404); }
  if (actor.role !== 'owner' && (role === 'owner' || (existing && existing.role === 'owner'))) return fail('Solo un administrador principal puede gestionar cuentas de administrador.');
  if (await DB.prepare('SELECT id FROM admin_users WHERE email = ? AND id <> ? LIMIT 1').bind(email, id).first()) return fail('Ya existe un usuario con ese correo.');
  if (existing && existing.role === 'owner' && (role !== 'owner' || !active) && (await ownersCount(DB)) <= 1) return fail('Debe existir al menos un administrador principal activo.');
  if (role === 'owner') permissions = [...ALL_PERMS];
  else if (permissions === null) permissions = defaultPermissions(role);
  else { permissions = ALL_PERMS.filter(k => permissions.map(String).includes(k)); if (!permissions.includes('dashboard.view')) permissions.push('dashboard.view'); }
  const permsJson = JSON.stringify(permissions);
  if (id) {
    if (password !== '') await DB.prepare('UPDATE admin_users SET name=?, email=?, role=?, permissions=?, active=?, password_hash=? WHERE id=?').bind(name, email, role, permsJson, active, await hashPassword(password), id).run();
    else await DB.prepare('UPDATE admin_users SET name=?, email=?, role=?, permissions=?, active=? WHERE id=?').bind(name, email, role, permsJson, active, id).run();
    return ok({ id });
  }
  const r = await DB.prepare('INSERT INTO admin_users (name, email, role, permissions, active, password_hash) VALUES (?, ?, ?, ?, ?, ?)').bind(name, email, role, permsJson, active, await hashPassword(password)).run();
  return ok({ id: r.meta.last_row_id });
}
async function deleteUser(DB, id, actor) {
  if (id === actor.id) return fail('No puedes eliminar tu propia cuenta.');
  const user = await DB.prepare('SELECT id, role FROM admin_users WHERE id = ?').bind(id).first();
  if (!user) return fail('Usuario no encontrado.', 404);
  if (user.role === 'owner') {
    if (actor.role !== 'owner') return fail('Solo un administrador principal puede eliminar otra cuenta de administrador.');
    if ((await ownersCount(DB)) <= 1) return fail('Debe existir al menos un administrador principal activo.');
  }
  await DB.prepare('DELETE FROM admin_users WHERE id = ?').bind(id).run();
  return ok({ deleted: true });
}

// ---- ajustes ----
const SETTINGS_ALLOWED = [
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
const SOCIAL_KEYS = ['instagram_url', 'facebook_url', 'threads_url', 'telegram_url', 'x_url', 'youtube_url', 'twitch_url', 'discord_url', 'linkedin_url', 'tiktok_url'];
function settingsStatements(DB, values) {
  const stmts = [];
  const up = (k, v) => stmts.push(DB.prepare('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value').bind(k, String(v)));
  for (const [key, raw] of Object.entries(values)) {
    if (!SETTINGS_ALLOWED.includes(key)) continue;
    let value = raw;
    if (typeof value === 'boolean') value = value ? '1' : '0';
    if (value !== null && typeof value === 'object') value = JSON.stringify(value);
    if (value === null || value === undefined) value = '';
    if (SOCIAL_KEYS.includes(key)) { value = String(value).trim(); if (value !== '' && !/^https?:\/\//i.test(value)) value = 'https://' + value.replace(/^[\/@ ]+/, ''); }
    if (key === 'map_lat' || key === 'map_lng') {
      value = String(value).trim();
      if (value !== '') { const n = Number(value); const limit = key === 'map_lat' ? 90 : 180; if (Number.isNaN(n) || n < -limit || n > limit) continue; value = n.toFixed(6); }
    }
    if (key === 'map_zoom') value = String(safeInt(value, 3, 21) || 16);
    if (key === 'exchange_rate') { const n = Number(value); if (!(n > 0)) continue; value = n.toFixed(4); }
    up(key, value);
  }
  if ('exchange_rate' in values) up('exchange_rate_updated_at', nowSql());
  return stmts;
}
const validCoords = (lat, lng) => lat !== null && lng !== null && lat !== '' && lng !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180 && !(Number(lat) === 0 && Number(lng) === 0);
async function adminSettings(DB) {
  const [sR, zR, aR] = await DB.batch([
    DB.prepare('SELECT setting_key, setting_value FROM settings'),
    DB.prepare('SELECT * FROM delivery_zones ORDER BY sort_order, id'),
    DB.prepare("SELECT id, method, label, bank, phone, cedula, holder, email, active, sort_order FROM payment_accounts WHERE method = 'pago_movil' ORDER BY sort_order, id"),
  ]);
  const settings = Object.fromEntries(sR.results.map(r => [r.setting_key, r.setting_value]));
  let hours = []; try { const d = JSON.parse(settings.business_hours || ''); if (d && typeof d === 'object') hours = d; } catch (_) { hours = []; }
  settings.business_hours = hours;
  const zones = zR.results.map(z => ({ ...z, fee: Number(z.fee), eta_min: +z.eta_min, eta_max: +z.eta_max }));
  const accounts = aR.results.map(a => ({ ...a, id: +a.id, active: +a.active, sort_order: +a.sort_order }));
  const rate = Number(settings.exchange_rate) > 0 ? Number(settings.exchange_rate) : 40;
  return { settings, zones, payment_accounts: accounts, open_status: openStatus(Array.isArray(hours) ? {} : hours), exchange_rate: rate };
}
async function saveSettings(DB, body) {
  const settings = body.settings && typeof body.settings === 'object' && !Array.isArray(body.settings) ? { ...body.settings } : {};
  if ('exchange_rate' in settings && Number(settings.exchange_rate) <= 0) return fail('La tasa debe ser mayor a cero.');
  if (settings.business_hours && typeof settings.business_hours === 'object') {
    const clean = {};
    for (const day of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']) {
      const row = settings.business_hours[day] && typeof settings.business_hours[day] === 'object' ? settings.business_hours[day] : {};
      clean[day] = { open: /^\d{2}:\d{2}$/.test(String(row.open ?? '')) ? row.open : '07:00', close: /^\d{2}:\d{2}$/.test(String(row.close ?? '')) ? row.close : '23:00', closed: truthy(row.closed) };
    }
    settings.business_hours = clean;
  }
  const stmts = settingsStatements(DB, settings);
  if (Array.isArray(body.zones)) {
    stmts.push(DB.prepare('DELETE FROM delivery_zones'));
    let i = 0;
    for (const zone of body.zones) {
      const name = String(zone && zone.name || '').trim(); if (name === '') continue;
      const ok2 = validCoords(zone.center_lat ?? null, zone.center_lng ?? null);
      const lat = ok2 ? Math.round(Number(zone.center_lat) * 1e7) / 1e7 : null; const lng = ok2 ? Math.round(Number(zone.center_lng) * 1e7) / 1e7 : null;
      stmts.push(DB.prepare('INSERT INTO delivery_zones (name, fee, eta_min, eta_max, center_lat, center_lng, radius_km, active, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(
        mbSub(name, 140), Math.max(0, safeFloat(zone.fee)), safeInt(zone.eta_min ?? 30, 5, 240), safeInt(zone.eta_max ?? 50, 5, 240), lat, lng,
        Math.max(0, Math.min(60, safeFloat(zone.radius_km))), 'active' in zone ? (truthy(zone.active) ? 1 : 0) : 1, ++i));
    }
  }
  if (Array.isArray(body.payment_accounts)) {
    if (body.payment_accounts.length > 12) return fail('Puedes registrar hasta 12 cuentas de Pago Móvil.');
    stmts.push(DB.prepare("DELETE FROM payment_accounts WHERE method = 'pago_movil'"));
    let first = null; let sort = 0;
    for (const a of body.payment_accounts) {
      if (!a || typeof a !== 'object') continue;
      const label = mbSub(String(a.label ?? '').trim(), 80); const bank = mbSub(String(a.bank ?? '').trim(), 120); const phone = mbSub(String(a.phone ?? '').trim(), 40);
      const cedula = mbSub(String(a.cedula ?? '').trim(), 30); const holder = mbSub(String(a.holder ?? '').trim(), 120);
      if (!label && !bank && !phone && !cedula && !holder) continue;
      const active = 'active' in a ? (truthy(a.active) ? 1 : 0) : 1; sort++;
      stmts.push(DB.prepare("INSERT INTO payment_accounts (method, label, bank, phone, cedula, holder, active, sort_order) VALUES ('pago_movil', ?, ?, ?, ?, ?, ?, ?)").bind(label, bank, phone, cedula, holder, active, sort));
      if (active && first === null) first = { bank, phone, cedula, holder };
    }
    stmts.push(...settingsStatements(DB, first
      ? { payment_pago_movil_bank: first.bank, payment_pago_movil_phone: first.phone, payment_pago_movil_cedula: first.cedula, payment_pago_movil_holder: first.holder }
      : { payment_pago_movil_bank: '', payment_pago_movil_phone: '', payment_pago_movil_cedula: '', payment_pago_movil_holder: '' }));
  }
  if (stmts.length) await DB.batch(stmts);
  return ok({ saved: true });
}

// =====================================================================
// Enrutador de /api/index.php?action=admin/...
// =====================================================================
async function handleAdmin(action, request, env) {
  const DB = env.DB; const method = request.method;
  if (action === 'admin/login') return method === 'POST' ? adminLogin(request, env) : fail('Método no permitido.', 405);
  if (action === 'admin/logout') return json({ ok: true, data: { logged_out: true } }, 200, { 'Set-Cookie': CLEAR_COOKIE });
  const sess = await readSession(request, DB);
  const user = await currentUser(DB, sess);
  if (!user) return fail('Debes iniciar sesión.', 401);
  if (action === 'admin/session') return ok({ user, csrf: sess.c });
  if (method === 'POST' && !safeEq(request.headers.get('X-CSRF-Token') || '', sess.c)) return fail('Token de seguridad inválido. Recarga la página.', 419);
  const need = PERMISSION_FOR_ACTION[action];
  if (need && !user.permissions.includes(need)) return fail('No tienes permisos para realizar esta acción.', 403);

  if (action === 'admin/users') return ok(await listUsers(DB));
  if (action === 'admin/user/save' && method === 'POST') return saveUser(DB, await jsonBody(request), user);
  if (action === 'admin/user/delete' && method === 'POST') return deleteUser(DB, safeInt((await jsonBody(request)).id ?? 0), user);
  if (action === 'admin/settings') return ok(await adminSettings(DB));
  if (action === 'admin/settings/save' && method === 'POST') return saveSettings(DB, await jsonBody(request));
  if (action === 'admin/password' && method === 'POST') {
    const body = await jsonBody(request); const next = String(body.new_password ?? '');
    if (next.length < 8) return fail('La nueva contraseña debe tener al menos 8 caracteres.');
    const row = await DB.prepare('SELECT password_hash FROM admin_users WHERE id = ?').bind(user.id).first();
    if (!(await verifyPassword(String(body.current_password ?? ''), row && row.password_hash))) return fail('La contraseña actual no es correcta.');
    await DB.prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?').bind(await hashPassword(next), user.id).run();
    return ok({ updated: true });
  }
  if (action in PERMISSION_FOR_ACTION) return fail('Esta sección se está migrando a Cloudflare y estará disponible pronto.', 501);
  return fail('Acción administrativa no encontrada.', 404);
}

// ---- API ----
async function handleApi(request, env) {
  const url = new URL(request.url);
  const action = (url.searchParams.get('action') || '').trim();
  if (!action) return fail('Indica una acción de la API.', 400);
  try {
    if (action.startsWith('admin/')) return await handleAdmin(action, request, env);
    if (action === 'health') return ok({ version: VERSION, time: localNow().iso, platform: 'cloudflare-workers+d1' });
    if (action === 'bootstrap') {
      if (request.method !== 'GET') return fail('Método no permitido.', 405);
      return ok(await bootstrap(env.DB));
    }
  } catch (e) {
    console.error('API error', e && e.message);
    return fail('Ocurrió un error inesperado. Intenta nuevamente.', 500);
  }
  return fail('Esta función se está migrando a Cloudflare y estará disponible pronto. Por ahora haz tu pedido por WhatsApp.', 501);
}

// ---- sitio estático ----
const HTML_HEADERS = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; frame-src https://www.google.com https://maps.google.com; object-src 'none'; base-uri 'self'; form-action 'self'",
};
async function serveStatic(request, url) {
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith('/')) path += 'index.html';
  if (path.includes('..') || /\/\./.test(path)) return new Response('No encontrado', { status: 404 });
  if (/^\/transporte(\/|$)/.test(path)) {
    return new Response('Este panel se está migrando a Cloudflare y estará disponible pronto.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const ext = (path.split('.').pop() || '').toLowerCase();
  if (!MIME[ext]) return new Response('No encontrado', { status: 404 });
  const upstream = await fetch(`${STATIC_BASE}${path}`, { cf: { cacheTtl: 900, cacheEverything: true } });
  if (!upstream.ok) return new Response('No encontrado', { status: 404 });
  const headers = new Headers({ 'Content-Type': MIME[ext], 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' });
  headers.set('Cache-Control', path === '/sw.js' ? 'no-cache' : ext === 'html' ? 'public, max-age=300' : 'public, max-age=86400');
  if (ext === 'html') for (const [k, v] of Object.entries(HTML_HEADERS)) headers.set(k, v);
  if (path.startsWith('/admin/')) { headers.set('X-Robots-Tag', 'noindex, nofollow'); headers.set('Cache-Control', 'no-store'); }
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: 200, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/index.php' || url.pathname === '/api' || url.pathname === '/api/') return handleApi(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') return fail('Método no permitido.', 405);
    return serveStatic(request, url);
  },
};
