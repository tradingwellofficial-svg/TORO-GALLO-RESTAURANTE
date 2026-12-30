// TORO GALLO · Worker de Cloudflare (Fase 1)
// Sirve el sitio público de clientes y la API de lectura (bootstrap, health) sobre D1.
// Las demás rutas de la API PHP (pedidos, admin, repartidores) se migran en las siguientes fases.

const VERSION = '1.3.0-manual-delivery-seasonal';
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
  'payment_zelle_holder', 'payment_transfer_enabled', 'payment_transfer_bank', 'payment_transfer_account',
  'payment_transfer_type', 'payment_transfer_holder', 'payment_transfer_document',
  'payment_cash_enabled', 'payment_pos_enabled', 'payment_c2p_enabled',
  'payment_instructions', 'delivery_fee_note', 'announcement', 'meta_description', 'exchange_rate_note',
];
const FLAGS = ['delivery_enabled', 'pickup_enabled', 'dinein_enabled', 'loyalty_enabled', 'payment_pago_movil_enabled',
  'payment_zelle_enabled', 'payment_transfer_enabled', 'payment_cash_enabled', 'payment_pos_enabled', 'payment_c2p_enabled'];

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
  const transferOk = String(all.payment_transfer_bank ?? '').trim() !== '' && String(all.payment_transfer_account ?? '').trim() !== '' && String(all.payment_transfer_holder ?? '').trim() !== '';
  settings.payment_config_warning = (truthy(all.payment_pago_movil_enabled) && !pmOk) || (truthy(all.payment_zelle_enabled) && (zelle === '' || zelle.includes('Configurar'))) || (truthy(all.payment_transfer_enabled) && !transferOk);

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
  'orders.manage': ['Atender y cambiar estados', 'Pedidos'], 'orders.delivery_quote': ['Cotizar y aprobar tarifas Delivery', 'Pedidos'], 'orders.payments': ['Verificar pagos', 'Pedidos'],
  'drivers.view': ['Ver repartidores y entregas', 'Delivery'], 'drivers.manage': ['Gestionar repartidores y asignaciones', 'Delivery'],
  'menu.view': ['Ver menú y productos', 'Menú'], 'menu.manage': ['Crear y editar menú', 'Menú'],
  'inventory.view': ['Ver inventario', 'Inventario'], 'inventory.manage': ['Registrar entradas y salidas', 'Inventario'],
  'customers.view': ['Ver clientes y fidelidad', 'Clientes'], 'settings.view': ['Ver ajustes', 'Ajustes'],
  'settings.manage': ['Editar ajustes y pagos', 'Ajustes'], 'users.view': ['Ver usuarios', 'Usuarios'],
  'users.manage': ['Crear, editar y eliminar usuarios', 'Usuarios'],
};
const ALL_PERMS = Object.keys(PERMISSIONS);
const PERMISSION_FOR_ACTION = {
  'admin/dashboard': 'dashboard.view', 'admin/orders': 'orders.view', 'admin/order': 'orders.view', 'admin/order/status': 'orders.manage', 'admin/order/quote': 'orders.delivery_quote',
  'admin/order/payment': 'orders.payments', 'admin/order/whatsapp': 'orders.view', 'admin/menu': 'menu.view', 'admin/product/save': 'menu.manage',
  'admin/product/delete': 'menu.manage', 'admin/category/save': 'menu.manage', 'admin/category/delete': 'menu.manage', 'admin/inventory': 'inventory.view',
  'admin/inventory/save': 'inventory.manage', 'admin/inventory/movement': 'inventory.manage', 'admin/customers': 'customers.view',
  'admin/settings': 'settings.view', 'admin/settings/save': 'settings.manage', 'admin/rate/refresh': 'settings.manage', 'admin/drivers': 'drivers.view', 'admin/driver': 'drivers.view',
  'admin/driver/save': 'drivers.manage', 'admin/driver/delete': 'drivers.manage', 'admin/order/assign': 'orders.manage',
  'admin/users': 'users.view', 'admin/user/save': 'users.manage', 'admin/user/delete': 'users.manage',
};
const defaultPermissions = role => role === 'owner' ? [...ALL_PERMS]
  : role === 'manager' ? ALL_PERMS.filter(k => !['users.view', 'users.manage'].includes(k))
    : ['dashboard.view', 'orders.view', 'orders.manage', 'orders.delivery_quote', 'orders.payments', 'drivers.view', 'menu.view', 'inventory.view', 'customers.view'];
function permissionsFor(user) {
  const role = String(user.role || 'cashier');
  if (role === 'owner') return [...ALL_PERMS];
  let decoded = null;
  if (typeof user.permissions === 'string' && user.permissions !== '') { try { decoded = JSON.parse(user.permissions); } catch (_) { decoded = null; } }
  else if (Array.isArray(user.permissions)) decoded = user.permissions;
  if (!Array.isArray(decoded)) return defaultPermissions(role);
  const valid = ALL_PERMS.filter(k => decoded.includes(k));
  if (['manager', 'cashier'].includes(role)) {
    if (!valid.includes('orders.view')) valid.push('orders.view');
    if (!valid.includes('orders.delivery_quote')) valid.push('orders.delivery_quote');
  }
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
  'exchange_rate', 'exchange_rate_auto', 'exchange_rate_note', 'business_hours',
  'delivery_enabled', 'pickup_enabled', 'dinein_enabled', 'delivery_note', 'pickup_note',
  'dinein_note', 'delivery_min_order', 'pickup_eta_min', 'pickup_eta_max', 'loyalty_enabled',
  'loyalty_rate', 'payment_pago_movil_enabled', 'payment_pago_movil_bank',
  'payment_pago_movil_phone', 'payment_pago_movil_cedula', 'payment_pago_movil_holder',
  'payment_zelle_enabled', 'payment_zelle_email', 'payment_zelle_holder',
  'payment_transfer_enabled', 'payment_transfer_bank', 'payment_transfer_account', 'payment_transfer_type', 'payment_transfer_holder', 'payment_transfer_document',
  'payment_cash_enabled', 'payment_pos_enabled', 'payment_c2p_enabled',
  'payment_instructions', 'delivery_fee_note', 'whatsapp_order_footer', 'announcement',
  'meta_description', 'public_email',
];
const SOCIAL_KEYS = ['instagram_url', 'facebook_url', 'threads_url', 'telegram_url', 'x_url', 'youtube_url', 'twitch_url', 'discord_url', 'linkedin_url', 'tiktok_url'];
function settingsStatements(DB, values, autoRate = false) {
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
    if (key === 'exchange_rate') { if (autoRate) continue; const n = Number(value); if (!(n > 0)) continue; value = n.toFixed(4); }
    up(key, value);
  }
  if ('exchange_rate' in values && !autoRate) { up('exchange_rate_updated_at', nowSql()); up('exchange_rate_source', ''); }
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
  settings.exchange_rate_auto = settings.exchange_rate_auto === '0' ? '0' : '1';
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
  const curSettings = await settingsMap(DB);
  const autoRate = 'exchange_rate_auto' in settings ? truthy(settings.exchange_rate_auto) : curSettings.exchange_rate_auto !== '0';
  const stmts = settingsStatements(DB, settings, autoRate);
  const turnedOnAuto = autoRate && curSettings.exchange_rate_auto === '0';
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
  if (turnedOnAuto) await refreshExchangeRate(DB, true);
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
    delivery_fee_amount: Number(order.delivery_fee_amount ?? 0), delivery_fee: Number(order.delivery_fee ?? 0), delivery_quote_status: order.delivery_quote_status || (order.order_type === 'delivery' ? 'pending' : 'not_required'),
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
    DB.prepare(`SELECT o.id, o.code, o.status, o.delivery_status, o.customer_name, o.customer_phone, o.delivery_address, o.total_usd, o.driver_id, o.created_at, d.name AS driver_name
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
// Pedidos de clientes (equivale a OrderService::create, public.php, WhatsApp.php y Geo.php)
// =====================================================================
const money = v => Math.round((Number(v) + 1e-7) * 100) / 100;
const nf = (n, dec = 2, dp = '.', ts = ',') => { const [i, d] = Math.abs(Number(n) || 0).toFixed(dec).split('.'); return (Number(n) < 0 ? '-' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, ts) + (dec ? dp + d : ''); };
const daysAgoSql = n => new Date(Date.now() - 4 * 3600 * 1000 - n * 86400 * 1000).toISOString().slice(0, 19).replace('T', ' ');
const METHOD_LABEL = { pago_movil: 'Pago Móvil', transferencia: 'Transferencia bancaria', zelle: 'Zelle', efectivo_usd: 'Efectivo USD', punto_venta: 'Punto de venta', c2p: 'C2P' };
const METHOD_SETTING = { pago_movil: 'payment_pago_movil_enabled', transferencia: 'payment_transfer_enabled', zelle: 'payment_zelle_enabled', efectivo_usd: 'payment_cash_enabled', punto_venta: 'payment_pos_enabled', c2p: 'payment_c2p_enabled' };
const DIGITAL = ['pago_movil', 'transferencia', 'zelle', 'c2p'];
const TRANSITIONS = { pending_confirmation: ['confirmed', 'cancelled'], confirmed: ['preparing', 'cancelled'], preparing: ['ready', 'cancelled'], ready: ['on_the_way', 'delivered', 'cancelled'], on_the_way: ['delivered'], delivered: [], cancelled: [] };
async function settingsMap(DB) { const { results } = await DB.prepare('SELECT setting_key, setting_value FROM settings').all(); return Object.fromEntries(results.map(r => [r.setting_key, r.setting_value])); }
const rateOf = s => (Number(s.exchange_rate) > 0 ? Number(s.exchange_rate) : 40);
const slugify = text => { let t = String(text).trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); t = t.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); return t || 'item'; };

// ---- mensaje de WhatsApp ----
function whatsappComanda(order, s) {
  const L = [];
  L.push('*TORO GALLO · NUEVO PEDIDO*', `Pedido: *${order.code || ''}*`, `Tipo: ${ORDER_TYPES[order.order_type] || order.order_type}`, `Cliente: ${order.customer_name || ''}`, `Teléfono: ${order.customer_phone || ''}`);
  if (order.status === 'pending_confirmation') L.push('Estado: *Pendiente de aprobación* (confirmar disponibilidad)');
  if (order.customer_cedula) L.push(`Cédula: ${order.customer_cedula}`);
  L.push('');
  if (order.order_type === 'delivery') {
    L.push('*Delivery*', `Dirección: ${order.delivery_address || ''}`);
    if (order.delivery_reference) L.push(`Referencia: ${order.delivery_reference}`);
  } else if (order.order_type === 'pickup') {
    L.push(`*Retiro Express* · ${order.requested_time || 'Lo antes posible'}`, 'Vía de servicio, frente al elevado de Yaritagua.');
  } else {
    L.push('*En el local*', `Mesa: ${order.dinein_table || ''}`);
    if (order.dinein_guests) L.push(`Personas: ${order.dinein_guests}`);
  }
  const quoteUnpriced = order.order_type === 'delivery' && (order.delivery_quote_status || 'pending') === 'pending';
  const quotePending = quoteUnpriced && order.status === 'pending_confirmation';
  L.push('', '*PEDIDO*');
  for (const item of order.items || []) {
    let title = `${+item.quantity}x ${item.product_name}`;
    if (item.variant_name) title += ` (${item.variant_name})`;
    L.push(quoteUnpriced ? title : `${title} · $${nf(item.line_total)}`);
    const grouped = {};
    for (const o of item.options || []) (grouped[o.group_name] ||= []).push(o.option_name);
    for (const [g, names] of Object.entries(grouped)) L.push(`   · ${g}: ${names.join(', ')}`);
    if (item.notes) L.push(`   · Nota: ${item.notes}`);
  }
  if (quoteUnpriced) {
    if (quotePending) L.push('', '*TARIFA DELIVERY PENDIENTE*', 'El equipo establecerá manualmente la tarifa de delivery y aprobará el pedido. El total y las instrucciones de pago estarán disponibles después de esa aprobación.');
    else L.push('', '*PEDIDO CANCELADO*', 'El pedido fue cancelado antes de fijar la tarifa Delivery. No se generó un total final ni se habilitó el pago.');
  } else {
    L.push('', `Subtotal: $${nf(order.subtotal)}`);
    if (Number(order.delivery_fee) > 0) { const feeCurrency = order.delivery_fee_currency || 'USD'; L.push('Delivery: ' + (feeCurrency === 'VES' ? 'Bs ' : '$') + nf(order.delivery_fee_amount || order.delivery_fee)); }
    if (Number(order.discount) > 0) L.push(`Descuento: -$${nf(order.discount)}`);
    L.push(`*TOTAL USD: $${nf(order.total_usd)}*`, `*TOTAL Bs: ${nf(order.total_bs, 2, ',', '.')}*`, `Tasa: ${nf(order.exchange_rate, 2, ',', '.')} Bs/USD`);
  }
  L.push('', '*PAGO*');
  for (const p of order.payments || []) {
    let label = `${METHOD_LABEL[p.method] || p.method} · $${nf(p.amount_usd)}`;
    if (p.bank) label += ` · ${p.bank}`;
    if (p.reference) label += ` · Ref. ${p.reference}`;
    if (p.proof_path) label += ' · Comprobante cargado';
    L.push(label);
  }
  if (!(order.payments || []).length) L.push('El pago se habilita cuando el local apruebe el pedido.');
  else L.push(`Estado del pago: ${PAYMENT_STATUS[order.payment_status || 'pending'] || order.payment_status}`);
  if (order.notes) L.push('', `Nota del pedido: ${order.notes}`);
  L.push('', String(s.whatsapp_order_footer || '¡Gracias por elegir TORO GALLO desde 1979!'));
  return L.join('\n');
}
const whatsappUrl = (order, s) => `https://wa.me/${String(s.whatsapp_number || '584125887722').replace(/\D+/g, '')}?text=${encodeURIComponent(whatsappComanda(order, s))}`;

// ---- geolocalización ----
const haversineKm = (lat1, lng1, lat2, lng2) => {
  const rad = d => d * Math.PI / 180; const dLat = rad(lat2 - lat1); const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
};
async function resolveDeliveryPoint(DB, lat, lng) {
  const { results } = await DB.prepare("SELECT setting_key, setting_value FROM settings WHERE setting_key IN ('map_lat', 'map_lng')").all();
  const origin = Object.fromEntries(results.map(r => [r.setting_key, Number(r.setting_value)]));
  const originLat = origin.map_lat; const originLng = origin.map_lng;
  if (!Number.isFinite(originLat) || !Number.isFinite(originLng)) {
    throw new ApiError('No está configurada la ubicación del restaurante para calcular el delivery.', 503);
  }
  const distanceKm = haversineKm(originLat, originLng, Number(lat), Number(lng));
  const deliveryFee = Math.round((distanceKm / 1.75) * 100) / 100;
  return { distance_km: Math.round(distanceKm * 100) / 100, delivery_fee: deliveryFee };
}

async function geoCacheGet(DB, key) {
  const r = await DB.prepare('SELECT value, expires FROM geo_cache WHERE key = ?').bind(key).first();
  if (!r || +r.expires < Math.floor(Date.now() / 1000)) return null;
  try { return JSON.parse(r.value); } catch (_) { return null; }
}
const geoCacheSet = (DB, key, value) => DB.prepare('INSERT INTO geo_cache (key, value, expires) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires = excluded.expires')
  .bind(key, JSON.stringify(value), Math.floor(Date.now() / 1000) + 2592000).run();
async function nominatim(path) {
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org${path}`, { headers: { 'User-Agent': 'TORO-GALLO-Delivery/1.1 (admin@torogallo.com)', Accept: 'application/json', 'Accept-Language': 'es' } });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) { return null; }
}
function formatAddress(data) {
  const a = data.address && typeof data.address === 'object' ? data.address : {};
  const t = v => String(v ?? '').trim();
  const road = t(a.road || a.pedestrian || a.footway || a.path); const house = t(a.house_number);
  const neighbourhood = t(a.neighbourhood || a.quarter); const suburb = t(a.suburb);
  const city = t(a.city || a.town || a.village || a.municipality); const county = t(a.county); const state = t(a.state);
  const line = road !== '' ? road + (house !== '' ? ` #${house}` : '') : '';
  const parts = [];
  for (const p of [line, neighbourhood, suburb, city, county, state]) if (p !== '' && !parts.includes(p)) parts.push(p);
  const address = parts.length ? parts.join(', ') : t(data.display_name);
  const shortParts = [...new Set([line || road, neighbourhood || suburb, city].filter(v => v !== ''))];
  return { address: mbSub(address, 480), label: mbSub(shortParts.length ? shortParts.join(', ') : address, 160), road: mbSub(line || road, 160) };
}
async function geoReverse(DB, lat, lng) {
  lat = Math.round(lat * 1e6) / 1e6; lng = Math.round(lng * 1e6) / 1e6;
  const key = `reverse-${lat}-${lng}`;
  const cached = await geoCacheGet(DB, key); if (cached) return { ...cached, cached: true };
  const data = await nominatim(`/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=es&zoom=18`);
  let result = { address: '', label: '', road: '', cached: false };
  if (data && data.address && typeof data.address === 'object') result = { ...result, ...formatAddress(data) };
  else if (data && data.display_name) { result.address = mbSub(String(data.display_name), 480); result.label = result.address; }
  if (result.address !== '') await geoCacheSet(DB, key, result);
  return result;
}
async function geoSearch(DB, query) {
  query = mbSub(String(query || '').trim(), 180);
  if (Array.from(query).length < 4) return [];
  const key = `search-${query.toLowerCase()}`;
  const cached = await geoCacheGet(DB, key); if (cached && cached.results) return cached.results;
  const data = await nominatim(`/search?format=jsonv2&q=${encodeURIComponent(query)}&addressdetails=1&limit=6&countrycodes=ve&accept-language=es&viewbox=-69.45,10.35,-68.75,9.85&bounded=0`);
  const results = [];
  if (Array.isArray(data)) for (const item of data) {
    if (!item || item.lat === undefined || item.lon === undefined) continue;
    const f = item.address && typeof item.address === 'object' ? formatAddress(item) : null;
    const label = String((f && f.address) || item.display_name || '').trim(); if (label === '') continue;
    results.push({ label: mbSub(label, 240), short: mbSub((f && f.label) || label, 120), lat: Number(item.lat), lng: Number(item.lon), type: String(item.type || '') });
  }
  await geoCacheSet(DB, key, { results });
  return results;
}

// ---- validación de productos / pagos / comprobantes ----
async function prepareItems(DB, input) {
  if (input.length > 40) throw new ApiError('El pedido supera el máximo de 40 líneas. Divide el pedido o contáctanos.');
  const ids = [...new Set(input.map(r => safeInt(r && r.product_id, 0)))].filter(n => n > 0);
  if (!ids.length) throw new ApiError('No pudimos validar los productos del pedido.');
  const ph = ids.map(() => '?').join(',');
  const [pR, vR, gR, oR] = await DB.batch([
    DB.prepare(`SELECT p.*, c.active AS category_active FROM products p INNER JOIN categories c ON c.id = p.category_id WHERE p.id IN (${ph})`).bind(...ids),
    DB.prepare(`SELECT * FROM product_variants WHERE product_id IN (${ph}) ORDER BY sort_order, id`).bind(...ids),
    DB.prepare(`SELECT * FROM option_groups WHERE product_id IN (${ph}) ORDER BY sort_order, id`).bind(...ids),
    DB.prepare(`SELECT * FROM options WHERE active = 1 AND group_id IN (SELECT id FROM option_groups WHERE product_id IN (${ph})) ORDER BY sort_order, id`).bind(...ids),
  ]);
  const prepared = [];
  for (const raw of input) {
    const productId = safeInt(raw && raw.product_id, 0);
    const quantity = safeInt(raw.qty ?? raw.quantity ?? 1, 1, 30);
    const product = pR.results.find(p => +p.id === productId);
    if (!product || !+product.available || !+product.category_active) throw new ApiError('Uno de los productos ya no está disponible. Actualiza tu carrito.');
    const variantId = safeInt(raw.variant_id ?? 0, 0);
    let variantName = null; let basePrice = Number(product.base_price);
    const variants = vR.results.filter(v => +v.product_id === productId);
    if (variants.length) {
      if (!variantId) throw new ApiError(`Selecciona una presentación para ${product.name}.`);
      const sel = variants.find(v => +v.id === variantId);
      if (!sel) throw new ApiError(`La presentación de ${product.name} no es válida.`);
      variantName = sel.name; basePrice = Number(sel.price);
    } else if (variantId) throw new ApiError(`Presentación inválida para ${product.name}.`);

    const groups = gR.results.filter(g => +g.product_id === productId);
    const optionIds = [...new Set((Array.isArray(raw.option_ids) ? raw.option_ids : []).map(n => parseInt(n, 10)).filter(n => Number.isFinite(n)))];
    const snapshots = []; const breakdownGroups = []; let optionsTotal = 0;
    for (const group of groups) {
      const valid = new Map(oR.results.filter(o => +o.group_id === +group.id).map(o => [+o.id, o]));
      const selected = optionIds.filter(id => valid.has(id)).map(id => valid.get(id));
      const count = selected.length; const min = +group.min_select; let max = +group.max_select;
      if (group.group_type === 'single') max = 1;
      if (+group.is_required && count < Math.max(1, min)) throw new ApiError(`Completa la opción "${group.name}" de ${product.name}.`);
      if (count < min) throw new ApiError(`Selecciona al menos ${min} en "${group.name}".`);
      if (count > max) throw new ApiError(`Selecciona máximo ${max} en "${group.name}".`);
      if (count === 0) continue;
      let groupTotal = 0;
      if ((group.pricing_rule || 'standard') === 'three_for_2_50' && count === 3) {
        groupTotal = 2.5;
        snapshots.push({ group_name: group.name, option_name: '3 sabores adicionales (promo)', price_delta: 2.5 });
        breakdownGroups.push({ name: group.name, total: 2.5, selections: selected.map(o => o.name) });
      } else {
        for (const o of selected) { const delta = Number(o.price_delta); groupTotal += delta; snapshots.push({ group_name: group.name, option_name: o.name, price_delta: money(delta) }); }
        breakdownGroups.push({ name: group.name, total: money(groupTotal), selections: selected.map(o => o.name) });
      }
      optionsTotal += groupTotal;
    }
    const unitPrice = money(basePrice + optionsTotal);
    prepared.push({ product_id: productId, variant_id: variantId || null, product_name: product.name, variant_name: variantName, quantity, unit_price: unitPrice, line_total: money(unitPrice * quantity),
      notes: mbSub(String(raw.notes ?? '').trim(), 400), options: snapshots, breakdown: { base: money(basePrice), variant: variantName, options_total: money(optionsTotal), groups: breakdownGroups } });
  }
  return prepared;
}
async function assertStock(DB, items) {
  const need = new Map();
  for (const item of items) {
    const { results } = await DB.prepare('SELECT inventory_item_id, quantity, variant_id FROM product_ingredients WHERE product_id = ? AND (variant_id = ? OR variant_id IS NULL)').bind(item.product_id, item.variant_id).all();
    const vr = results.filter(r => r.variant_id !== null); const sel = vr.length ? vr : results.filter(r => r.variant_id === null);
    for (const r of sel) { const n = Number(r.quantity) * item.quantity; if (n > 0) need.set(+r.inventory_item_id, (need.get(+r.inventory_item_id) || 0) + n); }
  }
  for (const [id, n] of need) {
    const row = await DB.prepare('SELECT name, stock FROM inventory_items WHERE id = ?').bind(id).first();
    if (row && Number(row.stock) + 0.000001 < n) throw new ApiError(`No hay stock suficiente de “${row.name}” para completar el pedido. Ajusta las cantidades o contáctanos.`);
  }
}
async function preparePayments(DB, raw, total, rate, s) {
  if (!Array.isArray(raw) || !raw.length) throw new ApiError('Selecciona un método de pago.');
  if (raw.length > 3) throw new ApiError('Máximo 3 métodos de pago por pedido.');
  const accounts = (await DB.prepare("SELECT id, label, bank FROM payment_accounts WHERE method = 'pago_movil' AND active = 1 ORDER BY sort_order, id").all()).results;
  if (truthy(s.payment_transfer_enabled) && (!String(s.payment_transfer_bank || '').trim() || !String(s.payment_transfer_account || '').trim() || !String(s.payment_transfer_holder || '').trim())) throw new ApiError('La transferencia bancaria aún no está configurada por el restaurante.');
  const out = []; let sum = 0;
  for (const p of raw) {
    if (!p || typeof p !== 'object') continue;
    const method = String(p.method ?? '');
    if (!METHOD_SETTING[method]) throw new ApiError('Método de pago no válido.');
    if (!truthy(s[METHOD_SETTING[method]])) throw new ApiError(`El método ${METHOD_LABEL[method]} no está disponible.`);
    let amount = safeFloat(p.amount_usd); if (raw.length === 1) amount = total;
    if (amount <= 0) throw new ApiError('Indica el monto de cada método de pago.');
    const reference = String(p.reference ?? '').trim();
    if (DIGITAL.includes(method) && reference === '') throw new ApiError(`Indica la referencia de ${METHOD_LABEL[method]}.`);
    let accountId = 0; let accountLabel = null;
    if (method === 'pago_movil') {
      const want = safeInt(p.account_id ?? 0, 0);
      const acc = accounts.find(a => +a.id === want) || accounts[0];
      if (acc) { accountId = +acc.id; accountLabel = String(acc.label || '').trim() || String(acc.bank || '').trim(); }
    }
    out.push({ method, account_id: accountId > 0 ? accountId : null, account_label: accountLabel, amount_usd: money(amount), reference: mbSub(reference, 120), bank: mbSub(String(p.bank ?? '').trim(), 120),
      phone: mbSub(String(p.phone ?? '').trim(), 40), cedula: mbSub(String(p.cedula ?? '').trim(), 30), proof_data: p.proof_data || null, status: DIGITAL.includes(method) ? 'under_review' : 'pending' });
    sum += amount;
  }
  if (!out.length) throw new ApiError('Selecciona un método de pago válido.');
  if (out.length > 1 && Math.abs(sum - total) > 0.02) throw new ApiError('La suma de los pagos no coincide con el total. Ajusta los montos.');
  if (out.length === 1) out[0].amount_usd = money(total);
  return { items: out, order_payment_status: out.some(p => DIGITAL.includes(p.method)) ? 'under_review' : 'pending' };
}
function decodeProof(data) {
  if (typeof data !== 'string' || data === '') throw new ApiError('El comprobante no pudo leerse.');
  const m = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,/.exec(data.slice(0, 40));
  if (!m) throw new ApiError('El comprobante debe ser JPG, PNG, WEBP o PDF.');
  const b64 = data.slice(m[0].length).replace(/[\r\n]/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64.slice(0, 64))) throw new ApiError('El comprobante está dañado.');
  if (Math.floor(b64.length * 3 / 4) > MAX_PHOTO_BYTES) throw new ApiError('El comprobante es demasiado pesado (máximo 1.4 MB). Toma una captura de pantalla o reduce la imagen.');
  let head; try { head = atob(b64.slice(0, 16)); } catch (_) { throw new ApiError('El comprobante está dañado.'); }
  const isJpg = head.startsWith('\xff\xd8\xff'); const isPng = head.startsWith('\x89PNG'); const isWebp = head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP'; const isPdf = head.startsWith('%PDF');
  if (!(isJpg || isPng || isWebp || isPdf)) throw new ApiError('El archivo no es una imagen o PDF válido.');
  return { mime: isJpg ? 'image/jpeg' : isPng ? 'image/png' : isWebp ? 'image/webp' : 'application/pdf', ext: isJpg ? 'jpg' : isPng ? 'png' : isWebp ? 'webp' : 'pdf', b64 };
}
async function generateOrderCode(DB) {
  const ymd = nowSql().slice(2, 10).replace(/-/g, '');
  for (let i = 0; i < 20; i++) {
    const code = `TG-${ymd}-${1000 + Math.floor(Math.random() * 9000)}`;
    if (!(await DB.prepare('SELECT 1 AS x FROM orders WHERE code = ?').bind(code).first())) return code;
  }
  return `TG-${ymd}-${b64u(crypto.getRandomValues(new Uint8Array(3))).slice(0, 6).toUpperCase()}`;
}

// ---- crear pedido ----
async function createOrder(DB, request, payload) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local'; const rlKey = `order:${ip}`; const nowS = Math.floor(Date.now() / 1000);
  const rl = await DB.prepare('SELECT count, until FROM login_attempts WHERE key = ?').bind(rlKey).first();
  if (rl && rl.until > nowS && rl.count >= 40) throw new ApiError('Hicimos muchos intentos de pedido. Escríbenos por WhatsApp para ayudarte.', 429);
  const s = await settingsMap(DB); const rate = rateOf(s);
  const orderType = String(payload.order_type ?? 'delivery');
  if (!['delivery', 'pickup', 'dinein'].includes(orderType)) throw new ApiError('Selecciona una modalidad de entrega válida.');
  if (orderType === 'delivery' && !truthy(s.delivery_enabled)) throw new ApiError('Delivery no está disponible en este momento.');
  if (orderType === 'pickup' && !truthy(s.pickup_enabled)) throw new ApiError('Retiro Express no está disponible en este momento.');
  if (orderType === 'dinein' && !truthy(s.dinein_enabled)) throw new ApiError('Consumo en local no está disponible en este momento.');

  const c = payload.customer && typeof payload.customer === 'object' ? payload.customer : {};
  const name = String(c.name ?? '').trim(); const phone = String(c.phone ?? '').trim(); const phoneN = phoneNormalized(phone);
  if (name === '' || Array.from(name).length < 2) throw new ApiError('Indica tu nombre completo.');
  if (phoneN.length < 10) throw new ApiError('Indica un teléfono válido (ej. 0412-0000000).');
  const email = String(c.email ?? '').trim();
  if (email !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ApiError('El correo no tiene un formato válido.');
  const cedula = String(c.cedula ?? '').trim();

  const itemsInput = Array.isArray(payload.items) ? payload.items : [];
  if (!itemsInput.length) throw new ApiError('Tu pedido está vacío.');
  const items = await prepareItems(DB, itemsInput);
  await assertStock(DB, items);
  const subtotal = money(items.reduce((a, i) => a + i.line_total, 0));

  let deliveryFee = 0; let zoneId = null; let zoneName = null; let address = null; let reference = null; let dLat = null; let dLng = null;
  const deliveryQuoteStatus = orderType === 'delivery' ? 'pending' : 'not_required';
  let table = null; let guests = null; let requestedTime = String(payload.requested_time ?? '').trim();
  if (orderType === 'delivery') {
    address = String(payload.delivery_address ?? '').trim(); reference = String(payload.delivery_reference ?? '').trim();
    if (Array.from(address).length < 8) throw new ApiError('Escribe una dirección de entrega más completa.');
    const la = payload.delivery_lat ?? null; const lo = payload.delivery_lng ?? null;
    if (!validCoords(la, lo)) throw new ApiError('Selecciona tu ubicación exacta en el mapa para calcular el delivery.');
    dLat = Math.round(Number(la) * 1e7) / 1e7; dLng = Math.round(Number(lo) * 1e7) / 1e7;
    const minOrder = Number(s.delivery_min_order || 0);
    if (minOrder > 0 && subtotal < minOrder) throw new ApiError(`El mínimo de delivery es ${nf(minOrder)}.`);
  } else if (orderType === 'pickup') {
    requestedTime = mbSub(requestedTime || 'Lo antes posible (15-25 min)', 80);
  } else {
    table = String(payload.dinein_table ?? '').trim();
    if (table === '') throw new ApiError('Indica el número o nombre de tu mesa.');
    guests = safeInt(payload.dinein_guests ?? 0, 0, 80);
  }
  const total = money(subtotal + deliveryFee);
  // El pago se habilita solo cuando el local aprueba el pedido (acción order-pay).
  const pay = { items: [], order_payment_status: 'pending' };
  const code = await generateOrderCode(DB);
  const proofs = pay.items.map(p => (p.proof_data ? decodeProof(p.proof_data) : null));
  const notes = mbSub(String(payload.notes ?? '').trim(), 800);
  const ts = nowSql(); const byCode = '(SELECT id FROM orders WHERE code = ?)';

  const stmts = [
    DB.prepare(`INSERT INTO customers (name, phone, phone_normalized, email, cedula, orders_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)
      ON CONFLICT(phone_normalized) DO UPDATE SET name = excluded.name, email = COALESCE(excluded.email, customers.email), cedula = COALESCE(excluded.cedula, customers.cedula), orders_count = customers.orders_count + 1, updated_at = excluded.updated_at`)
      .bind(name, phone, phoneN, email || null, cedula || null, ts, ts),
    DB.prepare(`INSERT INTO orders (code, customer_id, customer_name, customer_phone, customer_phone_normalized, customer_email, customer_cedula, order_type, status, payment_status, subtotal,
      delivery_fee, discount, total_usd, exchange_rate, total_bs, delivery_zone_id, delivery_zone_name, delivery_address, delivery_reference, delivery_lat, delivery_lng,
      delivery_status, dinein_table, dinein_guests, requested_time, notes, delivery_quote_status, delivery_fee_amount, delivery_fee_currency, created_at, updated_at)
      VALUES (?, (SELECT id FROM customers WHERE phone_normalized = ?), ?, ?, ?, ?, ?, ?, 'pending_confirmation', ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unassigned', ?, ?, ?, ?, ?, ?, 0, 'USD', ?, ?)`)
      .bind(code, phoneN, name, phone, phoneN, email || null, cedula || null, orderType, pay.order_payment_status, subtotal, deliveryFee, total, rate, money(total * rate),
        zoneId, zoneName, address, reference, dLat, dLng, table, guests, requestedTime || null, notes || null, deliveryQuoteStatus, ts, ts),
  ];
  for (const item of items) {
    stmts.push(DB.prepare(`INSERT INTO order_items (order_id, product_id, variant_id, product_name, variant_name, quantity, unit_price, line_total, notes, price_breakdown) VALUES (${byCode}, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(code, item.product_id, item.variant_id, item.product_name, item.variant_name, item.quantity, item.unit_price, item.line_total, item.notes || null, JSON.stringify(item.breakdown)));
  }
  items.forEach((item, idx) => {
    for (const o of item.options) {
      stmts.push(DB.prepare(`INSERT INTO order_item_options (order_item_id, group_name, option_name, price_delta) VALUES ((SELECT id FROM order_items WHERE order_id = ${byCode} ORDER BY id LIMIT 1 OFFSET ?), ?, ?, ?)`)
        .bind(code, idx, o.group_name, o.option_name, o.price_delta));
    }
  });
  pay.items.forEach((p, idx) => {
    let proofPath = null;
    if (proofs[idx]) {
      proofPath = `proofs/${code}-${idx + 1}-${b64u(crypto.getRandomValues(new Uint8Array(4)))}.${proofs[idx].ext}`;
      stmts.push(DB.prepare('INSERT INTO files (path, mime, data, created_at) VALUES (?, ?, ?, ?)').bind(proofPath, proofs[idx].mime, proofs[idx].b64, ts));
    }
    stmts.push(DB.prepare(`INSERT INTO payments (order_id, method, account_id, account_label, amount_usd, amount_bs, reference, bank, phone, cedula, proof_path, status, created_at) VALUES (${byCode}, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(code, p.method, p.account_id, p.account_label, p.amount_usd, money(p.amount_usd * rate), p.reference || null, p.bank || null, p.phone || null, p.cedula || null, proofPath, p.status, ts));
  });
  const initialNote = orderType === 'delivery' ? 'Solicitud de Delivery recibida. Tarifa pendiente de cotización manual del equipo.' : 'Pedido recibido desde la web.';
  stmts.push(DB.prepare(`INSERT INTO order_status_history (order_id, status, note, created_by, created_at) VALUES (${byCode}, 'pending_confirmation', ?, 'Cliente', ?)`).bind(code, initialNote, ts));
  await DB.batch(stmts);

  const count = rl && rl.until > nowS ? rl.count + 1 : 1; const until = rl && rl.until > nowS ? rl.until : nowS + 600;
  await DB.prepare('INSERT INTO login_attempts (key, count, until) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET count = excluded.count, until = excluded.until').bind(rlKey, count, until).run();

  const row = await DB.prepare('SELECT id FROM orders WHERE code = ?').bind(code).first();
  const full = await getOrderById(DB, +row.id);
  const quotePending = orderType === 'delivery';
  return { order_id: +row.id, code, status: 'pending_confirmation', status_label: ORDER_STATUS.pending_confirmation, payment_status: pay.order_payment_status,
    payment_status_label: PAYMENT_STATUS[pay.order_payment_status], delivery_quote_status: quotePending ? 'pending' : 'not_required', subtotal: quotePending ? null : subtotal, delivery_fee: quotePending ? null : deliveryFee, total_usd: quotePending ? null : total, exchange_rate: rate, total_bs: quotePending ? null : money(total * rate),
    whatsapp_url: whatsappUrl(full, s), whatsapp_message: whatsappComanda(full, s) };
}

// ---- consultas públicas ----
async function publicOrder(DB, code, phone) {
  const n = phoneNormalized(phone);
  if (!code || n.length < 10) throw new ApiError('Indica el código del pedido y el teléfono con el que lo hiciste.');
  const order = await DB.prepare('SELECT * FROM orders WHERE code = ? AND customer_phone_normalized = ? LIMIT 1').bind(String(code).trim().toUpperCase(), n).first();
  if (!order) throw new ApiError('No encontramos un pedido con esos datos.', 404);
  const f = await hydrateOrder(DB, order);
  const quoteUnpriced = f.order_type === 'delivery' && f.delivery_quote_status === 'pending';
  const quotePending = quoteUnpriced && f.status === 'pending_confirmation';
  const approved = PAYABLE.includes(f.status) && !quotePending; const livePay = f.payments.filter(p => p.status !== 'rejected');
  return { code: f.code, approved, awaiting_approval: f.status === 'pending_confirmation', delivery_quote_status: f.delivery_quote_status, delivery_fee_amount: quoteUnpriced ? null : f.delivery_fee_amount, delivery_fee_currency: f.delivery_fee_currency,
    can_pay: approved && !livePay.length && f.status !== 'delivered', pay_rejected: approved && !livePay.length && f.payments.length > 0,
    status: f.status, status_label: f.status_label, payment_status: f.payment_status, payment_status_label: f.payment_status_label, order_type: f.order_type, type_label: f.type_label,
    customer_name: f.customer_name, subtotal: quoteUnpriced ? null : f.subtotal, delivery_fee: quoteUnpriced ? null : f.delivery_fee, total_usd: quoteUnpriced ? null : f.total_usd, total_bs: quoteUnpriced ? null : f.total_bs, exchange_rate: f.exchange_rate,
    delivery_address: f.delivery_address, delivery_status: f.delivery_status, delivery_status_label: f.delivery_status_label,
    driver_name: f.driver ? f.driver.name : null,
    delivery_events: f.delivery_events.map(e => ({ stage: e.stage, stage_label: e.stage_label, note: e.note, created_at: e.created_at, driver_name: e.driver_name })),
    requested_time: f.requested_time, dinein_table: f.dinein_table, created_at: f.created_at,
    items: f.items.map(i => ({ product_name: i.product_name, variant_name: i.variant_name, quantity: i.quantity, line_total: quoteUnpriced ? null : i.line_total, options: quoteUnpriced ? (i.options || []).map(o => ({ group_name: o.group_name, option_name: o.option_name })) : i.options, notes: i.notes })),
    payments: f.payments.map(p => ({ reference: p.reference || null, method: p.method, method_label: METHOD_LABEL[p.method] || p.method, amount_usd: p.amount_usd, status: p.status, status_label: PAYMENT_STATUS[['under_review', 'verified', 'rejected'].includes(p.status) ? p.status : 'pending'] })),
    history: f.history.map(h => ({ status: h.status, status_label: ORDER_STATUS[h.status] || h.status, note: h.note, created_at: h.created_at })) };
}
const PAYABLE = ['confirmed', 'preparing', 'ready', 'on_the_way', 'delivered'];
async function payOrder(DB, request, payload) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local'; const rlKey = `pay:${ip}`; const nowS = Math.floor(Date.now() / 1000);
  const rl = await DB.prepare('SELECT count, until FROM login_attempts WHERE key = ?').bind(rlKey).first();
  if (rl && rl.until > nowS && rl.count >= 30) throw new ApiError('Demasiados intentos de pago. Escríbenos por WhatsApp para ayudarte.', 429);
  const code = String(payload.code ?? '').trim().toUpperCase(); const phoneN = phoneNormalized(String(payload.phone ?? ''));
  if (!code || phoneN.length < 10) throw new ApiError('Indica el código del pedido y el teléfono con el que lo hiciste.');
  const order = await DB.prepare('SELECT * FROM orders WHERE code = ? AND customer_phone_normalized = ? LIMIT 1').bind(code, phoneN).first();
  if (!order) throw new ApiError('No encontramos un pedido con esos datos.', 404);
  if (order.status === 'cancelled') throw new ApiError('Este pedido fue cancelado.', 409);
  if (order.status === 'pending_confirmation' || (order.order_type === 'delivery' && order.delivery_quote_status === 'pending')) throw new ApiError('Tu pedido aún no tiene tarifa Delivery aprobada. Cuando el local establezca la tarifa y apruebe el pedido podrás pagar.', 409);
  if (order.status === 'delivered') throw new ApiError('Este pedido ya fue entregado.', 409);
  const live = await DB.prepare("SELECT COUNT(*) AS n FROM payments WHERE order_id = ? AND status != 'rejected'").bind(order.id).first();
  if (live && +live.n > 0) throw new ApiError('Ya registraste el pago de este pedido. Estamos verificándolo.', 409);
  const s = await settingsMap(DB); const total = Number(order.total_usd); const rate = Number(order.exchange_rate) > 0 ? Number(order.exchange_rate) : rateOf(s);
  const pay = await preparePayments(DB, payload.payments, total, rate, s);
  const proofs = pay.items.map(p => (p.proof_data ? decodeProof(p.proof_data) : null));
  const ts = nowSql(); const stmts = [DB.prepare("DELETE FROM payments WHERE order_id = ? AND status = 'rejected'").bind(order.id)];
  pay.items.forEach((p, idx) => {
    let proofPath = null;
    if (proofs[idx]) {
      proofPath = `proofs/${order.code}-p${idx + 1}-${b64u(crypto.getRandomValues(new Uint8Array(4)))}.${proofs[idx].ext}`;
      stmts.push(DB.prepare('INSERT INTO files (path, mime, data, created_at) VALUES (?, ?, ?, ?)').bind(proofPath, proofs[idx].mime, proofs[idx].b64, ts));
    }
    const paymentAmountBs = pay.items.length === 1 ? money(order.total_bs) : money(p.amount_usd * rate);
    stmts.push(DB.prepare('INSERT INTO payments (order_id, method, account_id, account_label, amount_usd, amount_bs, reference, bank, phone, cedula, proof_path, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(order.id, p.method, p.account_id, p.account_label, p.amount_usd, paymentAmountBs, p.reference || null, p.bank || null, p.phone || null, p.cedula || null, proofPath, p.status, ts));
  });
  stmts.push(DB.prepare('UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?').bind(pay.order_payment_status, ts, order.id));
  stmts.push(DB.prepare('INSERT INTO order_status_history (order_id, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(order.id, order.status, mbSub(`Cliente registró su pago (${pay.items.map(p => METHOD_LABEL[p.method] || p.method).join(' + ')}).`, 300), 'Cliente', ts));
  await DB.batch(stmts);
  const count = rl && rl.until > nowS ? rl.count + 1 : 1; const until = rl && rl.until > nowS ? rl.until : nowS + 600;
  await DB.prepare('INSERT INTO login_attempts (key, count, until) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET count = excluded.count, until = excluded.until').bind(rlKey, count, until).run();
  return { code: order.code, payment_status: pay.order_payment_status, payment_status_label: PAYMENT_STATUS[pay.order_payment_status] };
}
async function loyaltyLookup(DB, phone) {
  const n = phoneNormalized(phone);
  if (n.length < 10) throw new ApiError('Indica un teléfono válido.');
  const c = await DB.prepare('SELECT name, points, orders_count, total_spent FROM customers WHERE phone_normalized = ?').bind(n).first();
  if (!c) return { found: false, points: 0, orders_count: 0, total_spent: 0 };
  return { found: true, name: String(c.name).trim().split(' ')[0] || '', points: +c.points, orders_count: +c.orders_count, total_spent: Number(c.total_spent) };
}
const customerByPhone = async (DB, phone) => { const n = phoneNormalized(phone); return n.length < 10 ? null : DB.prepare('SELECT id, name, phone, phone_normalized FROM customers WHERE phone_normalized = ?').bind(n).first(); };
async function handlePublic(action, request, env) {
  const DB = env.DB; const method = request.method; const q = new URL(request.url).searchParams;
  if (action === 'order' && method === 'POST') return ok(await createOrder(DB, request, await jsonBody(request)));
  if (action === 'order-pay' && method === 'POST') return ok(await payOrder(DB, request, await jsonBody(request)));
  if (action === 'order-status') return method === 'GET' ? ok(await publicOrder(DB, String(q.get('code') ?? ''), String(q.get('phone') ?? ''))) : fail('Método no permitido.', 405);
  if (action === 'loyalty') return method === 'GET' ? ok(await loyaltyLookup(DB, String(q.get('phone') ?? ''))) : fail('Método no permitido.', 405);
  if (action === 'geo/reverse') {
    if (method !== 'GET') return fail('Método no permitido.', 405);
    const lat = q.get('lat'); const lng = q.get('lng');
    if (!validCoords(lat, lng)) return fail('Coordenadas inválidas.');
    const la = Number(lat); const lo = Number(lng);
    const address = await geoReverse(DB, la, lo);
    return ok({ lat: Math.round(la * 1e7) / 1e7, lng: Math.round(lo * 1e7) / 1e7, address: address.address || '', label: address.label || '', cached: !!address.cached });
  }
  if (action === 'geo/search') return method === 'GET' ? ok({ results: await geoSearch(DB, String(q.get('q') ?? '')) }) : fail('Método no permitido.', 405);
  if (action === 'favorites/list' && method === 'GET') {
    const phone = String(q.get('phone') ?? '').trim(); if (phone === '') return fail('Indica tu teléfono.');
    const c = await customerByPhone(DB, phone); if (!c) return ok({ favorites: [] });
    const { results } = await DB.prepare('SELECT product_id FROM product_favorites WHERE customer_id = ? ORDER BY created_at DESC').bind(c.id).all();
    return ok({ favorites: results.map(r => +r.product_id) });
  }
  if (action === 'favorites/toggle' && method === 'POST') {
    const b = await jsonBody(request); const phone = String(b.phone ?? '').trim(); const pid = safeInt(b.product_id ?? 0, 0);
    if (phone === '') return fail('Indica tu teléfono.'); if (pid <= 0) return fail('Producto inválido.');
    const c = await customerByPhone(DB, phone); if (!c) return fail('Cliente no encontrado.');
    if (!(await DB.prepare('SELECT 1 AS x FROM products WHERE id = ?').bind(pid).first())) return fail('Producto inválido.');
    const ex = await DB.prepare('SELECT id FROM product_favorites WHERE customer_id = ? AND product_id = ?').bind(c.id, pid).first();
    if (ex) { await DB.prepare('DELETE FROM product_favorites WHERE customer_id = ? AND product_id = ?').bind(c.id, pid).run(); return ok({ favorited: false }); }
    await DB.prepare('INSERT INTO product_favorites (customer_id, product_id, created_at) VALUES (?, ?, ?)').bind(c.id, pid, nowSql()).run();
    return ok({ favorited: true });
  }
  if (action === 'reviews/product' && method === 'GET') {
    const pid = safeInt(q.get('product_id') ?? 0, 0); if (pid <= 0) return fail('Producto inválido.');
    const [rR, sR] = await DB.batch([
      DB.prepare('SELECT r.id, r.rating, r.comment, r.created_at, c.name AS customer_name FROM product_reviews r JOIN customers c ON c.id = r.customer_id WHERE r.product_id = ? ORDER BY r.created_at DESC').bind(pid),
      DB.prepare('SELECT AVG(rating) AS avg, COUNT(*) AS cnt FROM product_reviews WHERE product_id = ?').bind(pid),
    ]);
    const reviews = rR.results.map(r => { const n = String(r.customer_name || ''); return { ...r, rating: +r.rating, customer_name: n ? Array.from(n)[0] + '•'.repeat(Math.max(0, Array.from(n).length - 1)) : 'Cliente' }; });
    return ok({ reviews, stats: { avg: Math.round(Number(sR.results[0].avg || 0) * 10) / 10, count: +sR.results[0].cnt } });
  }
  if (action === 'reviews/product' && method === 'POST') {
    const b = await jsonBody(request); const phone = String(b.phone ?? '').trim(); const pid = safeInt(b.product_id ?? 0, 0); const rating = safeInt(b.rating ?? 5, 0);
    if (phone === '') return fail('Indica tu teléfono.'); if (pid <= 0) return fail('Producto inválido.'); if (rating < 1 || rating > 5) return fail('La calificación debe estar entre 1 y 5 estrellas.');
    const c = await customerByPhone(DB, phone); if (!c) return fail('Cliente no encontrado.');
    if (!(await DB.prepare('SELECT 1 AS x FROM products WHERE id = ?').bind(pid).first())) return fail('Producto inválido.');
    await DB.prepare('INSERT INTO product_reviews (product_id, customer_id, order_id, rating, comment, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(pid, c.id, b.order_id ? safeInt(b.order_id, 0) || null : null, rating, mbSub(String(b.comment ?? '').trim(), 1000), nowSql()).run();
    return ok({ ok: true });
  }
  if (action === 'reviews/order' && method === 'GET') {
    const oid = safeInt(q.get('order_id') ?? 0, 0); if (oid <= 0) return fail('Pedido inválido.');
    const r = await DB.prepare('SELECT r.*, c.name AS customer_name FROM order_reviews r JOIN customers c ON c.id = r.customer_id WHERE r.order_id = ?').bind(oid).first();
    return ok({ review: r ? { ...r, rating_food: +r.rating_food, rating_service: +r.rating_service, rating_delivery: +r.rating_delivery } : null });
  }
  if (action === 'reviews/order' && method === 'POST') {
    const b = await jsonBody(request); const phone = String(b.phone ?? '').trim(); const oid = safeInt(b.order_id ?? 0, 0);
    const f = safeInt(b.rating_food ?? 5, 0); const sv = safeInt(b.rating_service ?? 5, 0); const dl = safeInt(b.rating_delivery ?? 5, 0);
    if (phone === '') return fail('Indica tu teléfono.'); if (oid <= 0) return fail('Pedido inválido.');
    if ([f, sv, dl].some(n => n < 1 || n > 5)) return fail('Todas las calificaciones deben estar entre 1 y 5 estrellas.');
    const c = await customerByPhone(DB, phone); if (!c) return fail('Cliente no encontrado.');
    if (!(await DB.prepare('SELECT id FROM orders WHERE id = ? AND customer_phone_normalized = ?').bind(oid, c.phone_normalized).first())) return fail('No puedes reseñar este pedido.');
    await DB.prepare(`INSERT INTO order_reviews (order_id, customer_id, rating_food, rating_service, rating_delivery, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(order_id) DO UPDATE SET rating_food = excluded.rating_food, rating_service = excluded.rating_service, rating_delivery = excluded.rating_delivery, comment = excluded.comment, created_at = excluded.created_at`)
      .bind(oid, c.id, f, sv, dl, mbSub(String(b.comment ?? '').trim(), 1000), nowSql()).run();
    return ok({ ok: true });
  }
  return null;
}

// =====================================================================
// Panel administrador: Resumen, Pedidos, Menú, Inventario y Clientes
// =====================================================================
async function dashboard(DB) {
  const t = today(); const y = daysAgoSql(1).slice(0, 10); const wk = daysAgoSql(7); const mo = daysAgoSql(30);
  const [todayR, weekR, yR, ppR, poR, cR, lsR, lscR, tpR, scR] = await DB.batch([
    DB.prepare("SELECT COUNT(*) AS orders_count, COALESCE(SUM(total_usd),0) AS sales_usd, COALESCE(AVG(total_usd),0) AS avg_ticket, COALESCE(SUM(CASE WHEN payment_status = 'verified' THEN total_usd ELSE 0 END),0) AS verified_usd FROM orders WHERE substr(created_at,1,10) = ? AND status <> 'cancelled'").bind(t),
    DB.prepare("SELECT COUNT(*) AS orders_count, COALESCE(SUM(total_usd),0) AS sales_usd FROM orders WHERE created_at >= ? AND status <> 'cancelled'").bind(wk),
    DB.prepare("SELECT COALESCE(SUM(total_usd),0) AS sales_usd FROM orders WHERE substr(created_at,1,10) = ? AND status <> 'cancelled'").bind(y),
    DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE payment_status IN ('pending','under_review','partial') AND status <> 'cancelled'"),
    DB.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('pending_confirmation','confirmed','preparing','ready','on_the_way')"),
    DB.prepare('SELECT COUNT(*) AS n FROM customers'),
    DB.prepare('SELECT id, name, unit, stock, min_stock FROM inventory_items WHERE active = 1 AND stock <= min_stock ORDER BY stock ASC LIMIT 10'),
    DB.prepare('SELECT COUNT(*) AS n FROM inventory_items WHERE active = 1 AND stock <= min_stock'),
    DB.prepare("SELECT oi.product_name, SUM(oi.quantity) AS qty, SUM(oi.line_total) AS revenue FROM order_items oi INNER JOIN orders o ON o.id = oi.order_id WHERE o.created_at >= ? AND o.status <> 'cancelled' GROUP BY oi.product_name ORDER BY qty DESC LIMIT 6").bind(mo),
    DB.prepare('SELECT status, COUNT(*) AS total FROM orders GROUP BY status'),
  ]);
  const rate = rateOf(await settingsMap(DB));
  const td = todayR.results[0]; const wkR = weekR.results[0];
  const recent = (await adminOrderList(DB, {})).slice(0, 6);
  return {
    today: { orders_count: +td.orders_count, sales_usd: Number(td.sales_usd), sales_bs: money(Number(td.sales_usd) * rate), avg_ticket: Number(td.avg_ticket), verified_usd: Number(td.verified_usd), verified_bs: money(Number(td.verified_usd) * rate), yesterday_usd: Number(yR.results[0].sales_usd) },
    week: { orders_count: +wkR.orders_count, sales_usd: Number(wkR.sales_usd), sales_bs: money(Number(wkR.sales_usd) * rate) },
    pending_payments: +ppR.results[0].n, pending_orders: +poR.results[0].n, customers: +cR.results[0].n, low_stock_count: +lscR.results[0].n,
    low_stock: lsR.results.map(r => ({ ...r, stock: Number(r.stock), min_stock: Number(r.min_stock) })),
    top_products: tpR.results.map(r => ({ ...r, qty: +r.qty, revenue: Number(r.revenue) })),
    status_counts: scR.results.map(r => ({ status: r.status, total: +r.total })), recent_orders: recent, exchange_rate: rate,
  };
}
async function adminOrderList(DB, f) {
  const where = []; const params = [];
  const status = String(f.status ?? '');
  if (status !== '' && Object.keys(ORDER_STATUS).includes(status)) { where.push('o.status = ?'); params.push(status); }
  const ps = String(f.payment_status ?? '');
  if (['pending', 'under_review', 'verified', 'rejected', 'partial'].includes(ps)) { where.push('o.payment_status = ?'); params.push(ps); }
  const search = String(f.q ?? '').trim();
  if (search !== '') { where.push('(o.code LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)'); const like = `%${search}%`; params.push(like, like, like); }
  const sql = `SELECT o.*, (SELECT COALESCE(SUM(quantity),0) FROM order_items WHERE order_id = o.id) AS items_count, d.name AS driver_name FROM orders o LEFT JOIN drivers d ON d.id = o.driver_id${where.length ? ' WHERE ' + where.join(' AND ') : ''} ORDER BY o.created_at DESC, o.id DESC LIMIT 100`;
  const { results } = await DB.prepare(sql).bind(...params).all();
  return results.map(o => ({ ...o, id: +o.id, items_count: +o.items_count, total_usd: Number(o.total_usd), total_bs: Number(o.total_bs), status_label: ORDER_STATUS[o.status] || o.status,
    payment_status_label: PAYMENT_STATUS[o.payment_status] || o.payment_status, type_label: ORDER_TYPES[o.order_type] || o.order_type,
    delivery_status: o.delivery_status || 'unassigned', delivery_status_label: stageLabel(o.delivery_status || 'unassigned') }));
}
async function recipeFor(DB, productId, variantId, cache) {
  const k = `${productId}:${variantId}`; if (cache.has(k)) return cache.get(k);
  const { results } = await DB.prepare('SELECT inventory_item_id, quantity, variant_id FROM product_ingredients WHERE product_id = ? AND (variant_id = ? OR variant_id IS NULL)').bind(productId, variantId).all();
  const vr = results.filter(r => r.variant_id !== null); const sel = vr.length ? vr : results.filter(r => r.variant_id === null);
  cache.set(k, sel); return sel;
}
const moveStmts = (DB, itemId, delta, type, note, orderId, adminId, ts) => [
  DB.prepare('UPDATE inventory_items SET stock = stock + ?, updated_at = ? WHERE id = ?').bind(delta, ts, itemId),
  DB.prepare('INSERT INTO inventory_movements (inventory_item_id, movement_type, quantity, balance_after, note, order_id, admin_user_id, created_at) VALUES (?, ?, ?, (SELECT stock FROM inventory_items WHERE id = ?), ?, ?, ?, ?)')
    .bind(itemId, type, delta, itemId, note, orderId, adminId, ts),
];
async function deductStatements(DB, order, adminId, ts) {
  if (+order.inventory_deducted === 1) return [];
  const { results: items } = await DB.prepare('SELECT id, product_id, variant_id, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL').bind(order.id).all();
  const cache = new Map(); const stmts = [];
  for (const item of items) for (const r of await recipeFor(DB, item.product_id, item.variant_id, cache)) {
    const qty = Number(r.quantity) * +item.quantity; if (qty > 0) stmts.push(...moveStmts(DB, +r.inventory_item_id, -qty, 'sale', `Venta pedido #${order.id}`, order.id, adminId, ts));
  }
  stmts.push(DB.prepare('UPDATE orders SET inventory_deducted = 1 WHERE id = ?').bind(order.id));
  return stmts;
}
async function restoreStatements(DB, order, adminId, ts) {
  if (+order.inventory_deducted === 0) return [];
  const { results } = await DB.prepare("SELECT inventory_item_id, SUM(quantity) AS total FROM inventory_movements WHERE order_id = ? AND movement_type = 'sale' GROUP BY inventory_item_id").bind(order.id).all();
  const stmts = [];
  for (const m of results) { const qty = Math.abs(Number(m.total)); if (qty > 0) stmts.push(...moveStmts(DB, +m.inventory_item_id, qty, 'sale_return', `Reversión pedido #${order.id}`, order.id, adminId, ts)); }
  stmts.push(DB.prepare('UPDATE orders SET inventory_deducted = 0 WHERE id = ?').bind(order.id));
  return stmts;
}
async function updateOrderStatus(DB, orderId, newStatus, admin, note = '') {
  if (!Object.keys(ORDER_STATUS).includes(newStatus)) throw new ApiError('Estado inválido.');
  const order = await DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
  if (!order) throw new ApiError('Pedido no encontrado.', 404);
  const cur = order.status;
  if (newStatus === 'confirmed' && order.order_type === 'delivery' && order.delivery_quote_status === 'pending') throw new ApiError('Antes de aprobar un Delivery, registra su tarifa manual en USD o Bs.');
  if (cur !== newStatus && !(TRANSITIONS[cur] || []).includes(newStatus)) throw new ApiError(`No se puede pasar de "${ORDER_STATUS[cur] || cur}" a "${ORDER_STATUS[newStatus]}".`);
  const ts = nowSql(); const stmts = [];
  if (newStatus === 'confirmed') stmts.push(...await deductStatements(DB, order, admin.id, ts));
  if (newStatus === 'cancelled' && +order.inventory_deducted === 1) stmts.push(...await restoreStatements(DB, order, admin.id, ts));
  stmts.push(DB.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').bind(newStatus, ts, orderId));
  stmts.push(DB.prepare('INSERT INTO order_status_history (order_id, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(orderId, newStatus, mbSub(String(note).trim() || (newStatus === 'confirmed' ? `Pedido aprobado por ${admin.name}: hay disponibilidad. Ya puedes realizar el pago.` : `Estado actualizado a ${ORDER_STATUS[newStatus]}.`), 300), admin.name, ts));
  if (newStatus === 'delivered') stmts.push(...await awardLoyalty(DB, order, admin.name));
  await DB.batch(stmts);
  return getOrderById(DB, orderId);
}
async function setDeliveryQuote(DB, orderId, amountRaw, currencyRaw, admin) {
  const order = await DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
  if (!order) throw new ApiError('Pedido no encontrado.', 404);
  if (order.order_type !== 'delivery') throw new ApiError('La tarifa manual solo aplica a pedidos Delivery.');
  if (order.status !== 'pending_confirmation' || order.delivery_quote_status !== 'pending') throw new ApiError('Este pedido ya fue cotizado o no admite una nueva cotización.', 409);
  const { results: stockItems } = await DB.prepare('SELECT product_id, variant_id, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL').bind(orderId).all();
  await assertStock(DB, stockItems);
  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100000000) throw new ApiError('Escribe una tarifa válida, igual o mayor que cero.');
  const currency = String(currencyRaw || 'USD').toUpperCase();
  if (!['USD', 'VES'].includes(currency)) throw new ApiError('La moneda debe ser USD o VES.');
  const settings = await settingsMap(DB);
  const rate = Number(order.exchange_rate) > 0 ? Number(order.exchange_rate) : rateOf(settings);
  if (!(rate > 0)) throw new ApiError('No hay una tasa de cambio válida para calcular el total.');
  const subtotal = money(order.subtotal);
  const feeAmount = money(amount);
  const feeUsd = currency === 'USD' ? feeAmount : money(feeAmount / rate);
  const feeBs = currency === 'VES' ? feeAmount : money(feeAmount * rate);
  const totalUsd = money(subtotal + feeUsd);
  const totalBs = money(money(subtotal * rate) + feeBs);
  const ts = nowSql();
  const stmts = [
    ...await deductStatements(DB, order, admin.id, ts),
    DB.prepare("UPDATE orders SET delivery_fee=?, delivery_fee_amount=?, delivery_fee_currency=?, delivery_quote_status='approved', delivery_fee_set_by=?, delivery_fee_set_at=?, total_usd=?, total_bs=?, status='confirmed', updated_at=? WHERE id=?")
      .bind(feeUsd, feeAmount, currency, admin.id, ts, totalUsd, totalBs, ts, orderId),
    DB.prepare("INSERT INTO order_status_history (order_id,status,note,created_by,created_at) VALUES (?,'confirmed',?,?,?)")
      .bind(orderId, mbSub('Tarifa Delivery fijada manualmente en ' + (currency === 'USD' ? '$' : 'Bs ') + nf(feeAmount) + ' por ' + admin.name + '. Pedido aprobado. El cliente ya puede pagar.', 300), admin.name, ts),
  ];
  await DB.batch(stmts);
  return getOrderById(DB, orderId);
}
async function updatePaymentStatus(DB, orderId, action, admin, note = '') {
  if (!['verify', 'reject'].includes(action)) throw new ApiError('Acción de pago inválida.');
  const order = await DB.prepare('SELECT * FROM orders WHERE id = ?').bind(orderId).first();
  if (!order) throw new ApiError('Pedido no encontrado.', 404);
  const st = action === 'verify' ? 'verified' : 'rejected'; const ts = nowSql();
  let message = action === 'verify' ? `Pago verificado por ${admin.name}.` : `Pago rechazado por ${admin.name}.`;
  if (String(note).trim()) message += ` ${String(note).trim()}`;
  await DB.batch([
    DB.prepare('UPDATE payments SET status = ?, verified_by = ?, verified_at = ?, note = ? WHERE order_id = ?').bind(st, admin.id, ts, mbSub(String(note), 300) || null, orderId),
    DB.prepare('UPDATE orders SET payment_status = ?, updated_at = ? WHERE id = ?').bind(st, ts, orderId),
    DB.prepare('INSERT INTO order_status_history (order_id, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?)').bind(orderId, order.status, mbSub(message, 300), admin.name, ts),
  ]);
  return getOrderById(DB, orderId);
}
async function adminCustomers(DB, search) {
  let sql = 'SELECT id, name, phone, email, cedula, points, orders_count, total_spent, created_at, updated_at FROM customers'; const params = [];
  if (String(search).trim() !== '') { sql += ' WHERE name LIKE ? OR phone LIKE ? OR email LIKE ?'; const like = `%${String(search).trim()}%`; params.push(like, like, like); }
  sql += ' ORDER BY updated_at DESC, id DESC LIMIT 200';
  const { results } = await DB.prepare(sql).bind(...params).all();
  return results.map(c => ({ ...c, id: +c.id, points: +c.points, orders_count: +c.orders_count, total_spent: Number(c.total_spent) }));
}

// ---- menú ----
async function adminMenu(DB) {
  const [cR, pR, vR, gR, oR, rR, iR, ctR] = await DB.batch([
    DB.prepare('SELECT * FROM categories ORDER BY sort_order, id'), DB.prepare('SELECT * FROM products ORDER BY sort_order, id'),
    DB.prepare('SELECT * FROM product_variants ORDER BY product_id, sort_order, id'), DB.prepare('SELECT * FROM option_groups ORDER BY product_id, sort_order, id'),
    DB.prepare('SELECT * FROM options ORDER BY group_id, sort_order, id'),
    DB.prepare('SELECT pi.*, ii.name AS inventory_name, ii.unit FROM product_ingredients pi INNER JOIN inventory_items ii ON ii.id = pi.inventory_item_id ORDER BY pi.product_id, ii.name'),
    DB.prepare('SELECT * FROM inventory_items WHERE active = 1 ORDER BY name'), DB.prepare('SELECT category_id, COUNT(*) AS total FROM products GROUP BY category_id'),
  ]);
  const counts = new Map(ctR.results.map(r => [+r.category_id, +r.total]));
  const categories = cR.results.map(c => ({ ...c, product_count: counts.get(+c.id) || 0 }));
  const by = (rows, key) => { const m = new Map(); for (const r of rows) { const k = +r[key]; if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
  const variants = by(vR.results, 'product_id'); const opts = by(oR.results, 'group_id'); const recipes = by(rR.results, 'product_id');
  const groups = by(gR.results.map(g => ({ ...g, options: opts.get(+g.id) || [] })), 'product_id');
  const products = pR.results.map(p => ({ ...p, variants: variants.get(+p.id) || [], option_groups: groups.get(+p.id) || [], recipe: recipes.get(+p.id) || [] }));
  return { categories, products, inventory: iR.results };
}
async function uniqueSlug(DB, table, slug, ignoreId) {
  const base = slug; let n = 2;
  for (;;) {
    const row = ignoreId ? await DB.prepare(`SELECT 1 AS x FROM ${table} WHERE slug = ? AND id <> ?`).bind(slug, ignoreId).first() : await DB.prepare(`SELECT 1 AS x FROM ${table} WHERE slug = ?`).bind(slug).first();
    if (!row) return slug;
    slug = `${base}-${n++}`;
  }
}
async function saveCategory(DB, p) {
  let id = safeInt(p.id ?? 0, 0); const name = String(p.name ?? '').trim();
  if (name === '') throw new ApiError('El nombre de la categoría es obligatorio.');
  const slug = await uniqueSlug(DB, 'categories', slugify(String(p.slug ?? '').trim() || name), id || null);
  const data = [name, slug, String(p.description ?? '').trim(), String(p.emoji ?? '🍽️').trim() || '🍽️', String(p.accent ?? '#d84a2b').trim() || '#d84a2b', safeInt(p.sort_order ?? 0), truthy(p.active) ? 1 : 0];
  if (id) await DB.prepare('UPDATE categories SET name=?, slug=?, description=?, emoji=?, accent=?, sort_order=?, active=? WHERE id=?').bind(...data, id).run();
  else { const r = await DB.prepare('INSERT INTO categories (name, slug, description, emoji, accent, sort_order, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(...data, nowSql()).run(); id = +r.meta.last_row_id; }
  return { id };
}
async function deleteCategory(DB, id) {
  const n = await DB.prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?').bind(id).first();
  if (+n.n > 0) throw new ApiError('No puedes eliminar una categoría con productos. Muévelos o desactívalos primero.');
  await DB.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
}
async function saveProduct(DB, p) {
  let id = safeInt(p.id ?? 0, 0); const name = String(p.name ?? '').trim(); const categoryId = safeInt(p.category_id ?? 0, 0);
  if (name === '') throw new ApiError('El nombre del producto es obligatorio.');
  if (!(await DB.prepare('SELECT 1 AS x FROM categories WHERE id = ?').bind(categoryId).first())) throw new ApiError('Selecciona una categoría válida.');
  const price = safeFloat(p.base_price); if (price < 0) throw new ApiError('El precio no puede ser negativo.');
  const slug = await uniqueSlug(DB, 'products', slugify(String(p.slug ?? '').trim() || name), id || null);
  const variants = Array.isArray(p.variants) ? p.variants : []; const groups = Array.isArray(p.option_groups) ? p.option_groups : []; const recipe = Array.isArray(p.recipe) ? p.recipe : [];
  const ts = nowSql();
  const fields = [categoryId, name, slug, String(p.description ?? '').trim(), money(price), String(p.emoji ?? '🍽️').trim() || '🍽️', String(p.badge ?? '').trim() || null,
    truthy(p.available) ? 1 : 0, truthy(p.featured) ? 1 : 0, safeInt(p.prep_minutes ?? 20, 1, 240), String(p.pricing_rule ?? 'standard').trim() || 'standard', safeInt(p.sort_order ?? 0)];
  const stmts = [];
  if (id) {
    if (!(await DB.prepare('SELECT 1 AS x FROM products WHERE id = ?').bind(id).first())) throw new ApiError('Producto no encontrado.', 404);
    stmts.push(DB.prepare('UPDATE products SET category_id=?, name=?, slug=?, description=?, base_price=?, emoji=?, badge=?, available=?, featured=?, prep_minutes=?, pricing_rule=?, sort_order=?, updated_at=? WHERE id=?').bind(...fields, ts, id));
    stmts.push(DB.prepare('DELETE FROM product_variants WHERE product_id = ?').bind(id), DB.prepare('DELETE FROM option_groups WHERE product_id = ?').bind(id), DB.prepare('DELETE FROM product_ingredients WHERE product_id = ?').bind(id));
  } else {
    stmts.push(DB.prepare('INSERT INTO products (category_id, name, slug, description, base_price, emoji, badge, available, featured, prep_minutes, pricing_rule, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(...fields, ts, ts));
  }
  const pid = id ? '?' : '(SELECT id FROM products WHERE slug = ?)'; const pidVal = id ? id : slug;
  variants.forEach((v, i) => {
    const vn = String(v && v.name || '').trim(); const vp = safeFloat(v && v.price); if (vn === '' || vp < 0) return;
    stmts.push(DB.prepare(`INSERT INTO product_variants (product_id, name, price, is_default, sort_order) VALUES (${pid}, ?, ?, ?, ?)`).bind(pidVal, vn, money(vp), truthy(v.is_default) ? 1 : 0, i + 1));
  });
  groups.forEach((g, gi) => {
    const gn = String(g && g.name || '').trim(); if (gn === '') return;
    const type = g.group_type === 'multiple' ? 'multiple' : 'single';
    let min = safeInt(g.min_select ?? 0, 0, 50); let max = safeInt(g.max_select ?? 1, 1, 50); if (max < min) max = min;
    if (type === 'single') { max = 1; min = truthy(g.is_required) ? 1 : 0; }
    stmts.push(DB.prepare(`INSERT INTO option_groups (product_id, name, group_type, is_required, min_select, max_select, pricing_rule, helper_text, sort_order) VALUES (${pid}, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(pidVal, gn, type, truthy(g.is_required) ? 1 : 0, min, max, String(g.pricing_rule ?? 'standard').trim() || 'standard', String(g.helper_text ?? '').trim() || null, gi + 1));
    (Array.isArray(g.options) ? g.options : []).forEach((o, oi) => {
      const on = String(o && o.name || '').trim(); if (on === '') return;
      stmts.push(DB.prepare(`INSERT INTO options (group_id, name, price_delta, is_default, active, sort_order) VALUES ((SELECT id FROM option_groups WHERE product_id = ${pid} AND sort_order = ?), ?, ?, ?, ?, ?)`)
        .bind(pidVal, gi + 1, on, money(safeFloat(o.price_delta)), truthy(o.is_default) ? 1 : 0, 'active' in o ? (truthy(o.active) ? 1 : 0) : 1, oi + 1));
    });
  });
  const ing = new Map();
  for (const r of recipe) { const iid = safeInt((r && r.inventory_item_id) ?? 0, 0); const q = safeFloat(r && r.quantity); if (iid > 0 && q > 0) ing.set(iid, q); }
  if (ing.size) {
    const ph = [...ing.keys()].map(() => '?').join(',');
    const known = new Set((await DB.prepare(`SELECT id FROM inventory_items WHERE id IN (${ph})`).bind(...ing.keys()).all()).results.map(r => +r.id));
    for (const [iid, q] of ing) if (known.has(iid)) stmts.push(DB.prepare(`INSERT INTO product_ingredients (product_id, variant_id, inventory_item_id, quantity) VALUES (${pid}, NULL, ?, ?)`).bind(pidVal, iid, q));
  }
  await DB.batch(stmts);
  if (!id) id = +(await DB.prepare('SELECT id FROM products WHERE slug = ?').bind(slug).first()).id;
  return { id };
}

// ---- inventario ----
const UNITS = {
  kg: { label: 'Kilos', short: 'kg', dimension: 'mass', factor: 1000, precision: 3 }, g: { label: 'Gramos', short: 'g', dimension: 'mass', factor: 1, precision: 2 },
  L: { label: 'Litros', short: 'L', dimension: 'volume', factor: 1000, precision: 3 }, ml: { label: 'Mililitros', short: 'ml', dimension: 'volume', factor: 1, precision: 2 },
  und: { label: 'Unidades', short: 'und', dimension: 'count', factor: 1, precision: 2 },
};
const UNIT_MAP = { kg: 'kg', kilo: 'kg', kilos: 'kg', kilogramo: 'kg', kilogramos: 'kg', g: 'g', gr: 'g', gramo: 'g', gramos: 'g', l: 'L', lt: 'L', lts: 'L', litro: 'L', litros: 'L',
  ml: 'ml', mililitro: 'ml', mililitros: 'ml', und: 'und', un: 'und', unidad: 'und', unidades: 'und', paquete: 'und', paquetes: 'und' };
const normalizeUnit = u => UNIT_MAP[String(u).trim().toLowerCase()] || 'und';
const unitsCatalog = () => Object.entries(UNITS).map(([value, m]) => ({ value, ...m }));
function conversionFactor(from, to) { from = normalizeUnit(from); to = normalizeUnit(to); if (from === to) return 1; const a = UNITS[from]; const b = UNITS[to]; return a.dimension !== b.dimension ? null : a.factor / b.factor; }
async function inventoryPayload(DB) {
  const [iR, mR] = await DB.batch([
    DB.prepare('SELECT * FROM inventory_items ORDER BY active DESC, name'),
    DB.prepare('SELECT m.*, i.name AS inventory_name, i.unit FROM inventory_movements m INNER JOIN inventory_items i ON i.id = m.inventory_item_id ORDER BY m.created_at DESC, m.id DESC LIMIT 80'),
  ]);
  const todayMs = Date.parse(`${today()}T00:00:00Z`); let totalValue = 0;
  const items = iR.results.map(it => {
    const unit = normalizeUnit(it.unit); const meta = UNITS[unit];
    const o = { ...it, unit, unit_label: meta.label, unit_short: meta.short, precision: meta.precision, stock: Number(it.stock), min_stock: Number(it.min_stock), unit_cost: Number(it.unit_cost) };
    o.value = money(o.stock * o.unit_cost); o.total_value = o.value; o.low_stock = o.stock <= o.min_stock;
    o.expired = false; o.expiring_soon = false; o.days_to_expiry = null; o.expiry_label = null;
    if (it.expiry_date && /^\d{4}-\d{2}-\d{2}/.test(String(it.expiry_date))) {
      const d = String(it.expiry_date).slice(0, 10); const days = Math.round((Date.parse(`${d}T00:00:00Z`) - todayMs) / 86400000);
      if (Number.isFinite(days)) { o.days_to_expiry = days; o.expired = days < 0; o.expiring_soon = days >= 0 && days <= 7; o.expiry_label = `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`; }
    }
    totalValue += o.value; return o;
  });
  const movements = mR.results.map(m => { const unit = normalizeUnit(m.unit); return { ...m, quantity: Number(m.quantity), unit, unit_short: UNITS[unit].short }; });
  return { items, movements, total_value: money(totalValue), units: unitsCatalog() };
}
async function saveInventoryItem(DB, p) {
  let id = safeInt(p.id ?? 0, 0); const name = String(p.name ?? '').trim();
  if (name === '') throw new ApiError('El nombre del insumo es obligatorio.');
  const unit = normalizeUnit(p.unit ?? 'und'); const stock = Math.max(0, safeFloat(p.stock)); const minStock = Math.max(0, safeFloat(p.min_stock)); const cost = Math.max(0, safeFloat(p.unit_cost));
  const active = 'active' in p ? (truthy(p.active) ? 1 : 0) : 1;
  let expiry = String(p.expiry_date ?? '').trim();
  if (expiry !== '') { const d = new Date(`${expiry}T00:00:00Z`); if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== expiry) throw new ApiError('La fecha de caducidad no es válida.'); } else expiry = null;
  const ts = nowSql(); let existing = null; let factor = null;
  if (id) {
    existing = await DB.prepare('SELECT * FROM inventory_items WHERE id = ?').bind(id).first();
    if (!existing) throw new ApiError('Insumo no encontrado.');
    if (normalizeUnit(existing.unit) !== unit) {
      factor = conversionFactor(existing.unit, unit);
      if (factor === null && +(await DB.prepare('SELECT COUNT(*) AS n FROM product_ingredients WHERE inventory_item_id = ?').bind(id).first()).n > 0)
        throw new ApiError('No puedes cambiar entre unidades de peso, volumen y conteo mientras el insumo tenga recetas asociadas.');
    }
  }
  const stmts = [];
  if (id) {
    if (factor !== null && Math.abs(factor - 1) > 0.000001) stmts.push(DB.prepare('UPDATE product_ingredients SET quantity = quantity * ? WHERE inventory_item_id = ?').bind(factor, id));
    stmts.push(DB.prepare('UPDATE inventory_items SET name=?, unit=?, stock=?, min_stock=?, unit_cost=?, expiry_date=?, active=?, updated_at=? WHERE id=?').bind(name, unit, stock, minStock, cost, expiry, active, ts, id));
    await DB.batch(stmts);
  } else {
    const r = await DB.prepare('INSERT INTO inventory_items (name, unit, stock, min_stock, unit_cost, expiry_date, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(name, unit, stock, minStock, cost, expiry, active, ts, ts).run();
    id = +r.meta.last_row_id;
  }
  return { id };
}
async function recordInventoryMovement(DB, itemId, type, quantity, note, adminId) {
  if (!['waste', 'restock', 'adjustment'].includes(type)) throw new ApiError('Tipo de movimiento inválido.');
  const item = await DB.prepare('SELECT * FROM inventory_items WHERE id = ?').bind(itemId).first();
  if (!item) throw new ApiError('Insumo no encontrado.');
  let delta; let label;
  if (type === 'adjustment') { delta = quantity - Number(item.stock); label = 'Ajuste de inventario'; }
  else if (type === 'waste') { if (quantity <= 0) throw new ApiError('Indica una cantidad de merma mayor a cero.'); delta = -Math.abs(quantity); label = 'Merma'; }
  else { if (quantity <= 0) throw new ApiError('Indica una cantidad mayor a cero.'); delta = Math.abs(quantity); label = 'Reposición'; }
  if (delta === 0) return { stock: Number(item.stock) };
  await DB.batch(moveStmts(DB, itemId, delta, type, String(note || label).trim(), null, adminId, nowSql()));
  return { stock: Number((await DB.prepare('SELECT stock FROM inventory_items WHERE id = ?').bind(itemId).first()).stock) };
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
  if (action === 'admin/rate/refresh' && method === 'POST') { const r = await refreshExchangeRate(DB, true); if (!r.ok) return fail(`No se pudo consultar la tasa del BCV: ${r.error}`, 502); return ok(r); }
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
  const qs = new URL(request.url).searchParams;
  if (action === 'admin/dashboard') return ok(await dashboard(DB));
  if (action === 'admin/orders') return ok(await adminOrderList(DB, Object.fromEntries(qs)));
  if (action === 'admin/order/quote' && method === 'POST') { const b = await jsonBody(request); return ok(await setDeliveryQuote(DB, safeInt(b.order_id ?? 0, 0), b.delivery_fee_amount, b.delivery_fee_currency, user)); }
  if (action === 'admin/order/status' && method === 'POST') { const b = await jsonBody(request); return ok(await updateOrderStatus(DB, safeInt(b.order_id ?? 0, 0), String(b.status ?? ''), user, String(b.note ?? ''))); }
  if (action === 'admin/order/payment' && method === 'POST') { const b = await jsonBody(request); return ok(await updatePaymentStatus(DB, safeInt(b.order_id ?? 0, 0), String(b.action ?? 'verify'), user, String(b.note ?? ''))); }
  if (action === 'admin/order/whatsapp') { const full = await getOrderById(DB, safeInt(qs.get('id') ?? 0, 0)); const st = await settingsMap(DB); return ok({ url: whatsappUrl(full, st), message: whatsappComanda(full, st) }); }
  if (action === 'admin/menu') return ok(await adminMenu(DB));
  if (action === 'admin/product/save' && method === 'POST') return ok(await saveProduct(DB, await jsonBody(request)));
  if (action === 'admin/product/delete' && method === 'POST') { await DB.prepare('DELETE FROM products WHERE id = ?').bind(safeInt((await jsonBody(request)).id ?? 0, 0)).run(); return ok({ deleted: true }); }
  if (action === 'admin/category/save' && method === 'POST') return ok(await saveCategory(DB, await jsonBody(request)));
  if (action === 'admin/category/delete' && method === 'POST') { await deleteCategory(DB, safeInt((await jsonBody(request)).id ?? 0, 0)); return ok({ deleted: true }); }
  if (action === 'admin/inventory') return ok(await inventoryPayload(DB));
  if (action === 'admin/inventory/save' && method === 'POST') return ok(await saveInventoryItem(DB, await jsonBody(request)));
  if (action === 'admin/inventory/movement' && method === 'POST') { const b = await jsonBody(request); return ok(await recordInventoryMovement(DB, safeInt(b.inventory_item_id ?? 0, 0), String(b.movement_type ?? ''), safeFloat(b.quantity), String(b.note ?? ''), user.id)); }
  if (action === 'admin/customers') return ok(await adminCustomers(DB, String(qs.get('q') ?? '')));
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
    { const r = await handlePublic(action, request, env); if (r) return r; }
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
  return fail('Acción no encontrada.', 404);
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
  const hasCache = typeof caches !== 'undefined' && caches.default;
  const staleKey = new Request(`https://stale.torogallo.internal${path}`);
  let upstream = null;
  try { upstream = await fetch(`${STATIC_BASE}${path}?cb=${VERSION}`, { cf: { cacheTtl: (ext === 'html' || path === '/sw.js') ? 60 : 900, cacheEverything: true }, signal: AbortSignal.timeout(10000) }); } catch (_) { upstream = null; }
  if (upstream && upstream.ok) {
    if (hasCache) { try { await caches.default.put(staleKey, new Response(upstream.clone().body, { headers: { 'Cache-Control': 'public, max-age=2592000' } })); } catch (_) {} }
  } else if (upstream && upstream.status === 404) {
    return new Response('No encontrado', { status: 404 });
  } else {
    const stale = hasCache ? await caches.default.match(staleKey).catch(() => null) : null;
    if (!stale) return new Response('Servicio temporalmente no disponible. Intenta de nuevo en un momento.', { status: 503, headers: { 'Retry-After': '30', 'Content-Type': 'text/plain; charset=utf-8' } });
    upstream = stale;
  }
  const headers = new Headers({ 'Content-Type': MIME[ext], 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' });
  headers.set('Cache-Control', path === '/sw.js' ? 'no-cache' : ext === 'html' ? 'public, max-age=300' : 'public, max-age=86400');
  if (ext === 'html') for (const [k, v] of Object.entries(HTML_HEADERS)) headers.set(k, v);
  if (path.startsWith('/admin/') || path.startsWith('/transporte/')) { headers.set('X-Robots-Tag', 'noindex, nofollow'); headers.set('Cache-Control', 'no-store'); }
  return new Response(request.method === 'HEAD' ? null : upstream.body, { status: 200, headers });
}

// =====================================================================
// Tasa BCV automática (Bs por USD)
// =====================================================================
const RATE_TTL_MS = 3 * 3600 * 1000;
const RATE_MAX_JUMP = 0.4;
async function fetchBcvRate() {
  const errors = [];
  try {
    const r = await fetch('https://ve.dolarapi.com/v1/dolares/oficial', { headers: { Accept: 'application/json', 'User-Agent': 'torogallo-worker' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const j = await r.json(); const rate = Number(j.promedio ?? j.venta);
    if (!(rate > 0)) throw new Error('respuesta sin valor');
    return { rate, date: String(j.fechaActualizacion || '').slice(0, 10), source: 'BCV oficial (dolarapi.com)' };
  } catch (e) { errors.push(`dolarapi: ${e.message}`); }
  try {
    const r = await fetch('https://www.bcv.org.ve/', { headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const t = await r.text(); const i = t.indexOf('id="dolar"');
    const m = i >= 0 ? /<strong[^>]*>\s*([\d.,]+)\s*<\/strong>/.exec(t.slice(i, i + 1500)) : null;
    const rate = m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : 0;
    if (!(rate > 0)) throw new Error('no se encontró el valor');
    const d = /Fecha Valor[\s\S]{0,300}?content="(\d{4}-\d{2}-\d{2})/.exec(t);
    return { rate, date: d ? d[1] : '', source: 'BCV oficial (bcv.org.ve)' };
  } catch (e) { errors.push(`bcv.org.ve: ${e.message}`); }
  throw new Error(errors.join(' | '));
}
const upsertSetting = (DB, k, v) => DB.prepare('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?) ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value').bind(k, String(v));
async function refreshExchangeRate(DB, force = false) {
  const s = await settingsMap(DB);
  if (!force && s.exchange_rate_auto === '0') return { ok: true, skipped: 'manual' };
  const ts = nowSql();
  let got;
  try { got = await fetchBcvRate(); } catch (e) {
    await DB.batch([upsertSetting(DB, 'exchange_rate_checked_at', ts), upsertSetting(DB, 'exchange_rate_error', mbSub(e.message, 300))]);
    return { ok: false, error: e.message };
  }
  const prev = Number(s.exchange_rate) > 0 ? Number(s.exchange_rate) : 0;
  if (s.exchange_rate_source && prev > 0 && Math.abs(got.rate - prev) / prev > RATE_MAX_JUMP) {
    const msg = `Variación sospechosa (${prev.toFixed(2)} → ${got.rate.toFixed(2)}). Se conserva la tasa anterior.`;
    await DB.batch([upsertSetting(DB, 'exchange_rate_checked_at', ts), upsertSetting(DB, 'exchange_rate_error', msg)]);
    return { ok: false, error: msg };
  }
  const value = got.rate.toFixed(4);
  const changed = value !== (prev > 0 ? prev.toFixed(4) : '') || got.date !== (s.exchange_rate_date || '') || !s.exchange_rate_source;
  const stmts = [upsertSetting(DB, 'exchange_rate_checked_at', ts), upsertSetting(DB, 'exchange_rate_error', '')];
  if (!('exchange_rate_auto' in s)) stmts.push(upsertSetting(DB, 'exchange_rate_auto', '1'));
  if (changed) stmts.push(upsertSetting(DB, 'exchange_rate', value), upsertSetting(DB, 'exchange_rate_updated_at', ts), upsertSetting(DB, 'exchange_rate_source', got.source), upsertSetting(DB, 'exchange_rate_date', got.date));
  await DB.batch(stmts);
  return { ok: true, rate: Number(value), previous: prev, changed, date: got.date, source: got.source, checked_at: ts };
}
async function lazyRefreshRate(DB) {
  try {
    const row = await DB.prepare("SELECT (SELECT setting_value FROM settings WHERE setting_key = 'exchange_rate_auto') AS auto, (SELECT setting_value FROM settings WHERE setting_key = 'exchange_rate_checked_at') AS checked").first();
    if (row && row.auto === '0') return;
    const last = row && row.checked ? Date.parse(String(row.checked).replace(' ', 'T') + '-04:00') : 0;
    if (!last || Date.now() - last > RATE_TTL_MS) await refreshExchangeRate(DB);
  } catch (e) { console.error('lazy rate', e && e.message); }
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshExchangeRate(env.DB));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/admin' || url.pathname === '/transporte') return Response.redirect(`${url.origin}${url.pathname}/`, 301);
    if (url.pathname === '/index.php' || url.pathname === '/admin/index.php' || url.pathname === '/transporte/index.php') return Response.redirect(`${url.origin}${url.pathname.replace(/index\.php$/, '')}`, 301);
    if (url.pathname.startsWith('/uploads/')) return serveUpload(request, env, url);
    if (url.pathname === '/api/index.php' || url.pathname === '/api' || url.pathname === '/api/') {
      if (request.method === 'GET' && url.searchParams.get('action') === 'bootstrap' && ctx && ctx.waitUntil) ctx.waitUntil(lazyRefreshRate(env.DB));
      return handleApi(request, env);
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') return fail('Método no permitido.', 405);
    return serveStatic(request, url);
  },
};
