// TORO GALLO · Worker de Cloudflare (Fase 1)
// Sirve el sitio público de clientes y la API de lectura (bootstrap, health) sobre D1.
// Las demás rutas de la API PHP (pedidos, admin, repartidores) se migran en las siguientes fases.

const VERSION = '1.1.3';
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
const json = (payload, status = 200) => new Response(JSON.stringify(payload), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store, max-age=0', 'X-Content-Type-Options': 'nosniff' },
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
  try { const d = JSON.parse(all.business_hours || ''); if (d && typeof d === 'object') hours = d; } catch (_) { /* sin horario */ }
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

// ---- API ----
async function handleApi(request, env) {
  const url = new URL(request.url);
  const action = (url.searchParams.get('action') || '').trim();
  if (!action) return fail('Indica una acción de la API.', 400);
  try {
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
  if (/^\/(admin|transporte)(\/|$)/.test(path)) {
    return new Response('Este panel se está migrando a Cloudflare y estará disponible pronto.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const ext = (path.split('.').pop() || '').toLowerCase();
  if (!MIME[ext]) return new Response('No encontrado', { status: 404 });
  const upstream = await fetch(`${STATIC_BASE}${path}`, { cf: { cacheTtl: 900, cacheEverything: true } });
  if (!upstream.ok) return new Response('No encontrado', { status: 404 });
  const headers = new Headers({ 'Content-Type': MIME[ext], 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' });
  headers.set('Cache-Control', path === '/sw.js' ? 'no-cache' : ext === 'html' ? 'public, max-age=300' : 'public, max-age=86400');
  if (ext === 'html') for (const [k, v] of Object.entries(HTML_HEADERS)) headers.set(k, v);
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
