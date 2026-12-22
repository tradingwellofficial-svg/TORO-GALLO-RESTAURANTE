
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import worker from './src/index.js';
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for (const f of ['0001_schema','0002_seed','0003_auth','0004_files','0005_columns']) db.exec(fs.readFileSync(`../migrations/${f}.sql`,'utf8'));
db.prepare("INSERT INTO admin_users (name,email,password_hash,role,permissions,active) VALUES ('Dueño','owner@test.com',?, 'owner', NULL, 1)").run(process.env.TEST_HASH);
const stmt = (sql, params=[]) => ({
  bind(...p){ return stmt(sql, p); },
  async all(){ return { results: db.prepare(sql).all(...params).map(r=>({...r})) }; },
  async first(){ const r = db.prepare(sql).get(...params); return r ? {...r} : null; },
  async run(){ const r = db.prepare(sql).run(...params); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; },
  _exec(){ return db.prepare(sql).all(...params).map(r=>({...r})); },
});
const DB = { prepare: sql => stmt(sql), async batch(list){ db.exec('BEGIN'); try { const out=[]; for (const s of list) out.push({ results: s._exec() }); db.exec('COMMIT'); return out; } catch(e){ db.exec('ROLLBACK'); throw e; } } };
const env = { DB };
const jar = { admin:'', driver:'' }; const csrf = { admin:'', driver:'' };
const call = async (who, action, { method='GET', body, withCsrf=true, noCookie=false } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (!noCookie && jar[who]) headers.Cookie = jar[who];
  if (withCsrf && csrf[who] && method==='POST') headers['X-CSRF-Token'] = csrf[who];
  const res = await worker.fetch(new Request(`https://x/api/index.php?action=${action}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), env);
  const sc = res.headers.get('Set-Cookie'); let j = null; try { j = await res.json(); } catch(_) {}
  return { status: res.status, j, sc };
};
let pass = 0, bad = 0;
const check = (n, c, x='') => { if (c) { pass++; console.log('  ok  ', n); } else { bad++; console.log('  FALLA', n, x); } };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

// --- admin ---
let r = await call('admin','admin/login',{method:'POST',body:{email:'owner@test.com',password:'Test-Pass-123'}});
jar.admin = r.sc.split(';')[0]; csrf.admin = r.j.data.csrf;
// --- registro ---
const reg = { name:'Juan Pérez', email:'Juan@Test.com', password:'ClaveRepartidor1', document_id:'V-12345678', phone:'0414-1234567', vehicle_type:'moto', vehicle_plate:'ab123cd', photo_data:PNG, document_photo_data:PNG };
r = await call('driver','driver/register',{method:'POST',body:{...reg,name:'Jo'}}); check('registro: nombre corto rechazado', !r.j.ok);
r = await call('driver','driver/register',{method:'POST',body:{...reg,photo_data:'data:text/html;base64,AAAA'}}); check('registro: foto no imagen rechazada', !r.j.ok && /JPG, PNG/.test(r.j.error));
r = await call('driver','driver/register',{method:'POST',body:reg}); check('registro correcto (pendiente)', r.j.ok && r.j.data.pending === true, JSON.stringify(r.j));
r = await call('driver','driver/register',{method:'POST',body:reg}); check('registro: correo duplicado', !r.j.ok && /Ya existe/.test(r.j.error));
r = await call('driver','driver/login',{method:'POST',body:{email:'juan@test.com',password:'ClaveRepartidor1'}}); check('login sin aprobar → 403', r.status === 403);
r = await call('driver','driver/login',{method:'POST',body:{email:'juan@test.com',password:'mala'}}); check('login con clave mala → 401', r.status === 401);
// --- admin aprueba ---
r = await call('admin','admin/drivers'); const d0 = r.j.data.drivers[0];
check('admin ve repartidor pendiente con fotos', r.j.data.stats.pending === 1 && d0.photo_url?.startsWith('/uploads/drivers/') && d0.document_photo_url && d0.vehicle_plate === 'AB123CD', JSON.stringify(r.j.data.stats));
const driverId = d0.id;
r = await call('admin','admin/driver/save',{method:'POST',body:{ id:driverId, name:d0.name, email:d0.email, document_id:d0.document_id, phone:d0.phone, vehicle_type:'moto', vehicle_plate:'AB123CD', availability:'available', active:1 }}); check('admin activa al repartidor', r.j.ok, JSON.stringify(r.j));
// --- fotos protegidas ---
const photoUrl = d0.photo_url.replace('https://x','');
let pr = await worker.fetch(new Request('https://x'+photoUrl), env); check('foto sin sesión → 403', pr.status === 403);
pr = await worker.fetch(new Request('https://x'+photoUrl,{headers:{Cookie:jar.admin}}), env); const pb = new Uint8Array(await pr.arrayBuffer());
check('foto con sesión admin → PNG', pr.status === 200 && pr.headers.get('Content-Type') === 'image/png' && pb[1] === 0x50 && pb.length > 50, `${pr.status} ${pb.length}`);
// --- login repartidor ---
r = await call('driver','driver/login',{method:'POST',body:{email:'juan@test.com',password:'ClaveRepartidor1'}});
check('login repartidor activo', r.j.ok && r.j.data.driver.name === 'Juan Pérez' && /HttpOnly/.test(r.sc), JSON.stringify(r.j).slice(0,200));
jar.driver = r.sc.split(';')[0]; csrf.driver = r.j.data.csrf;
pr = await worker.fetch(new Request('https://x'+photoUrl,{headers:{Cookie:jar.driver}}), env); check('repartidor ve su propia foto', pr.status === 200);
pr = await worker.fetch(new Request('https://x/uploads/drivers/999-photo-zz.png',{headers:{Cookie:jar.driver}}), env); check('foto ajena/inexistente → 403/404', [403,404].includes(pr.status));
r = await call('driver','driver/session'); check('sesión de repartidor', r.j.ok && r.j.data.stats.active === 0);
r = await call('driver','driver/availability',{method:'POST',body:{availability:'off_duty'},withCsrf:false}); check('POST sin CSRF → 419', r.status === 419);
r = await call('driver','driver/availability',{method:'POST',body:{availability:'off_duty'}}); check('disponibilidad: fuera de servicio', r.j.ok && r.j.data.availability === 'off_duty');
r = await call('driver','driver/availability',{method:'POST',body:{availability:'available'}}); check('disponibilidad: disponible', r.j.data.availability === 'available');
r = await call('driver','admin/users'); check('cookie de repartidor no sirve en admin', r.status === 401);
// --- pedido sintético ---
const fill = (table, over) => { const cols = db.prepare(`PRAGMA table_info(${table})`).all(); const row = {}; for (const c of cols) { if (c.name in over) { row[c.name] = over[c.name]; continue; } if (c.notnull && c.dflt_value === null && !c.pk) row[c.name] = /INT|REAL|NUM/i.test(c.type) ? 0 : 'x'; } const names = Object.keys(row); return db.prepare(`INSERT INTO ${table} (${names.join(',')}) VALUES (${names.map(()=>'?').join(',')})`).run(...Object.values(row)).lastInsertRowid; };
const custId = fill('customers',{name:'Ana',phone:'0412',phone_normalized:'58412000001'});
const orderId = Number(fill('orders',{code:'TG-TEST-1',order_type:'delivery',status:'pending_confirmation',customer_id:custId,customer_name:'Ana',customer_phone:'0412',delivery_address:'Calle 1',total_usd:12.5,subtotal:12.5,loyalty_earned:0,created_at:'2026-12-21 10:00:00',updated_at:'2026-12-21 10:00:00'}));
fill('order_items',{order_id:orderId,product_name:'Hamburguesa',quantity:2,unit_price:6.25,line_total:12.5});
r = await call('admin','admin/order/assign',{method:'POST',body:{order_id:orderId,driver_id:driverId}}); check('asignar pedido a repartidor', r.j.ok && r.j.data.driver?.name === 'Juan Pérez' && r.j.data.delivery_status === 'assigned', JSON.stringify(r.j).slice(0,200));
r = await call('admin','admin/order/assign',{method:'POST',body:{order_id:orderId,driver_id:9999}}); check('asignar a repartidor inexistente rechazado', !r.j.ok);
r = await call('driver','driver/orders'); check('repartidor ve su pedido activo', r.j.ok && r.j.data.active.length === 1 && r.j.data.active[0].items_count === 2 && r.j.data.active[0].delivery_stage_label === 'Asignado', JSON.stringify(r.j).slice(0,200));
r = await call('driver','driver/order&id='+orderId); check('detalle de pedido con productos y eventos', r.j.ok && r.j.data.items.length === 1 && r.j.data.delivery_events.length === 1 && r.j.data.type_label === 'Delivery', JSON.stringify(r.j).slice(0,160));
r = await call('driver','driver/order&id=9999'); check('pedido ajeno → 404', r.status === 404);
const stage = (s) => call('driver','driver/stage',{method:'POST',body:{order_id:orderId,stage:s,lat:10.0863,lng:-69.1268}});
r = await stage('at_restaurant'); check('etapa: restaurante aún sin confirmar → error', !r.j.ok && /no ha confirmado/.test(r.j.error));
db.prepare("UPDATE orders SET status='confirmed' WHERE id=?").run(orderId);
r = await stage('on_route'); check('etapa: no se puede saltar pasos', !r.j.ok && /pasos anteriores/.test(r.j.error));
r = await stage('at_restaurant'); check('etapa: recibido en restaurante', r.j.ok && r.j.data.delivery_status === 'at_restaurant');
r = await stage('at_restaurant'); check('etapa: repetida rechazada', !r.j.ok && /ya quedó/.test(r.j.error));
r = await stage('on_route'); check('etapa: en camino → pedido on_the_way', r.j.ok && r.j.data.status === 'on_the_way' && r.j.data.delivery_events.at(-1).lat === 10.0863, JSON.stringify(r.j).slice(0,160));
r = await stage('delivered'); check('etapa: entregado → pedido delivered', r.j.ok && r.j.data.status === 'delivered');
let cust = db.prepare('SELECT points, total_spent FROM customers WHERE id=?').get(custId); check('puntos de lealtad otorgados', cust.points === 12 && Number(cust.total_spent) === 12.5, JSON.stringify(cust));
r = await stage('confirmed'); check('etapa: entrega confirmada', r.j.ok && r.j.data.delivery_status === 'confirmed' && r.j.data.history.length >= 3, JSON.stringify(r.j).slice(0,120));
cust = db.prepare('SELECT points FROM customers WHERE id=?').get(custId); check('puntos no se duplican', cust.points === 12);
r = await call('driver','driver/orders'); check('pedido pasa al historial', r.j.data.active.length === 0 && r.j.data.history.length === 1 && r.j.data.stats.delivered_today === 1, JSON.stringify(r.j.data.stats));
r = await call('driver','driver/session'); check('estadística entregas de hoy', r.j.data.stats.delivered_today === 1 && r.j.data.driver.delivered_today === 1);
r = await call('admin','admin/drivers'); check('admin: entregas hoy y pedidos en reparto', r.j.data.drivers[0].delivered_today === 1 && r.j.data.stats.active === 1 && r.j.data.stats.available === 1);
r = await call('admin','admin/order&id='+orderId); check('admin: detalle de pedido', r.j.ok && r.j.data.code === 'TG-TEST-1');
// borrar con pedidos activos
const o2 = Number(fill('orders',{code:'TG-TEST-2',order_type:'delivery',status:'confirmed',customer_name:'Luis',customer_phone:'1',delivery_address:'x',total_usd:5,subtotal:5,created_at:'2026-12-21 11:00:00',updated_at:'2026-12-21 11:00:00'}));
await call('admin','admin/order/assign',{method:'POST',body:{order_id:o2,driver_id:driverId}});
r = await call('admin','admin/driver/delete',{method:'POST',body:{id:driverId}}); check('no se elimina repartidor con pedidos activos', !r.j.ok && /pedidos activos/.test(r.j.error));
r = await call('admin','admin/order/assign',{method:'POST',body:{order_id:o2,driver_id:0}}); check('retirar repartidor del pedido', r.j.ok && r.j.data.delivery_status === 'unassigned' && r.j.data.driver === null);
r = await call('admin','admin/driver/delete',{method:'POST',body:{id:driverId}}); check('eliminar repartidor (sin activos) y sus fotos', r.j.ok && db.prepare("SELECT COUNT(*) n FROM files").get().n === 0);
r = await call('driver','driver/logout',{method:'POST'}); check('logout repartidor', /Max-Age=0/.test(r.sc));
// bloqueo repartidor
for (let i=0;i<6;i++) await call('driver','driver/login',{method:'POST',noCookie:true,body:{email:'x@y.com',password:'z'}});
r = await call('driver','driver/login',{method:'POST',noCookie:true,body:{email:'x@y.com',password:'z'}}); check('bloqueo tras 6 intentos → 429', r.status === 429);
console.log(`\nResultado: ${pass} ok, ${bad} fallas`); process.exit(bad?1:0);
