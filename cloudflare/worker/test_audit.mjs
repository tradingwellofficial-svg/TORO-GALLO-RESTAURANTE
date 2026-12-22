import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import crypto from 'node:crypto';
import worker from './src/index.js';
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for (const f of ['0001_schema','0002_seed','0003_auth','0004_files','0005_columns','0006_geo_cache']) db.exec(fs.readFileSync(`../migrations/${f}.sql`,'utf8'));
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

const raw = async (action, bodyText, { method='POST', ip='7.7.7.7', ct='application/json' } = {}) => {
  const res = await worker.fetch(new Request(`https://x/api/index.php?action=${action}`, { method, headers: { 'Content-Type': ct, 'CF-Connecting-IP': ip }, body: method==='GET' ? undefined : bodyText }), env);
  const txt = await res.text(); let j = null; try { j = JSON.parse(txt); } catch (_) {}
  return { status: res.status, j, txt };
};
const simple = qa(`SELECT p.* FROM products p WHERE p.available=1 AND p.category_id IN (SELECT id FROM categories WHERE active=1) AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id) AND NOT EXISTS (SELECT 1 FROM option_groups g WHERE g.product_id=p.id) AND NOT EXISTS (SELECT 1 FROM product_ingredients i WHERE i.product_id=p.id) ORDER BY p.id LIMIT 4`);
const zone = q1('SELECT * FROM delivery_zones WHERE active=1 ORDER BY id LIMIT 1');
check('datos de prueba', simple.length >= 4 && zone, String(simple.length));
const unit = Number(simple[0].base_price);
const mk = (o={}) => ({ order_type:'pickup', customer:{ name:'Auditoría Test', phone:'0414-5550000', cedula:'', email:'' }, items:[], payments:[{ method:'efectivo_usd', account_id:null, amount_usd:0, reference:'', bank:'', phone:'', cedula:'', proof_data:null }], delivery_zone_id:null, delivery_address:'', delivery_reference:'', delivery_lat:null, delivery_lng:null, requested_time:'', dinein_table:'', dinein_guests:null, notes:'', ...o });
const item = (p, extra={}) => ({ product_id:p.id, variant_id:null, qty:1, option_ids:[], notes:'', ...extra });
let n = 0; const IP = () => `10.${Math.floor(n/200)}.0.${(n++%200)+1}`;
const ord = (o, ip) => raw('order', JSON.stringify(o), { ip: ip || IP() });
const bad4 = (x) => x.status>=400 && x.status<500 && x.j && x.j.ok===false;
let r;
r = await ord(mk({ items:[item(simple[0],{qty:2})] })); check('payload exacto cliente: retiro', r.status===200 && r.j.ok, r.txt.slice(0,200));
r = await ord(mk({ order_type:'delivery', items:[item(simple[0])], delivery_zone_id: zone.id, delivery_address:'Av. Principal, casa 5, Yaritagua', delivery_lat:10.0786, delivery_lng:-69.1257 })); check('payload exacto cliente: delivery con GPS', r.status===200 && r.j.ok, r.txt.slice(0,200));
r = await ord(mk({ order_type:'dinein', items:[item(simple[0])], dinein_table:'Mesa 4', dinein_guests:3 })); check('payload exacto cliente: mesa', r.status===200 && r.j.ok, r.txt.slice(0,200));
for (const [name, body, ct] of [['vacío',''],['null','null'],['array','[]'],['string','"hola"'],['número','5'],['json roto','{"order_type":'],['texto plano','hola','text/plain'],['objeto vacío','{}']]) {
  const x = await raw('order', body, { ip: IP(), ct: ct || 'application/json' }); check(`cuerpo ${name} → 4xx JSON`, bad4(x), x.status+' '+x.txt.slice(0,120));
}
for (const [name, items] of [['null',[null]],['número',[5]],['string',['x']],['array',[[]]],['sin id',[{qty:1}]],['id texto',[{product_id:'abc',qty:1}]],['id negativo',[{product_id:-1,qty:1}]],['id 0',[{product_id:0,qty:1}]]]) {
  const x = await ord(mk({ items })); check(`items ${name} → 4xx JSON`, bad4(x), x.status+' '+x.txt.slice(0,120));
}
for (const [v, mult] of [[0,1],[-5,1],[1.7,1],['3',3],['abc',1],[1e9,30],[null,1]]) {
  const x = await ord(mk({ items:[item(simple[0],{qty:v})] })); check(`cantidad ${JSON.stringify(v)} (mult ${mult})`, x.status===200 && x.j.ok && Math.abs(x.j.data.subtotal - unit*mult) < 0.01, x.status+' '+x.txt.slice(0,120)+' got '+(x.j&&x.j.data&&x.j.data.subtotal));
}
r = await ord(mk({ items: Array.from({length:41},()=>item(simple[0])) })); check('41 líneas rechazado', bad4(r));
r = await ord(mk({ items: Array.from({length:40},()=>item(simple[0])) })); check('40 líneas aceptado', r.j && r.j.ok, r.txt.slice(0,150));
r = await ord(mk({ items:[item(simple[0]), item(simple[0]), item(simple[1])] })); check('mismo producto en 2 líneas suma bien', r.j.ok && Math.abs(r.j.data.subtotal - (2*unit+Number(simple[1].base_price)))<0.01, r.txt.slice(0,150));
const evil = '<script>alert(1)</script>\'; DROP TABLE orders;-- 🍕';
r = await ord(mk({ customer:{ name: evil, phone:'0414-5550001', cedula:'V-1', email:'' }, items:[item(simple[0],{ notes: evil.repeat(50) })], notes:'x'.repeat(20000) })); check('texto hostil/largo aceptado', r.j && r.j.ok, r.txt.slice(0,150));
if (r.j && r.j.ok) { const o = q1('SELECT customer_name, notes FROM orders WHERE id=?', r.j.data.order_id); check('nombre literal y notas truncadas', o.customer_name === evil && o.notes.length <= 800, String(o.notes.length)); }
check('tabla orders intacta', q1("SELECT COUNT(*) n FROM sqlite_master WHERE name='orders'").n===1);
check('nombre 1 letra rechazado', bad4(await ord(mk({ customer:{ name:'A', phone:'0414-5550002' }, items:[item(simple[0])] }))));
check('teléfono con letras rechazado', bad4(await ord(mk({ customer:{ name:'Ana Pérez', phone:'abcdefghijk' }, items:[item(simple[0])] }))));
check('correo inválido rechazado', bad4(await ord(mk({ customer:{ name:'Ana Pérez', phone:'0414-5550003', email:'no-es-correo' }, items:[item(simple[0])] }))));
const fmts = ['0414-5551111','04145551111','+58 414 555 1111','+584145551111','584145551111','(0414) 555-1111','414-555-1111','4145551111'];
const codes = [];
for (const f of fmts) { const x = await ord(mk({ customer:{ name:'Formato Tel', phone:f }, items:[item(simple[0])] })); if (x.j && x.j.ok) codes.push([f, x.j.data.code]); else check(`teléfono ${f} aceptado`, false, x.txt.slice(0,100)); }
check('8 formatos de teléfono aceptados', codes.length===8, String(codes.length));
check('todos los formatos = 1 cliente', q1("SELECT COUNT(*) n FROM customers WHERE name='Formato Tel'").n===1, String(q1("SELECT COUNT(*) n FROM customers WHERE name='Formato Tel'").n));
let okT = 0; for (const [, c] of codes) for (const g of ['0414-5551111','+58 414 5551111','584145551111']) { const x = await raw(`order-status&code=${c}&phone=${encodeURIComponent(g)}`, null, { method:'GET', ip: IP() }); if (x.j && x.j.ok) okT++; }
check('seguimiento con cualquier formato', okT === codes.length*3, `${okT}/${codes.length*3}`);
let x = await raw(`order-status&code=${codes[0][1].toLowerCase()}&phone=04145551111`, null, { method:'GET', ip: IP() }); check('código en minúsculas funciona', x.j && x.j.ok, x.txt.slice(0,100));
x = await raw(`order-status&code=${codes[0][1]}&phone=0414555`, null, { method:'GET', ip: IP() }); check('seguimiento con teléfono corto rechazado', x.j && !x.j.ok);
x = await raw(`order-status&code=${codes[0][1]}&phone=04149999999`, null, { method:'GET', ip: IP() }); check('seguimiento con teléfono ajeno rechazado', x.j && !x.j.ok);
check('zona inexistente rechazada', bad4(await ord(mk({ order_type:'delivery', items:[item(simple[0])], delivery_zone_id: 99999, delivery_address:'Calle larga 123' }))));
check('dirección corta rechazada', bad4(await ord(mk({ order_type:'delivery', items:[item(simple[0])], delivery_zone_id: zone.id, delivery_address:'corta' }))));
r = await ord(mk({ order_type:'delivery', items:[item(simple[0])], delivery_zone_id: zone.id, delivery_address:'Calle larga 123', delivery_lat:'abc', delivery_lng:'x' })); check('GPS inválido se ignora', r.j && r.j.ok, r.txt.slice(0,150));
r = await ord(mk({ order_type:'delivery', items:[item(simple[0])], delivery_zone_id: zone.id, delivery_address:'Calle larga 123', delivery_lat:0, delivery_lng:0 })); check('GPS 0,0 se ignora', r.j && r.j.ok, r.txt.slice(0,150));
db.prepare("UPDATE settings SET setting_value='0' WHERE setting_key='delivery_enabled'").run();
r = await ord(mk({ order_type:'delivery', items:[item(simple[0])], delivery_zone_id: zone.id, delivery_address:'Calle larga 123' })); check('delivery apagado rechazado', bad4(r) && /Delivery/.test(r.j.error));
db.prepare("UPDATE settings SET setting_value='1' WHERE setting_key='delivery_enabled'").run();
db.prepare("UPDATE settings SET setting_value='0' WHERE setting_key='payment_cash_enabled'").run();
r = await ord(mk({ items:[item(simple[0])] })); check('método apagado rechazado', bad4(r), r.txt.slice(0,120));
db.prepare("UPDATE settings SET setting_value='1' WHERE setting_key='payment_cash_enabled'").run();
check('sin método de pago rechazado', bad4(await ord(mk({ items:[item(simple[0])], payments:[] }))));
check('método desconocido rechazado', bad4(await ord(mk({ items:[item(simple[0])], payments:[{method:'bitcoin'}] }))));
db.prepare('UPDATE products SET available=0 WHERE id=?').run(simple[2].id);
r = await ord(mk({ items:[item(simple[2])] })); check('producto agotado rechazado', bad4(r) && /disponible/.test(r.j.error), r.txt.slice(0,120));
db.prepare('UPDATE products SET available=1 WHERE id=?').run(simple[2].id);
db.prepare('UPDATE categories SET active=0 WHERE id=?').run(simple[3].category_id);
check('categoría inactiva rechazada', bad4(await ord(mk({ items:[item(simple[3])] }))));
db.prepare('UPDATE categories SET active=1 WHERE id=?').run(simple[3].category_id);
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAAP/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
r = await ord(mk({ items:[item(simple[0])], payments:[{ method:'zelle', amount_usd:unit, reference:'Z1', proof_data: JPG }] })); check('comprobante JPG válido', r.j && r.j.ok, r.txt.slice(0,150));
r = await ord(mk({ items:[item(simple[0])], payments:[{ method:'zelle', amount_usd:unit, reference:'Z1', proof_data: 'data:image/png;base64,'+'A'.repeat(2000000) }] })); check('comprobante gigante rechazado', bad4(r), r.txt.slice(0,150));
check('comprobante basura rechazado', bad4(await ord(mk({ items:[item(simple[0])], payments:[{ method:'zelle', amount_usd:unit, reference:'Z1', proof_data:'basura' }] }))));
const tot = unit*2;
r = await ord(mk({ items:[item(simple[0],{qty:2})], payments:[{ method:'efectivo_usd', amount_usd:+(tot-1).toFixed(2) }, { method:'zelle', amount_usd:1, reference:'ZZ1' }] })); check('pago mixto válido', r.j && r.j.ok, r.txt.slice(0,150));
r = await ord(mk({ items:[item(simple[0],{qty:2})], payments:[{ method:'efectivo_usd', amount_usd:1 }, { method:'zelle', amount_usd:1, reference:'ZZ1' }] })); check('pago mixto que no suma rechazado', bad4(r), r.txt.slice(0,150));
x = await raw('no-existe', null, { method:'GET', ip: IP() }); check('acción desconocida → 404', x.status===404 && x.j && x.j.ok===false, x.status+' '+x.txt.slice(0,150));
x = await raw('order', null, { method:'GET', ip: IP() }); check('GET order no crea nada', x.status>=400 && x.status<500, String(x.status));
const dump = JSON.stringify((await call('bootstrap')).j.data);
check('bootstrap sin secretos', !/password|pbkdf2|secret/i.test(dump), (dump.match(/password|pbkdf2|secret/i)||[''])[0]);
for (const a of ['admin/dashboard','admin/orders','admin/menu','admin/inventory','admin/customers','admin/settings','admin/users']) { const y = await raw(a, null, { method:'GET', ip: IP() }); check(`${a} sin sesión → 401`, y.status===401, String(y.status)); }
for (const a of ['admin/order/status','admin/product/save','admin/user/save','admin/settings/save','admin/rate/refresh']) { const y = await raw(a, '{}', { ip: IP() }); check(`${a} POST sin sesión → 401`, y.status===401, String(y.status)); }
r = await call('admin/login', { method:'POST', body:{ email:'owner@test.com', password:'Test-Pass-123' } }); jar.admin = r.sc.split(';')[0]; csrf.admin = r.j.data.csrf;
let y = await worker.fetch(new Request('https://x/api/index.php?action=admin/dashboard', { headers:{ Cookie: jar.admin.slice(0,-3)+'abc' } }), env); check('cookie manipulada → 401', y.status===401, String(y.status));
y = await worker.fetch(new Request('https://x/api/index.php?action=admin/rate/refresh', { method:'POST', headers:{ Cookie: jar.admin, 'Content-Type':'application/json' }, body:'{}' }), env); check('POST sin CSRF rechazado', y.status===403 || y.status===419, String(y.status));
const dots = '..' + '/' + '..' + '/';
y = await worker.fetch(new Request('https://x/uploads/proofs/' + dots + 'secret.txt'), env); check('path traversal bloqueado', y.status>=400, String(y.status));
y = await worker.fetch(new Request('https://x/uploads/proofs/x.png'), env); check('upload sin sesión 401/403/404', [401,403,404].includes(y.status), String(y.status));
let lock = null; for (let i=0;i<12;i++){ const z = await call('admin/login',{method:'POST',body:{email:'owner@test.com',password:'mala'+i},ip:'55.5.5.5'}); if(z.status===429){lock=i;break;} } check('bloqueo por intentos fallidos', lock!==null && lock<=8, String(lock));
const par = await Promise.all(Array.from({length:15},(_,i)=>ord(mk({ customer:{name:'Paralelo '+i, phone:'0414-55599'+String(10+i)}, items:[item(simple[0])] }))));
const okc = par.filter(p=>p.j&&p.j.ok); check('15 pedidos simultáneos', okc.length===15, okc.length+'/15 '+((par.find(p=>!(p.j&&p.j.ok))||{}).txt||''));
check('códigos únicos', new Set(okc.map(p=>p.j.data.code)).size===okc.length);
let blocked = -1; for (let i=0;i<30;i++){ const z = await raw('order', JSON.stringify(mk({ customer:{name:'Cgnat '+i, phone:'0414-5558'+String(100+i)}, items:[item(simple[0])] })), { ip:'99.9.9.9' }); if (z.status===429) { blocked = i; break; } }
check('misma IP admite ≥25 pedidos en 10 min', blocked===-1, 'bloqueó en el #'+blocked);
console.log(pass+' ok, '+bad+' fallas'); process.exit(bad?1:0);
