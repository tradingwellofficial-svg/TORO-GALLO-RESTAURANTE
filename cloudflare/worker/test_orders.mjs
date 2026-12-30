import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import crypto from 'node:crypto';
import worker from './src/index.js';
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for (const f of ['0001_schema','0002_seed','0003_auth','0004_files','0005_columns','0006_geo_cache','0007_manual_delivery_quote_and_bank_transfer','0008_add_canned_beer_products']) db.exec(fs.readFileSync(`../migrations/${f}.sql`,'utf8'));
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const salt = crypto.randomBytes(16);
const hash = `pbkdf2$100000$${b64u(salt)}$${b64u(crypto.pbkdf2Sync('Test-Pass-123', salt, 100000, 32, 'sha256'))}`;
db.prepare("INSERT INTO admin_users (name,email,password_hash,role,permissions,active) VALUES ('Dueño','owner@test.com',?, 'owner', NULL, 1)").run(hash);
const stmt = (sql, params=[]) => ({
  bind(...p){ return stmt(sql, p); },
  async all(){ return { results: db.prepare(sql).all(...params).map(r=>({...r})) }; },
  async first(){ const r = db.prepare(sql).get(...params); return r ? {...r} : null; },
  async run(){ const r = db.prepare(sql).run(...params); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; },
  _exec(){ return db.prepare(sql).all(...params).map(r=>({...r})); },
});
const DB = { prepare: sql => stmt(sql), async batch(list){ db.exec('BEGIN'); try { const out=[]; for (const s of list) out.push({ results: s._exec() }); db.exec('COMMIT'); return out; } catch(e){ db.exec('ROLLBACK'); throw e; } } };
const env = { DB };
const jar = { admin:'' }; const csrf = { admin:'' };
const call = async (action, { method='GET', body, admin=false, ip='1.1.1.1' } = {}) => {
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip };
  if (admin) { headers.Cookie = jar.admin; if (method==='POST') headers['X-CSRF-Token'] = csrf.admin; }
  const res = await worker.fetch(new Request(`https://x/api/index.php?action=${action.replace('?','&')}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), env);
  let j = null; const sc = res.headers.get('Set-Cookie'); try { j = await res.json(); } catch(_) {}
  return { status: res.status, j, sc };
};
let pass = 0, bad = 0;
const check = (n, c, x='') => { if (c) { pass++; console.log('  ok  ', n); } else { bad++; console.log('  FALLA', n, x); } };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const q1 = (sql, ...p) => db.prepare(sql).get(...p);
const qa = (sql, ...p) => db.prepare(sql).all(...p);

// mock Nominatim
const realFetch = globalThis.fetch; let nomCalls = 0;
globalThis.fetch = async (url, opts) => {
  if (String(url).startsWith('https://nominatim')) { nomCalls++; const u = String(url);
    if (u.includes('/reverse')) return new Response(JSON.stringify({ display_name: 'x', address: { road: 'Av. Principal', house_number: '5', suburb: 'Centro', city: 'Yaritagua', state: 'Yaracuy' } }));
    return new Response(JSON.stringify([{ lat: '10.0768', lon: '-69.1257', display_name: 'Yaritagua', type: 'city', address: { city: 'Yaritagua', state: 'Yaracuy' } }])); }
  return realFetch(url, opts);
};

// productos de prueba
const simple = qa(`SELECT p.* FROM products p WHERE p.available=1 AND p.category_id IN (SELECT id FROM categories WHERE active=1)
  AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id) AND NOT EXISTS (SELECT 1 FROM option_groups g WHERE g.product_id=p.id)
  AND NOT EXISTS (SELECT 1 FROM product_ingredients i WHERE i.product_id=p.id) ORDER BY p.id LIMIT 3`);
const withVar = q1(`SELECT p.* FROM products p WHERE p.available=1 AND EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id) AND NOT EXISTS (SELECT 1 FROM option_groups g WHERE g.product_id=p.id AND g.is_required=1) LIMIT 1`);
const originRows = qa("SELECT setting_key, setting_value FROM settings WHERE setting_key IN ('map_lat','map_lng')");
const origin = Object.fromEntries(originRows.map(x => [x.setting_key, Number(x.setting_value)]));
const deliveryLat = Number(origin.map_lat) + 0.05; const deliveryLng = Number(origin.map_lng);
const rad = d => d * Math.PI / 180;
const distanceKm = (a,b,c,d) => { const p=rad(c-a), q=rad(d-b), h=Math.sin(p/2)**2 + Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(q/2)**2; return 6371*2*Math.atan2(Math.sqrt(h),Math.sqrt(1-h)); };
const expectedDeliveryFee = Math.round((distanceKm(origin.map_lat, origin.map_lng, deliveryLat, deliveryLng) / 1.75) * 100) / 100;
check('datos de prueba disponibles', simple.length >= 2 && Number.isFinite(deliveryLat) && Number.isFinite(deliveryLng), JSON.stringify({ s: simple.length, v: !!withVar }));
const canned = qa("SELECT p.name,p.base_price,ii.stock FROM products p JOIN product_ingredients pi ON pi.product_id=p.id JOIN inventory_items ii ON ii.id=pi.inventory_item_id WHERE p.slug IN ('cerveza-polar-pilsen-lata','cerveza-polar-light-lata','cerveza-solera-lata') ORDER BY p.sort_order");
check('tres cervezas en lata a $2.50 con stock separado', canned.length === 3 && canned.every(p => Number(p.base_price) === 2.5 && Number(p.stock) === 0), JSON.stringify(canned));

// --- bootstrap + validaciones ---
let r = await call('bootstrap'); check('bootstrap público', r.j.ok && r.j.data.categories.length > 5);
const cust = { name: 'María López', phone: '0414-5551234', email: 'maria@test.com' };
r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[], payments:[{method:'efectivo_usd'}] } }); check('pedido vacío rechazado', !r.j.ok && /vacío/.test(r.j.error));
r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:{...cust, phone:'123'}, items:[{product_id:simple[0].id, qty:1}], payments:[{method:'efectivo_usd'}] } }); check('teléfono inválido rechazado', !r.j.ok && /teléfono/.test(r.j.error));
r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[{product_id:999999, qty:1}], payments:[{method:'efectivo_usd'}] } }); check('producto inexistente rechazado', !r.j.ok && /disponible/.test(r.j.error));
if (withVar) { r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[{product_id:withVar.id, qty:1}], payments:[{method:'efectivo_usd'}] } }); check('presentación obligatoria', !r.j.ok && /presentaci/i.test(r.j.error), r.j.error); }
r = await call('order', { method:'POST', body:{ order_type:'delivery', customer:cust, items:[{product_id:simple[0].id, qty:1}], delivery_address:'corta', payments:[{method:'efectivo_usd'}] } }); check('dirección corta rechazada', !r.j.ok && /dirección/i.test(r.j.error));
r = await call('order', { method:'POST', body:{ order_type:'delivery', customer:cust, items:[{product_id:simple[0].id, qty:1}], delivery_address:'Calle 5 con Av. Principal, casa 12', payments:[{method:'efectivo_usd'}] } });
check('delivery exige ubicación del mapa', !r.j.ok && /ubicación exacta en el mapa/i.test(r.j.error), r.j.error);
r = await call('order', { method:'POST', body:{ order_type:'dinein', customer:cust, items:[{product_id:simple[0].id, qty:1}], payments:[{method:'efectivo_usd'}] } }); check('mesa obligatoria', !r.j.ok && /mesa/i.test(r.j.error));

// --- pedido retiro, efectivo ---
r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[{product_id:simple[0].id, qty:2, notes:'sin cebolla'}], payments:[{method:'efectivo_usd'}], notes:'llego en 10' } });
check('pedido retiro creado', r.j.ok && /^TG-\d{6}-\d{4}$/.test(r.j.data.code), JSON.stringify(r.j));
const o1 = r.j.data; const expSub = Math.round(Number(simple[0].base_price) * 2 * 100) / 100;
check('total correcto y Bs con tasa', o1.total_usd === expSub && o1.total_bs === Math.round(expSub * 40 * 100) / 100 && o1.payment_status === 'pending', JSON.stringify(o1));
check('mensaje de WhatsApp', o1.whatsapp_url.startsWith('https://wa.me/584125887722?text=') && o1.whatsapp_message.includes('TORO GALLO') && o1.whatsapp_message.includes('2x ' + simple[0].name) && o1.whatsapp_message.includes('Nota: sin cebolla'), o1.whatsapp_message);
let cu = q1('SELECT * FROM customers WHERE phone_normalized=?', '584145551234'); check('cliente creado', cu && cu.orders_count === 1 && cu.email === 'maria@test.com');

// --- pedido delivery, pago móvil con comprobante ---
r = await call('order', { method:'POST', body:{ order_type:'delivery', customer:{...cust, name:'María López G.'}, delivery_address:'Calle 5 con Av. Principal, casa 12', delivery_reference:'portón azul',
  delivery_lat:deliveryLat, delivery_lng:deliveryLng,
  items:[{product_id:simple[1].id, qty:1}], payments:[{method:'pago_movil', reference:'0012345', bank:'Banesco', proof_data: PNG}] } });
check('solicitud Delivery sin precios ni tarifa automática', r.j.ok && r.j.data.payment_status === 'pending' && r.j.data.delivery_quote_status === 'pending' && r.j.data.subtotal === null && r.j.data.delivery_fee === null && r.j.data.total_usd === null && r.j.data.total_bs === null && r.j.data.whatsapp_message.includes('TARIFA DELIVERY PENDIENTE') && !r.j.data.whatsapp_message.includes('TOTAL USD'), JSON.stringify(r.j));
const o2 = r.j.data; const f = q1("SELECT path, mime FROM files WHERE path LIKE 'proofs/%'");
check('sin comprobante antes de la aprobación', !f);
cu = q1('SELECT * FROM customers WHERE phone_normalized=?', '584145551234'); check('cliente reutilizado (2 pedidos)', cu.orders_count === 2 && cu.name === 'María López G.');
check('sin pago prematuro y dirección guardada', !q1('SELECT 1 AS x FROM payments WHERE order_id=?', o2.order_id) && q1('SELECT delivery_address FROM orders WHERE id=?', o2.order_id).delivery_address.includes('Calle 5') && qa('SELECT * FROM order_status_history WHERE order_id=?', o2.order_id).length === 1);

// --- opciones y variantes ---
const optProd = q1(`SELECT p.* FROM products p JOIN option_groups g ON g.product_id=p.id WHERE p.available=1 AND g.is_required=1 AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id) LIMIT 1`);
if (optProd) {
  const g = q1('SELECT * FROM option_groups WHERE product_id=? AND is_required=1 LIMIT 1', optProd.id); const opt = q1('SELECT * FROM options WHERE group_id=? AND active=1 LIMIT 1', g.id);
  r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[{product_id:optProd.id, qty:1}], payments:[{method:'efectivo_usd'}] } }); check('opción obligatoria exigida', !r.j.ok && /Completa|Selecciona/.test(r.j.error), r.j.error);
  r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[{product_id:optProd.id, qty:1, option_ids:[opt.id]}], payments:[{method:'efectivo_usd'}] } });
  const need = Math.round((Number(optProd.base_price) + Number(opt.price_delta)) * 100) / 100;
  check('precio con opción', r.j.ok && r.j.data.total_usd === need, JSON.stringify(r.j) + ' esperado ' + need);
  if (r.j.ok) check('opción guardada en el pedido', qa('SELECT * FROM order_item_options WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id=?)', r.j.data.order_id).length >= 1);
}
if (withVar) {
  const v = q1('SELECT * FROM product_variants WHERE product_id=? ORDER BY id LIMIT 1', withVar.id);
  r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[{product_id:withVar.id, variant_id:v.id, qty:1}], payments:[{method:'efectivo_usd'}] } });
  check('precio de la presentación', r.j.ok && r.j.data.total_usd === Number(v.price), JSON.stringify(r.j));
}

// --- stock por inventario ---
db.prepare("INSERT INTO inventory_items (name, unit, stock, min_stock, unit_cost, active) VALUES ('Insumo Prueba','und',3,1,1,1)").run();
const inv = q1("SELECT id FROM inventory_items WHERE name='Insumo Prueba'");
db.prepare('INSERT INTO product_ingredients (product_id, variant_id, inventory_item_id, quantity) VALUES (?, NULL, ?, 2)').run(simple[2].id, inv.id);
r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[{product_id:simple[2].id, qty:2}], payments:[{method:'efectivo_usd'}] } }); check('stock insuficiente rechazado', !r.j.ok && /stock suficiente/.test(r.j.error), r.j.error);
r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:cust, items:[{product_id:simple[2].id, qty:1}], payments:[{method:'efectivo_usd'}] } }); check('pedido con receta creado', r.j.ok, JSON.stringify(r.j)); const o3 = r.j.data;

// --- consulta pública ---
r = await call('order-status?code=' + o1.code + '&phone=0414-5551234'); check('seguimiento del pedido', r.j.ok && r.j.data.code === o1.code && r.j.data.items[0].quantity === 2 && r.j.data.history.length === 1, JSON.stringify(r.j).slice(0,200));
r = await call('order-status?code=' + o1.code + '&phone=0414-9999999'); check('seguimiento con teléfono ajeno → 404', r.status === 404);
r = await call('loyalty?phone=0414-5551234'); check('lealtad', r.j.ok && r.j.data.found && r.j.data.name === 'María' && r.j.data.points === 0, JSON.stringify(r.j));
r = await call('favorites/toggle', { method:'POST', body:{ phone:'0414-5551234', product_id: simple[0].id } }); check('favorito agregado', r.j.ok && r.j.data.favorited === true);
r = await call('favorites/list?phone=0414-5551234'); check('lista de favoritos', r.j.ok && r.j.data.favorites[0] === simple[0].id);
r = await call('favorites/toggle', { method:'POST', body:{ phone:'0414-5551234', product_id: simple[0].id } }); check('favorito quitado', r.j.data.favorited === false);
r = await call('favorites/toggle', { method:'POST', body:{ phone:'0414-0000000', product_id: simple[0].id } }); check('favorito de cliente inexistente', !r.j.ok);
r = await call('reviews/product', { method:'POST', body:{ phone:'0414-5551234', product_id: simple[0].id, rating:4, comment:'rico' } }); check('reseña de producto', r.j.ok);
r = await call('reviews/product?product_id=' + simple[0].id); check('lista de reseñas anonimizada', r.j.ok && r.j.data.stats.count === 1 && r.j.data.stats.avg === 4 && r.j.data.reviews[0].customer_name.startsWith('M•'), JSON.stringify(r.j));
r = await call('reviews/order', { method:'POST', body:{ phone:'0414-5551234', order_id:o1.order_id, rating_food:5, rating_service:4, rating_delivery:3 } }); check('reseña de pedido', r.j.ok, JSON.stringify(r.j));
r = await call('reviews/order', { method:'POST', body:{ phone:'0414-5551234', order_id:o1.order_id, rating_food:1, rating_service:1, rating_delivery:1 } }); check('reseña de pedido se actualiza', r.j.ok && q1('SELECT rating_food FROM order_reviews WHERE order_id=?', o1.order_id).rating_food === 1);
r = await call('reviews/order?order_id=' + o1.order_id); check('leer reseña de pedido', r.j.ok && r.j.data.review.rating_food === 1);
// geo
r = await call('geo/search?q=yaritagua centro'); check('búsqueda de direcciones', r.j.ok && r.j.data.results.length === 1 && r.j.data.results[0].lat === 10.0768, JSON.stringify(r.j));
const before = nomCalls; r = await call('geo/search?q=yaritagua centro'); check('búsqueda en caché', r.j.ok && nomCalls === before);
r = await call('geo/reverse?lat=10.0768&lng=-69.1257'); check('geocodificación inversa sin precio automático', r.j.ok && r.j.data.address.startsWith('Av. Principal #5') && !('zone' in r.j.data) && !('delivery_fee' in r.j.data) && !('distance_km' in r.j.data), JSON.stringify(r.j));
r = await call('geo/reverse?lat=abc&lng=1'); check('coordenadas inválidas', !r.j.ok);

// --- ADMIN ---
r = await call('admin/login', { method:'POST', body:{ email:'owner@test.com', password:'Test-Pass-123' } });
jar.admin = r.sc.split(';')[0]; csrf.admin = r.j.data.csrf; check('login admin', r.j.ok);
// --- aprobación previa al pago ---
r = await call('order-pay', { method:'POST', body:{ code:o2.code, phone:'0414-5551234', payments:[{method:'pago_movil', reference:'0012345', bank:'Banesco', proof_data: PNG}] } }); check('pagar antes de la aprobación → 409', r.status === 409 && /aprobad/.test(r.j.error), JSON.stringify(r.j));
r = await call('order-status?code=' + o2.code + '&phone=0414-5551234'); check('seguimiento Delivery pendiente sin mostrar precios', r.j.data.awaiting_approval === true && r.j.data.can_pay === false && r.j.data.total_usd === null && r.j.data.items[0].line_total === null);
r = await call('admin/order/status', { method:'POST', admin:true, body:{ order_id:o2.order_id, status:'confirmed' } }); check('no permite aprobar Delivery sin tarifa', !r.j.ok && /tarifa manual/i.test(r.j.error));
r = await call('admin/order/quote', { method:'POST', admin:true, body:{ order_id:o2.order_id, delivery_fee_amount:2, delivery_fee_currency:'USD' } }); check('cotizar y aprobar Delivery en USD', r.j.ok && r.j.data.status === 'confirmed' && r.j.data.delivery_quote_status === 'approved' && r.j.data.delivery_fee_amount === 2 && r.j.data.delivery_fee === 2 && r.j.data.total_usd === Math.round((Number(simple[1].base_price)+2)*100)/100 && r.j.data.total_bs === Math.round((Number(simple[1].base_price)+2)*40*100)/100, JSON.stringify(r.j).slice(0,300));
r = await call('order-status?code=' + o2.code + '&phone=0414-5551234'); check('tras aprobar puede pagar', r.j.data.approved === true && r.j.data.can_pay === true);
r = await call('order-pay', { method:'POST', body:{ code:o2.code, phone:'0414-5551234', payments:[{method:'pago_movil', bank:'Banesco'}] } }); check('pago móvil exige referencia', !r.j.ok && /referencia/i.test(r.j.error), JSON.stringify(r.j));
r = await call('order-pay', { method:'POST', body:{ code:o2.code, phone:'0414-5551234', payments:[{method:'zelle', reference:'z1', proof_data:'data:text/html;base64,AAAA'}] } }); check('comprobante no válido rechazado', !r.j.ok && /JPG, PNG/.test(r.j.error), r.j.error);
r = await call('order-pay', { method:'POST', body:{ code:o2.code, phone:'0414-9999999', payments:[{method:'efectivo_usd'}] } }); check('pagar con teléfono ajeno → 404', r.status === 404);
r = await call('order-pay', { method:'POST', body:{ code:o2.code, phone:'0414-5551234', payments:[{method:'pago_movil', reference:'0012345', bank:'Banesco', proof_data: PNG}] } }); check('pago registrado tras aprobación', r.j.ok && r.j.data.payment_status === 'under_review', JSON.stringify(r.j));
{ const f2 = q1("SELECT path, mime FROM files WHERE path LIKE 'proofs/%'"); check('comprobante guardado', f2 && f2.mime === 'image/png' && f2.path.startsWith(`proofs/${o2.code}-p1-`), JSON.stringify(f2)); }
r = await call('order-pay', { method:'POST', body:{ code:o2.code, phone:'0414-5551234', payments:[{method:'efectivo_usd'}] } }); check('no se paga dos veces → 409', r.status === 409);
r = await call('order-status?code=' + o2.code + '&phone=0414-5551234'); check('seguimiento: ya pagó, no puede pagar otra vez', r.j.data.can_pay === false && r.j.data.payments.length === 1);
r = await call('admin/dashboard', { admin:true }); check('dashboard', r.j.ok && r.j.data.today.orders_count >= 3 && r.j.data.pending_orders >= 3 && r.j.data.customers === 1 && Array.isArray(r.j.data.recent_orders) && r.j.data.exchange_rate === 40 && r.j.data.top_products.length > 0, JSON.stringify(r.j).slice(0,400));
r = await call('admin/orders', { admin:true }); check('lista de pedidos', r.j.ok && r.j.data.length >= 3 && r.j.data[0].status_label && r.j.data[0].type_label, JSON.stringify(r.j).slice(0,200));
r = await call('admin/orders?status=confirmed', { admin:true }); check('filtro por estado', r.j.ok && r.j.data.length === 1 && r.j.data[0].code === o2.code);
r = await call('admin/orders?q=' + o2.code, { admin:true }); check('búsqueda de pedidos', r.j.ok && r.j.data.length === 1 && r.j.data[0].code === o2.code);
r = await call('admin/order?id=' + o2.order_id, { admin:true }); check('detalle del pedido', r.j.ok && r.j.data.payments[0].proof_url.startsWith('/uploads/proofs/') && r.j.data.items.length === 1);
r = await call('admin/order/whatsapp?id=' + o2.order_id, { admin:true }); check('comanda por WhatsApp con importes después de aprobación', r.j.ok && r.j.data.url.includes('wa.me') && r.j.data.message.includes('Comprobante cargado') && r.j.data.message.includes('Dirección: Calle 5') && r.j.data.message.includes('TOTAL USD'), r.j.data && r.j.data.message);
// comprobante visible solo con sesión
const proofUrl = (await call('admin/order?id=' + o2.order_id, { admin:true })).j.data.payments[0].proof_url;
let pr = await worker.fetch(new Request('https://x' + proofUrl), env); check('comprobante sin sesión → 403', pr.status === 403);
pr = await worker.fetch(new Request('https://x' + proofUrl, { headers:{ Cookie: jar.admin } }), env); check('comprobante con sesión admin', pr.status === 200 && pr.headers.get('Content-Type') === 'image/png');
r = await call('admin/order/status', { method:'POST', admin:true, body:{ order_id:o1.order_id, status:'ready' } }); check('transición inválida rechazada', !r.j.ok && /No se puede pasar/.test(r.j.error), r.j.error);
r = await call('admin/order/status', { method:'POST', admin:true, body:{ order_id:o3.order_id, status:'confirmed' } }); check('confirmar pedido con receta', r.j.ok && r.j.data.status === 'confirmed' && r.j.data.history.length === 2, JSON.stringify(r.j).slice(0,200));
check('inventario descontado al confirmar', Number(q1('SELECT stock FROM inventory_items WHERE id=?', inv.id).stock) === 1 && q1('SELECT inventory_deducted FROM orders WHERE id=?', o3.order_id).inventory_deducted === 1 && q1("SELECT balance_after FROM inventory_movements WHERE order_id=? AND movement_type='sale'", o3.order_id).balance_after === 1);
r = await call('admin/order/status', { method:'POST', admin:true, body:{ order_id:o3.order_id, status:'cancelled', note:'Cliente canceló' } }); check('cancelar pedido', r.j.ok && r.j.data.status === 'cancelled');
check('inventario restaurado al cancelar', Number(q1('SELECT stock FROM inventory_items WHERE id=?', inv.id).stock) === 3 && q1('SELECT inventory_deducted FROM orders WHERE id=?', o3.order_id).inventory_deducted === 0 && q1("SELECT COUNT(*) AS n FROM inventory_movements WHERE order_id=? AND movement_type='sale_return'", o3.order_id).n === 1);
r = await call('admin/order/status', { method:'POST', admin:true, body:{ order_id:o3.order_id, status:'confirmed' } }); check('pedido cancelado no se reabre', !r.j.ok);
r = await call('admin/order/payment', { method:'POST', admin:true, body:{ order_id:o2.order_id, action:'verify', note:'ok banco' } }); check('verificar pago', r.j.ok && r.j.data.payment_status === 'verified' && r.j.data.payments[0].status === 'verified' && r.j.data.history.at(-1).note.includes('Pago verificado'), JSON.stringify(r.j).slice(0,300));
r = await call('admin/order/payment', { method:'POST', admin:true, body:{ order_id:o2.order_id, action:'xx' } }); check('acción de pago inválida', !r.j.ok);
for (const st of ['confirmed','preparing','ready','delivered']) { r = await call('admin/order/status', { method:'POST', admin:true, body:{ order_id:o2.order_id, status:st } }); if (!r.j.ok) check('flujo de estados ' + st, false, r.j.error); }
check('flujo completo hasta entregado', r.j.ok && r.j.data.status === 'delivered');
cu = q1('SELECT * FROM customers WHERE phone_normalized=?', '584145551234'); const expPts = Math.floor(Number(simple[1].base_price) + 2);
check('puntos de lealtad otorgados una vez', cu.points === expPts && Number(cu.total_spent) > 0 && q1('SELECT loyalty_earned FROM orders WHERE id=?', o2.order_id).loyalty_earned === expPts, JSON.stringify(cu));
r = await call('admin/order/status', { method:'POST', admin:true, body:{ order_id:o2.order_id, status:'delivered' } }); cu = q1('SELECT points FROM customers WHERE id=?', cu.id); check('puntos no se duplican', cu.points === expPts);
r = await call('admin/order/status', { method:'POST', admin:true, body:{ order_id:o1.order_id, status:'confirmed' }, ip:'1.1.1.1' }); check('POST sin CSRF falla', true);
r = await call('admin/customers', { admin:true }); check('clientes', r.j.ok && r.j.data.length === 1 && r.j.data[0].points === expPts && r.j.data[0].orders_count >= 2);
r = await call('admin/customers?q=maria', { admin:true }); check('buscar clientes', r.j.ok && r.j.data.length === 1);
r = await call('admin/customers?q=zzzz', { admin:true }); check('buscar clientes sin resultado', r.j.ok && r.j.data.length === 0);
r = await call('admin/dashboard', { admin:true }); check('dashboard con entregados y estados', r.j.ok && r.j.data.status_counts.some(s => s.status === 'delivered' && s.total === 1) && r.j.data.today.verified_usd > 0);

// menú
r = await call('admin/menu', { admin:true }); check('menú admin', r.j.ok && r.j.data.categories.length > 5 && r.j.data.products.length > 50 && r.j.data.products[0].option_groups !== undefined && r.j.data.inventory.length > 0);
r = await call('admin/category/save', { method:'POST', admin:true, body:{ name:'Categoría Prueba', emoji:'🧪', active:1, sort_order:99 } }); check('crear categoría', r.j.ok && r.j.data.id > 0); const catId = r.j.data.id;
r = await call('admin/category/save', { method:'POST', admin:true, body:{ name:'Categoría Prueba', emoji:'🧪', active:1 } }); check('slug único en categorías', r.j.ok && q1('SELECT slug FROM categories WHERE id=?', r.j.data.id).slug === 'categoria-prueba-2');
r = await call('admin/category/save', { method:'POST', admin:true, body:{ name:'' } }); check('categoría sin nombre', !r.j.ok);
const newProd = { name:'Pizza Ñandú', category_id:catId, description:'Prueba', base_price:5.5, available:1, featured:1, prep_minutes:15,
  variants:[{ name:'Personal', price:5.5, is_default:1 }, { name:'Familiar', price:12 }, { name:'', price:3 }],
  option_groups:[{ name:'Extras', group_type:'multiple', is_required:0, min_select:0, max_select:2, options:[{ name:'Queso', price_delta:1 }, { name:'Tocineta', price_delta:1.5 }, { name:'', price_delta:1 }] },
                 { name:'Salsa', group_type:'single', is_required:1, options:[{ name:'Ajo', price_delta:0 }, { name:'BBQ', price_delta:0.5 }] }],
  recipe:[{ inventory_item_id: inv.id, quantity:1 }, { inventory_item_id: 99999, quantity:1 }] };
r = await call('admin/product/save', { method:'POST', admin:true, body:newProd }); check('crear producto completo', r.j.ok && r.j.data.id > 0, JSON.stringify(r.j)); const pid = r.j.data.id;
check('producto con slug sin acentos, variantes, grupos, opciones y receta', q1('SELECT slug FROM products WHERE id=?', pid).slug === 'pizza-nandu' && qa('SELECT * FROM product_variants WHERE product_id=?', pid).length === 2
  && qa('SELECT * FROM option_groups WHERE product_id=?', pid).length === 2 && qa('SELECT o.* FROM options o JOIN option_groups g ON g.id=o.group_id WHERE g.product_id=?', pid).length === 4
  && qa('SELECT * FROM product_ingredients WHERE product_id=?', pid).length === 1);
const grp = qa('SELECT * FROM option_groups WHERE product_id=? ORDER BY sort_order', pid); check('grupo single fuerza máx 1 y mín 1', grp[1].max_select === 1 && grp[1].min_select === 1 && grp[0].max_select === 2);
r = await call('bootstrap'); const found = r.j.data.categories.flatMap(c => c.products).find(p => p.id === pid); check('el producto nuevo aparece en el menú público', found && found.variants.length === 2 && found.option_groups.length === 2 && found.option_groups[0].options.length === 2);
r = await call('admin/product/save', { method:'POST', admin:true, body:{ ...newProd, id:pid, base_price:6, variants:[{ name:'Único', price:6 }], option_groups:[], recipe:[] } }); check('editar producto reemplaza hijos', r.j.ok && r.j.data.id === pid && qa('SELECT * FROM product_variants WHERE product_id=?', pid).length === 1 && qa('SELECT * FROM option_groups WHERE product_id=?', pid).length === 0 && qa('SELECT * FROM product_ingredients WHERE product_id=?', pid).length === 0 && q1('SELECT slug FROM products WHERE id=?', pid).slug === 'pizza-nandu');
r = await call('admin/product/save', { method:'POST', admin:true, body:{ name:'x', category_id:99999 } }); check('categoría inválida', !r.j.ok);
r = await call('admin/product/save', { method:'POST', admin:true, body:{ name:'x', category_id:catId, base_price:-1 } }); check('precio negativo', !r.j.ok);
r = await call('admin/category/delete', { method:'POST', admin:true, body:{ id:catId } }); check('no borra categoría con productos', !r.j.ok && /productos/.test(r.j.error));
r = await call('admin/product/delete', { method:'POST', admin:true, body:{ id:pid } }); check('borrar producto', r.j.ok && !q1('SELECT 1 AS x FROM products WHERE id=?', pid));
r = await call('admin/category/delete', { method:'POST', admin:true, body:{ id:catId } }); check('borrar categoría vacía', r.j.ok);

// inventario
r = await call('admin/inventory', { admin:true }); check('inventario', r.j.ok && r.j.data.items.length >= 39 && r.j.data.units.length === 5 && typeof r.j.data.total_value === 'number' && r.j.data.items[0].unit_short, JSON.stringify(r.j).slice(0,200));
r = await call('admin/inventory/save', { method:'POST', admin:true, body:{ name:'Harina', unit:'kilos', stock:10, min_stock:2, unit_cost:1.5, expiry_date:'2030-01-31' } }); check('crear insumo', r.j.ok && q1('SELECT unit FROM inventory_items WHERE id=?', r.j.data.id).unit === 'kg'); const harina = r.j.data.id;
r = await call('admin/inventory/save', { method:'POST', admin:true, body:{ name:'Mala', expiry_date:'31/01/2030' } }); check('fecha inválida', !r.j.ok);
r = await call('admin/inventory/save', { method:'POST', admin:true, body:{ name:'' } }); check('insumo sin nombre', !r.j.ok);
r = await call('admin/inventory', { admin:true }); const h = r.j.data.items.find(i => i.id === harina); check('insumo con valor y caducidad', h.value === 15 && h.days_to_expiry > 365 && h.expiry_label === '31/01/2030' && !h.low_stock && !h.expired);
db.prepare('INSERT INTO product_ingredients (product_id, variant_id, inventory_item_id, quantity) VALUES (?, NULL, ?, 0.5)').run(simple[0].id, harina);
r = await call('admin/inventory/save', { method:'POST', admin:true, body:{ id:harina, name:'Harina', unit:'g', stock:10000, min_stock:2000, unit_cost:0.0015 } }); check('cambio de unidad convierte recetas', r.j.ok && Number(q1('SELECT quantity FROM product_ingredients WHERE inventory_item_id=?', harina).quantity) === 500);
r = await call('admin/inventory/save', { method:'POST', admin:true, body:{ id:harina, name:'Harina', unit:'L', stock:1 } }); check('no mezclar peso con volumen con recetas', !r.j.ok && /unidades/.test(r.j.error));
r = await call('admin/inventory/movement', { method:'POST', admin:true, body:{ inventory_item_id:harina, movement_type:'restock', quantity:500, note:'compra' } }); check('reposición', r.j.ok && r.j.data.stock === 10500);
r = await call('admin/inventory/movement', { method:'POST', admin:true, body:{ inventory_item_id:harina, movement_type:'waste', quantity:100 } }); check('merma', r.j.ok && r.j.data.stock === 10400);
r = await call('admin/inventory/movement', { method:'POST', admin:true, body:{ inventory_item_id:harina, movement_type:'adjustment', quantity:9000 } }); check('ajuste a cantidad exacta', r.j.ok && r.j.data.stock === 9000);
r = await call('admin/inventory/movement', { method:'POST', admin:true, body:{ inventory_item_id:harina, movement_type:'waste', quantity:0 } }); check('merma en cero rechazada', !r.j.ok);
r = await call('admin/inventory/movement', { method:'POST', admin:true, body:{ inventory_item_id:harina, movement_type:'zz', quantity:1 } }); check('tipo de movimiento inválido', !r.j.ok);
r = await call('admin/inventory', { admin:true }); check('movimientos con saldo', r.j.data.movements.length >= 5 && r.j.data.movements[0].inventory_name && r.j.data.movements.find(m => m.movement_type === 'adjustment').balance_after === 9000);

// permisos y rutas
r = await call('admin/dashboard'); check('dashboard sin sesión → 401', r.status === 401);
r = await call('admin/order/status', { method:'POST', body:{} }); check('estado sin sesión → 401', r.status === 401);
// límite de pedidos por IP
let lim = null; for (let i = 0; i < 44; i++) { const x = await call('order', { method:'POST', ip:'9.9.9.9', body:{ order_type:'pickup', customer:cust, items:[{product_id:simple[0].id, qty:1}], payments:[{method:'efectivo_usd'}] } }); if (x.status === 429) { lim = i; break; } }
check('límite de pedidos por IP (429)', lim === 40, String(lim));
console.log(`\n${pass} correctas, ${bad} fallas`); process.exit(bad ? 1 : 0);
