// TORO GALLO · Worker de Cloudflare (Fase 1)
// Sirve el sitio público de clientes y la API de lectura (bootstrap, health) sobre D1.
// Las demás rutas de la API PHP (pedidos, admin, repartidores) se migran en las siguientes fases.

const VERSION = '1.1.3-cf3';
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
const DRIVER_COOKIE = 'tg_driver';
class ApiError extends Error { constructor(message, status = 422) { super(message); this.status = status; } }
const CLEAR_COOKIE = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
function parseCookies(request) {
  const out = {};
  for (const raw of (request.headers.get('Cookie') || '').split(';')) { const part = raw.trim(); const i = part.indexOf('='); if (i > 0) out[part.slice(0, i)] = part.slice(i + 1); }
  return out;
}
async function readSession(request, DB, name = COOKIE) {
  const raw = parseCookies(request)[name];
  if (!raw) return null;
  const [p, sig] = raw.split('.');
  if (!p || !sig || !safeEq(await sign(DB, p), sig)) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(unb64u(p)));
    return d && d.e > Math.floor(Date.now() / 1000) ? d : null;
  } catch (_) { return null; }
}
async function makeCookie(DB, data, name = COOKIE) {
  const p = b64u(enc.encode(JSON.stringify(data)));
  return `${name}=${p}.${await sign(DB, p)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL}`;
}
async function jsonBody(request) {
  try { const d = JSON.parse(await request.text()); return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; } catch (_) { return {}; }
}
const clearCookieFor = name => `${name}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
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
// Pedidos de reparto y repartidores (equivale a DriverService.php, driver.php y partes de OrderService.php)
// =====================================================================
const VEHICLE_TYPES = { moto: 'Moto', carro: 'Carro', bicicleta: 'Bicicleta', otro: 'Otro' };
const STAGES = { assigned: 'Asignado', at_restaurant: 'Recibido en el restaurante', on_route: 'En camino', delivered: 'Entregado al cliente', confirmed: 'Entrega confirmada' };
const stageLabel = s => STAGES[s] || s;
const ORDER_STATUS = { pending_confirmation: 'Recibido', confirmed: 'Confirmado', preparing: 'En preparación', ready: 'Listo', on_the_way: 'En camino', delivered: 'Entregado', cancelled: 'Cancelado' };
const PAYMENT_STATUS = { pending: 'Pago pendiente', under_review: 'Por verificar', verified: 'Pago verificado', rejected: 'Pago rechazado', partial: 'Pago parcial' };
const ORDER_TYPES = { delivery: 'Delivery', pickup: 'Retiro Express', dinein: 'En el local' };
const today = () => nowSql().slice(0, 10);
const uploadUrl = p => (p ? `/uploads/${String(p).replace(/^\/+/, '')}` : null);
const phoneNormalized = phone => { let d = String(phone).replace(/\D+/g, ''); if (d.startsWith('0') && d.length === 11) d = '58' + d.slice(1); if (d.startsWith('58') && d.length === 12) return d; if (d.length === 10) return '58' + d; return d; };
const MAX_PHOTO_BYTES = 1400000; // límite por fila de D1 (2 MB) con margen

function decodeImage(data) {
  if (typeof data !== 'string' || data === '') return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(data.slice(0, 40));
  if (!m) throw new ApiError('La foto debe ser JPG, PNG o WEBP.');
  const b64 = data.slice(m[0].length).replace(/[\r\n]/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64.slice(0, 64))) throw new ApiError('La foto está dañada.');
  if (Math.floor(b64.length * 3 / 4) > MAX_PHOTO_BYTES) throw new ApiError('La foto es demasiado pesada. Usa una imagen de menos de 1.4 MB.');
  let head; try { head = atob(b64.slice(0, 16)); } catch (_) { throw new ApiError('La foto está dañada.'); }
  const isJpg = head.startsWith('\xff\xd8\xff'); const isPng = head.startsWith('\x89PNG'); const isWebp = head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP';
  if (!(isJpg || isPng || isWebp)) throw new ApiError('El archivo no es una imagen válida.');
  return { mime: isJpg ? 'image/jpeg' : isPng ? 'image/png' : 'image/webp', ext: isJpg ? 'jpg' : isPng ? 'png' : 'webp', b64 };
}
async function storePhoto(DB, driverId, photo, kind) {
  const path = `drivers/${driverId}-${kind}-${b64u(crypto.getRandomValues(new Uint8Array(4)))}.${photo.ext}`;
  const column = kind === 'document' ? 'document_photo_path' : 'photo_path';
  await DB.batch([
    DB.prepare('INSERT INTO files (path, mime, data, created_at) VALUES (?, ?, ?, ?)').bind(path, photo.mime, photo.b64, nowSql()),
    DB.prepare(`UPDATE drivers SET ${column} = ? WHERE id = ?`).bind(path, driverId),
  ]);
  return path;
}
const removeFile = (DB, path) => (path ? DB.prepare('DELETE FROM files WHERE path = ?').bind(path).run() : null);

async function driverCounts(DB, id) {
  const r = await DB.prepare(`SELECT SUM(CASE WHEN status NOT IN ('delivered','cancelled') THEN 1 ELSE 0 END) AS a,
    SUM(CASE WHEN delivery_status = 'confirmed' AND substr(updated_at, 1, 10) = ? THEN 1 ELSE 0 END) AS d FROM orders WHERE driver_id = ?`).bind(today(), id).first();
  return { active_orders: +(r && r.a || 0), delivered_today: +(r && r.d || 0) };
}
function presentDriver(d, counts = null) {
  const { password_hash, ...rest } = d;
  return { ...rest, id: +d.id, active: +d.active, photo_url: uploadUrl(d.photo_path), document_photo_url: uploadUrl(d.document_photo_path),
    vehicle_type_label: VEHICLE_TYPES[d.vehicle_type || 'otro'] || 'Otro', availability_label: (d.availability || 'available') === 'available' ? 'Disponible' : 'Fuera de servicio', ...(counts || {}) };
}
async function currentDriver(DB, sess) {
  if (!sess) return null;
  const d = await DB.prepare('SELECT * FROM drivers WHERE id = ? LIMIT 1').bind(sess.d).first();
  if (!d || !+d.active) return null;
  await DB.prepare('UPDATE drivers SET last_seen_at = ? WHERE id = ?').bind(nowSql(), d.id).run();
  return presentDriver(d, await driverCounts(DB, d.id));
}

// ---- pedidos ----
async function hydrateOrder(DB, order) {
  const id = +order.id;
  const [itemsR, optsR, payR, histR, evR] = await DB.batch([
    DB.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').bind(id),
    DB.prepare('SELECT o.* FROM order_item_options o INNER JOIN order_items i ON i.id = o.order_item_id WHERE i.order_id = ? ORDER BY o.id').bind(id),
    DB.prepare('SELECT * FROM payments WHERE order_id = ? ORDER BY id').bind(id),
    DB.prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id').bind(id),
    DB.prepare('SELECT e.*, d.name AS driver_name FROM order_delivery_events e LEFT JOIN drivers d ON d.id = e.driver_id WHERE e.order_id = ? ORDER BY e.created_at, e.id').bind(id),
  ]);
  const items = itemsR.results.map(it => {
    let pb = null; try { pb = JSON.parse(it.price_breakdown ?? 'null'); } catch (_) { pb = null; }
    return { ...it, options: optsR.results.filter(o => o.order_item_id === it.id), price_breakdown: pb, quantity: +it.quantity, unit_price: Number(it.unit_price), line_total: Number(it.line_total) };
  });
  const payments = payR.results.map(p => ({ ...p, amount_usd: Number(p.amount_usd), amount_bs: Number(p.amount_bs), proof_url: uploadUrl(p.proof_path) }));
  const events = evR.results.map(e => ({ ...e, driver_id: e.driver_id !== null ? +e.driver_id : null, lat: e.lat !== null ? Number(e.lat) : null, lng: e.lng !== null ? Number(e.lng) : null, stage_label: stageLabel(String(e.stage)) }));
  let driver = null;
  if (order.driver_id) {
    const d = await DB.prepare('SELECT id, name, phone, phone_normalized, photo_path, vehicle_type, vehicle_plate, availability FROM drivers WHERE id = ?').bind(order.driver_id).first();
    if (d) driver = { ...d, id: +d.id, photo_url: uploadUrl(d.photo_path), vehicle_type_label: VEHICLE_TYPES[d.vehicle_type || 'otro'] || 'Otro' };
  }
  const ds = order.delivery_status || 'unassigned';
  return { ...order, id, delivery_lat: order.delivery_lat !== null ? Number(order.delivery_lat) : null, delivery_lng: order.delivery_lng !== null ? Number(order.delivery_lng) : null,
    delivery_status: ds, delivery_status_label: stageLabel(ds), driver, delivery_events: events,
    subtotal: Number(order.subtotal), delivery_fee: Number(order.delivery_fee), discount: Number(order.discount), total_usd: Number(order.total_usd), exchange_rate: Number(order.exchange_rate), total_bs: Number(order.total_bs),
    items, payments, history: histR.results, items_count: items.reduce((a, i) => a + i.quantity, 0),
    status_label: ORDER_STATUS[order.status] || order.status, payment_status_label: PAYMENT_STATUS[order.payment_status] || order.payment_status, type_label: ORDER_TYPES[order.order_type] || order.order_type };
}
async function getOrderById(DB, id) {
  const order = await DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  if (!order) throw new ApiError('Pedido no encontrado.', 404);
  return hydrateOrder(DB, order);
}
function driverOrderSummary(o) {
  const ds = o.delivery_status || 'assigned';
  return { ...o, id: +o.id, total_usd: Number(o.total_usd), items_count: +o.items_count, status_label: ORDER_STATUS[o.status] || o.status, delivery_status: ds, delivery_stage_label: stageLabel(ds),
    delivery_lat: o.delivery_lat !== null ? Number(o.delivery_lat) : null, delivery_lng: o.delivery_lng !== null ? Number(o.delivery_lng) : null };
}
async function assignedOrders(DB, driverId) {
  const { results } = await DB.prepare(`SELECT o.*, (SELECT COALESCE(SUM(quantity), 0) FROM order_items WHERE order_id = o.id) AS items_count
    FROM orders o WHERE o.driver_id = ? AND o.status <> 'cancelled'
    ORDER BY (o.delivery_status IN ('delivered','confirmed')) ASC, o.created_at DESC LIMIT 80`).bind(driverId).all();
  const active = []; const history = [];
  for (const row of results) { const o = driverOrderSummary(row); (['delivered', 'confirmed'].includes(o.delivery_status) || o.status === 'delivered' ? history : active).push(o); }
  const c = await driverCounts(DB, driverId);
  return { active, history: history.slice(0, 30), stats: { active: active.length, delivered_today: c.delivered_today } };
}
async function awardLoyalty(DB, order, who) {
  if (!order || +order.loyalty_earned > 0 || !order.customer_id) return [];
  const row = await DB.prepare("SELECT setting_value FROM settings WHERE setting_key = 'loyalty_rate'").first();
  const rate = row && Number(row.setting_value) >= 0 && row.setting_value !== '' ? Number(row.setting_value) : 1;
  const points = Math.floor(Number(order.total_usd) * Math.max(0, rate));
  if (points <= 0) return [];
  return [
    DB.prepare('UPDATE customers SET points = points + ?, total_spent = total_spent + ? WHERE id = ?').bind(points, Number(order.total_usd), order.customer_id),
    DB.prepare("INSERT INTO loyalty_transactions (customer_id, order_id, points, transaction_type, note, created_at) VALUES (?, ?, ?, 'earn', ?, ?)").bind(order.customer_id, order.id, points, `Puntos por pedido ${order.code} · ${who}`, nowSql()),
    DB.prepare('UPDATE orders SET loyalty_earned = ? WHERE id = ?').bind(points, order.id),
  ];
}
async function setDeliveryStage(DB, orderId, driverId, stage, lat, lng, note = '') {
  if (!['at_restaurant', 'on_route', 'delivered', 'confirmed'].includes(stage)) throw new ApiError('Etapa de entrega inválida.');
  const order = await DB.prepare('SELECT * FROM orders WHERE id = ? AND driver_id = ?').bind(orderId, driverId).first();
  if (!order) throw new ApiError('Este pedido no está asignado a tu cuenta.', 404);
  if (order.status === 'cancelled') throw new ApiError('El pedido fue cancelado.');
  const dr = await DB.prepare('SELECT name FROM drivers WHERE id = ?').bind(driverId).first(); const driverName = dr ? dr.name : '';
  const current = order.delivery_status || 'assigned';
  const required = { at_restaurant: ['assigned'], on_route: ['at_restaurant'], delivered: ['on_route'], confirmed: ['delivered'] };
  if (current === stage) throw new ApiError('Ese paso ya quedó registrado.');
  if (!required[stage].includes(current)) throw new ApiError(`Completa los pasos anteriores antes de marcar "${stageLabel(stage)}".`);
  if (stage !== 'confirmed' && order.status === 'pending_confirmation') throw new ApiError('El restaurante aún no ha confirmado este pedido.');
  if (stage !== 'confirmed' && order.status === 'delivered') throw new ApiError('El pedido ya fue marcado como entregado por el equipo.');
  const okc = validCoords(lat, lng);
  const latV = okc ? Math.round(Number(lat) * 1e7) / 1e7 : null; const lngV = okc ? Math.round(Number(lng) * 1e7) / 1e7 : null;
  const defaults = { at_restaurant: 'Pedido recibido en el restaurante.', on_route: 'Repartidor en camino al cliente.', delivered: 'Pedido entregado al cliente.', confirmed: 'Entrega confirmada con éxito.' };
  const eventNote = mbSub(String(note).trim() || defaults[stage], 300);
  let newStatus = null; let statusNote = null;
  if (stage === 'on_route' && order.status !== 'on_the_way' && ['confirmed', 'preparing', 'ready'].includes(order.status)) { newStatus = 'on_the_way'; statusNote = `En camino con ${driverName}.`; }
  else if (stage === 'delivered' && order.status !== 'delivered') { newStatus = 'delivered'; statusNote = `Pedido entregado por ${driverName}.`; }
  else if (stage === 'confirmed') statusNote = `Entrega confirmada por ${driverName}.`;
  const ts = nowSql();
  const stmts = [
    DB.prepare('UPDATE orders SET delivery_status = ?, updated_at = ? WHERE id = ?').bind(stage, ts, orderId),
    DB.prepare('INSERT INTO order_delivery_events (order_id, driver_id, stage, note, lat, lng, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(orderId, driverId, stage, eventNote, latV, lngV, ts),
  ];
  if (newStatus) { stmts.push(DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(newStatus, orderId)); if (newStatus === 'delivered') stmts.push(...await awardLoyalty(DB, order, driverName)); }
  if (statusNote) stmts.push(DB.prepare('INSERT INTO order_status_history (order_id, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)').bind(orderId, newStatus || order.status, mbSub(statusNote, 300), driverName || 'Transporte', ts));
  await DB.batch(stmts);
  return getOrderById(DB, orderId);
}
async function assignDriver(DB, orderId, driverId, admin, note = '') {
  const order = await DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
  if (!order) throw new ApiError('Pedido no encontrado.', 404);
  if (order.order_type !== 'delivery') throw new ApiError('Solo los pedidos de delivery pueden asignarse a un repartidor.');
  if (['delivered', 'cancelled'].includes(order.status)) throw new ApiError('Este pedido ya está cerrado y no puede reasignarse.');
  const ts = nowSql();
  if (driverId <= 0) {
    await DB.batch([
      DB.prepare("UPDATE orders SET driver_id = NULL, delivery_status = 'unassigned', updated_at = ? WHERE id = ?").bind(ts, orderId),
      DB.prepare("INSERT INTO order_delivery_events (order_id, driver_id, stage, note, created_at) VALUES (?, NULL, 'unassigned', ?, ?)").bind(orderId, mbSub(String(note).trim() || 'Repartidor retirado del pedido.', 300), ts),
      DB.prepare('INSERT INTO order_status_history (order_id, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)').bind(orderId, order.status, 'Pedido sin repartidor asignado.', admin.name, ts),
    ]);
    return getOrderById(DB, orderId);
  }
  const driver = await DB.prepare('SELECT * FROM drivers WHERE id = ? LIMIT 1').bind(driverId).first();
  if (!driver || !+driver.active) throw new ApiError('Selecciona un repartidor activo.');
  const message = mbSub(String(note).trim() || `Pedido asignado a ${driver.name}.`, 300);
  await DB.batch([
    DB.prepare("UPDATE orders SET driver_id = ?, delivery_status = 'assigned', updated_at = ? WHERE id = ?").bind(driverId, ts, orderId),
    DB.prepare("INSERT INTO order_delivery_events (order_id, driver_id, stage, note, created_at) VALUES (?, ?, 'assigned', ?, ?)").bind(orderId, driverId, message, ts),
    DB.prepare('INSERT INTO order_status_history (order_id, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)').bind(orderId, order.status, message, admin.name, ts),
  ]);
  return getOrderById(DB, orderId);
}

// ---- gestión de repartidores (panel administrador) ----
async function listDrivers(DB) {
  const [dR, oR, rR] = await DB.batch([
    DB.prepare(`SELECT d.*, (SELECT COUNT(*) FROM orders o WHERE o.driver_id = d.id AND o.status NOT IN ('delivered','cancelled')) AS active_orders,
      (SELECT COUNT(*) FROM orders o WHERE o.driver_id = d.id AND o.delivery_status = 'confirmed' AND substr(o.updated_at, 1, 10) = ?) AS delivered_today
      FROM drivers d ORDER BY d.active DESC, (d.availability = 'available') DESC, d.name`).bind(today()),
    DB.prepare(`SELECT o.id, o.code, o.status, o.delivery_status, o.customer_name, o.customer_phone, o.delivery_address, o.delivery_zone_name, o.total_usd, o.driver_id, o.created_at, d.name AS driver_name
      FROM orders o LEFT JOIN drivers d ON d.id = o.driver_id WHERE o.order_type = 'delivery' AND o.status NOT IN ('delivered','cancelled') ORDER BY o.created_at DESC LIMIT 60`),
    DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE delivery_status IN ('at_restaurant','on_route')"),
  ]);
  const drivers = dR.results.map(r => ({ ...presentDriver(r), active_orders: +r.active_orders, delivered_today: +r.delivered_today }));
  const deliveryOrders = oR.results.map(r => ({ ...r, id: +r.id, driver_id: r.driver_id !== null ? +r.driver_id : null, total_usd: Number(r.total_usd), delivery_stage_label: stageLabel(String(r.delivery_status)) }));
  return { drivers, stats: { total: drivers.length, active: drivers.filter(d => d.active === 1).length, available: drivers.filter(d => d.active === 1 && d.availability === 'available').length,
    pending: drivers.filter(d => d.active === 0).length, on_route: +rR.results[0].n }, vehicle_types: VEHICLE_TYPES, delivery_orders: deliveryOrders };
}
async function getDriver(DB, id) {
  const d = await DB.prepare('SELECT * FROM drivers WHERE id = ? LIMIT 1').bind(id).first();
  return d ? presentDriver(d, await driverCounts(DB, id)) : null;
}
async function saveDriver(DB, p) {
  const id = safeInt(p.id ?? 0); const name = String(p.name ?? '').trim(); const email = String(p.email ?? '').trim().toLowerCase(); const password = String(p.password ?? '');
  const documentId = mbSub(String(p.document_id ?? '').trim(), 40); const phone = mbSub(String(p.phone ?? '').trim(), 40); const pn = phoneNormalized(phone);
  let vehicleType = String(p.vehicle_type ?? 'moto'); const brand = mbSub(String(p.vehicle_brand ?? '').trim(), 80); const model = mbSub(String(p.vehicle_model ?? '').trim(), 80);
  const color = mbSub(String(p.vehicle_color ?? '').trim(), 60); const plate = mbSub(String(p.vehicle_plate ?? '').trim(), 30).toUpperCase();
  let availability = String(p.availability ?? 'available'); const active = 'active' in p ? (truthy(p.active) ? 1 : 0) : 1;
  if (Array.from(name).length < 3) throw new ApiError('Escribe el nombre completo del repartidor.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError('Escribe un correo válido.');
  if (!id && password.length < 8) throw new ApiError('La contraseña debe tener al menos 8 caracteres.');
  if (password !== '' && password.length < 8) throw new ApiError('La nueva contraseña debe tener al menos 8 caracteres.');
  if (Array.from(documentId).length < 5) throw new ApiError('Indica la cédula o documento del repartidor.');
  if (pn.length < 10) throw new ApiError('Indica un teléfono válido.');
  if (plate === '') throw new ApiError('Indica la placa del vehículo.');
  if (!(vehicleType in VEHICLE_TYPES)) vehicleType = 'otro';
  if (!['available', 'off_duty'].includes(availability)) availability = 'available';
  let existing = null;
  if (id) { existing = await DB.prepare('SELECT * FROM drivers WHERE id = ?').bind(id).first(); if (!existing) throw new ApiError('Repartidor no encontrado.', 404); }
  if (await DB.prepare('SELECT id FROM drivers WHERE email = ? AND id <> ? LIMIT 1').bind(email, id).first()) throw new ApiError('Ya existe un repartidor con ese correo.');
  const photo = decodeImage(p.photo_data); const docPhoto = decodeImage(p.document_photo_data);
  let driverId = id;
  if (id) {
    const f = [name, email, documentId, phone, pn, vehicleType, brand, model, color, plate, availability, active];
    if (password !== '') await DB.prepare('UPDATE drivers SET name=?, email=?, document_id=?, phone=?, phone_normalized=?, vehicle_type=?, vehicle_brand=?, vehicle_model=?, vehicle_color=?, vehicle_plate=?, availability=?, active=?, password_hash=? WHERE id=?').bind(...f, await hashPassword(password), id).run();
    else await DB.prepare('UPDATE drivers SET name=?, email=?, document_id=?, phone=?, phone_normalized=?, vehicle_type=?, vehicle_brand=?, vehicle_model=?, vehicle_color=?, vehicle_plate=?, availability=?, active=? WHERE id=?').bind(...f, id).run();
  } else {
    const r = await DB.prepare('INSERT INTO drivers (name, email, password_hash, document_id, phone, phone_normalized, vehicle_type, vehicle_brand, vehicle_model, vehicle_color, vehicle_plate, availability, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(name, email, await hashPassword(password), documentId, phone, pn, vehicleType, brand, model, color, plate, availability, active, nowSql()).run();
    driverId = r.meta.last_row_id;
  }
  if (photo) { await removeFile(DB, existing && existing.photo_path); await storePhoto(DB, driverId, photo, 'photo'); }
  else if (truthy(p.remove_photo)) { await removeFile(DB, existing && existing.photo_path); await DB.prepare('UPDATE drivers SET photo_path = NULL WHERE id = ?').bind(driverId).run(); }
  if (docPhoto) { await removeFile(DB, existing && existing.document_photo_path); await storePhoto(DB, driverId, docPhoto, 'document'); }
  else if (truthy(p.remove_document_photo)) { await removeFile(DB, existing && existing.document_photo_path); await DB.prepare('UPDATE drivers SET document_photo_path = NULL WHERE id = ?').bind(driverId).run(); }
  return { id: driverId };
}
async function deleteDriver(DB, id) {
  const d = await DB.prepare('SELECT * FROM drivers WHERE id = ?').bind(id).first();
  if (!d) throw new ApiError('Repartidor no encontrado.', 404);
  const n = +(await DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE driver_id = ? AND status NOT IN ('delivered','cancelled')").bind(id).first()).n;
  if (n > 0) throw new ApiError('No puedes eliminar un repartidor con pedidos activos. Reasigna sus pedidos primero.');
  await removeFile(DB, d.photo_path); await removeFile(DB, d.document_photo_path);
  await DB.batch([DB.prepare('UPDATE orders SET driver_id = NULL WHERE driver_id = ?').bind(id), DB.prepare('DELETE FROM drivers WHERE id = ?').bind(id)]);
}

// ---- API de repartidores ----
async function driverPayload(DB, driver, csrf) {
  const orders = await assignedOrders(DB, driver.id);
  return { driver, csrf, stats: { active: orders.active.length, delivered_today: orders.stats.delivered_today } };
}
async function handleDriver(action, request, env) {
  const DB = env.DB; const method = request.method;
  if (action === 'driver/register') {
    if (method !== 'POST') return fail('Método no permitido.', 405);
    const p = await jsonBody(request);
    const name = String(p.name ?? '').trim(); const email = String(p.email ?? '').trim().toLowerCase(); const password = String(p.password ?? '');
    const documentId = String(p.document_id ?? '').trim(); const phone = String(p.phone ?? '').trim(); const pn = phoneNormalized(phone);
    let vehicleType = String(p.vehicle_type ?? 'moto'); const plate = mbSub(String(p.vehicle_plate ?? '').trim(), 30).toUpperCase();
    if (Array.from(name).length < 3) return fail('Escribe tu nombre y apellido.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Escribe un correo válido.');
    if (password.length < 8) return fail('La contraseña debe tener al menos 8 caracteres.');
    if (Array.from(documentId).length < 5) return fail('Indica tu cédula o documento de identidad.');
    if (pn.length < 10) return fail('Indica un teléfono válido (ej. 0414-0000000).');
    if (!(vehicleType in VEHICLE_TYPES)) vehicleType = 'otro';
    if (plate === '') return fail('Indica la placa o identificación de tu vehículo.');
    if (await DB.prepare('SELECT id FROM drivers WHERE email = ? LIMIT 1').bind(email).first()) return fail('Ya existe una cuenta con ese correo.');
    const photo = decodeImage(p.photo_data); const docPhoto = decodeImage(p.document_photo_data);
    const r = await DB.prepare('INSERT INTO drivers (name, email, password_hash, document_id, phone, phone_normalized, vehicle_type, vehicle_brand, vehicle_model, vehicle_color, vehicle_plate, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)')
      .bind(mbSub(name, 160), email, await hashPassword(password), mbSub(documentId, 40), mbSub(phone, 40), pn, vehicleType, mbSub(String(p.vehicle_brand ?? '').trim(), 80), mbSub(String(p.vehicle_model ?? '').trim(), 80), mbSub(String(p.vehicle_color ?? '').trim(), 60), plate, nowSql()).run();
    const driverId = r.meta.last_row_id;
    try { if (photo) await storePhoto(DB, driverId, photo, 'photo'); if (docPhoto) await storePhoto(DB, driverId, docPhoto, 'document'); } catch (e) { console.error('foto de repartidor', e && e.message); }
    return ok({ pending: true, message: 'Registro recibido. El equipo de TORO GALLO revisará tus datos y activará tu cuenta.' });
  }
  if (action === 'driver/login') {
    if (method !== 'POST') return fail('Método no permitido.', 405);
    const body = await jsonBody(request); const email = String(body.email ?? '').trim().toLowerCase(); const password = String(body.password ?? '');
    const now = Math.floor(Date.now() / 1000); const key = `driver:${request.headers.get('CF-Connecting-IP') || 'local'}`;
    const row = await DB.prepare('SELECT count, until FROM login_attempts WHERE key = ?').bind(key).first();
    if (row && row.until > now) return fail('Demasiados intentos. Espera unos minutos.', 429);
    const d = await DB.prepare('SELECT * FROM drivers WHERE email = ? LIMIT 1').bind(email).first();
    if (!d || !(await verifyPassword(password, d.password_hash))) {
      let count = (row ? row.count : 0) + 1; let until = 0; if (count >= 6) { count = 0; until = now + 300; }
      await DB.prepare('INSERT INTO login_attempts (key, count, until) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET count = excluded.count, until = excluded.until').bind(key, count, until).run();
      return fail('Correo o contraseña incorrectos.', 401);
    }
    if (!+d.active) return fail('Tu cuenta aún no está activada. El equipo de TORO GALLO debe aprobarla.', 403);
    await DB.batch([DB.prepare('DELETE FROM login_attempts WHERE key = ?').bind(key), DB.prepare('UPDATE drivers SET last_login_at = ?, last_seen_at = ? WHERE id = ?').bind(nowSql(), nowSql(), d.id)]);
    const sess = { d: d.id, c: b64u(crypto.getRandomValues(new Uint8Array(32))), e: now + SESSION_TTL };
    const me = await currentDriver(DB, sess);
    return json({ ok: true, data: await driverPayload(DB, me, sess.c) }, 200, { 'Set-Cookie': await makeCookie(DB, sess, DRIVER_COOKIE) });
  }
  if (action === 'driver/logout') return json({ ok: true, data: { logged_out: true } }, 200, { 'Set-Cookie': clearCookieFor(DRIVER_COOKIE) });
  const sess = await readSession(request, DB, DRIVER_COOKIE);
  const driver = await currentDriver(DB, sess);
  if (!driver) return fail('Debes iniciar sesión como repartidor.', 401);
  if (method === 'POST' && !safeEq(request.headers.get('X-CSRF-Token') || '', sess.c)) return fail('Token de seguridad inválido. Recarga la página.', 419);
  const url = new URL(request.url);
  if (action === 'driver/session') return method === 'GET' ? ok(await driverPayload(DB, driver, sess.c)) : fail('Método no permitido.', 405);
  if (action === 'driver/orders') return method === 'GET' ? ok(await assignedOrders(DB, driver.id)) : fail('Método no permitido.', 405);
  if (action === 'driver/order') {
    if (method !== 'GET') return fail('Método no permitido.', 405);
    const id = safeInt(url.searchParams.get('id') ?? 0);
    const o = await DB.prepare('SELECT * FROM orders WHERE id = ? AND driver_id = ? LIMIT 1').bind(id, driver.id).first();
    if (!o) return fail('Este pedido no está asignado a tu cuenta.', 404);
    return ok(await hydrateOrder(DB, o));
  }
  if (action === 'driver/stage' && method === 'POST') {
    const b = await jsonBody(request);
    const lat = b.lat !== undefined && b.lat !== null && b.lat !== '' && Number.isFinite(Number(b.lat)) ? Number(b.lat) : null;
    const lng = b.lng !== undefined && b.lng !== null && b.lng !== '' && Number.isFinite(Number(b.lng)) ? Number(b.lng) : null;
    return ok(await setDeliveryStage(DB, safeInt(b.order_id ?? 0), driver.id, String(b.stage ?? ''), lat, lng, String(b.note ?? '')));
  }
  if (action === 'driver/availability' && method === 'POST') {
    const a = String((await jsonBody(request)).availability ?? 'available');
    if (!['available', 'off_duty'].includes(a)) return fail('Disponibilidad inválida.');
    await DB.prepare('UPDATE drivers SET availability = ? WHERE id = ?').bind(a, driver.id).run();
    return ok(await getDriver(DB, driver.id));
  }
  return fail('Acción de transporte no encontrada.', 404);
}

// ---- archivos subidos (fotos y comprobantes): solo con sesión autorizada ----
async function serveUpload(request, env, url) {
  const DB = env.DB; const path = decodeURIComponent(url.pathname.replace(/^\/uploads\//, ''));
  if (!/^(drivers|proofs)\/[A-Za-z0-9._-]+$/.test(path)) return new Response('No encontrado', { status: 404 });
  let allowed = false;
  const admin = await currentUser(DB, await readSession(request, DB));
  if (admin) allowed = admin.permissions.includes(path.startsWith('drivers/') ? 'drivers.view' : 'orders.view');
  if (!allowed && path.startsWith('drivers/')) {
    const dsess = await readSession(request, DB, DRIVER_COOKIE);
    if (dsess && path.startsWith(`drivers/${dsess.d}-`)) allowed = true;
  }
  if (!allowed) return new Response('No autorizado', { status: 403, headers: { 'Cache-Control': 'no-store' } });
  const f = await DB.prepare('SELECT mime, data FROM files WHERE path = ?').bind(path).first();
  if (!f) return new Response('No encontrado', { status: 404 });
  const bin = atob(f.data); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, { headers: { 'Content-Type': f.mime, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': 'inline' } });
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
  if (action === 'admin/drivers') return ok(await listDrivers(DB));
  if (action === 'admin/driver') { const d = await getDriver(DB, safeInt(new URL(request.url).searchParams.get('id') ?? 0)); return d ? ok(d) : fail('Repartidor no encontrado.', 404); }
  if (action === 'admin/driver/save' && method === 'POST') return ok(await saveDriver(DB, await jsonBody(request)));
  if (action === 'admin/driver/delete' && method === 'POST') { await deleteDriver(DB, safeInt((await jsonBody(request)).id ?? 0)); return ok({ deleted: true }); }
  if (action === 'admin/order/assign' && method === 'POST') { const b = await jsonBody(request); return ok(await assignDriver(DB, safeInt(b.order_id ?? 0), safeInt(b.driver_id ?? 0), user, String(b.note ?? ''))); }
  if (action === 'admin/order' && method === 'GET') return ok(await getOrderById(DB, safeInt(new URL(request.url).searchParams.get('id') ?? 0)));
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
    if (action.startsWith('driver/')) return await handleDriver(action, request, env);
    if (action === 'health') return ok({ version: VERSION, time: localNow().iso, platform: 'cloudflare-workers+d1' });
    if (action === 'bootstrap') {
      if (request.method !== 'GET') return fail('Método no permitido.', 405);
      return ok(await bootstrap(env.DB));
    }
  } catch (e) {
    if (e instanceof ApiError) return fail(e.message, e.status);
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
  const ext = (path.split('.').pop() || '').toLowerCase();
  if (!MIME[ext]) return new Response('No encontrado', { status: 404 });
  const upstream = await fetch(`${STATIC_BASE}${path}`, { cf: { cacheTtl: 900, cacheEverything: true } });
  if (!upstream.ok) return new Response('No encontrado', { status: 404 });
  const headers = new Headers({ 'Content-Type': MIME[ext], 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' });
  headers.set('Cache-Control', path === '/sw.js' ? 'no-cache' : ext === 'html' ? 'public, max-age=300' : 'public, max-age=86400');
  if (ext === 'html') for (const [k, v] of Object.entries(HTML_HEADERS)) headers.set(k, v);
  if (path.startsWith('/admin/') || path.startsWith('/transporte/')) { headers.set('X-Robots-Tag', 'noindex, nofollow'); headers.set('Cache-Control', 'no-store'); }
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: 200, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/uploads/')) return serveUpload(request, env, url);
    if (url.pathname === '/api/index.php' || url.pathname === '/api' || url.pathname === '/api/') return handleApi(request, env);
    if (request.method !== 'GET' && request.method !== 'HEAD') return fail('Método no permitido.', 405);
    return serveStatic(request, url);
  },
};
