
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import worker from './src/index.js';
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys=ON');
for (const f of ['0001_schema','0002_seed','0003_auth']) db.exec(fs.readFileSync(`../migrations/${f}.sql`,'utf8'));
const HASH = process.env.TEST_HASH;
db.prepare("INSERT INTO admin_users (name,email,password_hash,role,permissions,active) VALUES ('Dueño','owner@test.com',?, 'owner', NULL, 1)").run(HASH);
db.prepare("INSERT INTO admin_users (name,email,password_hash,role,permissions,active) VALUES ('Caja','caja@test.com',?, 'cashier', NULL, 1)").run(HASH);
const stmt = (sql, params=[]) => ({
  bind(...p){ return stmt(sql, p); },
  async all(){ return { results: db.prepare(sql).all(...params).map(r=>({...r})) }; },
  async first(){ const r = db.prepare(sql).get(...params); return r ? {...r} : null; },
  async run(){ const r = db.prepare(sql).run(...params); return { meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } }; },
  _exec(){ return db.prepare(sql).all(...params).map(r=>({...r})); },
});
const DB = { prepare: sql => stmt(sql), async batch(list){ db.exec('BEGIN'); try { const out=[]; for (const s of list) out.push({ results: s._exec() }); db.exec('COMMIT'); return out; } catch(e){ db.exec('ROLLBACK'); throw e; } } };
const env = { DB };
let cookie = '', csrf = '';
const call = async (action, { method='GET', body, withCsrf=true, ck=cookie } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (ck) headers.Cookie = ck;
  if (withCsrf && csrf && method==='POST') headers['X-CSRF-Token'] = csrf;
  const res = await worker.fetch(new Request(`https://x/api/index.php?action=${action}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), env);
  const sc = res.headers.get('Set-Cookie'); const j = await res.json(); return { status: res.status, j, sc };
};
let pass = 0, failN = 0;
const check = (name, cond, extra='') => { if (cond) { pass++; console.log('  ok  ', name); } else { failN++; console.log('  FALLA', name, extra); } };

let r = await call('admin/session'); check('sin sesión → 401', r.status === 401);
r = await call('admin/login', { method:'POST', body:{ email:'owner@test.com', password:'mala' } }); check('contraseña mala → 401', r.status === 401);
r = await call('admin/login', { method:'POST', body:{ email:'owner@test.com', password:'Test-Pass-123' } });
check('login correcto (hash PBKDF2 de Python)', r.status === 200 && r.j.ok, JSON.stringify(r.j).slice(0,200));
cookie = r.sc.split(';')[0]; csrf = r.j.data.csrf;
check('cookie HttpOnly+Secure', /HttpOnly/.test(r.sc) && /Secure/.test(r.sc) && /SameSite=Lax/.test(r.sc));
check('usuario con 15 permisos y is_owner', r.j.data.user.permissions.length === 15 && r.j.data.user.is_owner === true);
r = await call('admin/session'); check('sesión válida', r.status === 200 && r.j.data.user.email === 'owner@test.com' && r.j.data.csrf === csrf);
r = await call('admin/session', { ck: cookie.slice(0,-3) + 'xyz' }); check('cookie alterada → 401', r.status === 401);
r = await call('admin/users'); check('lista usuarios (2)', r.j.data.users.length === 2 && r.j.data.permissions.length === 15);
r = await call('admin/user/save', { method:'POST', body:{ name:'Nuevo', email:'nuevo@test.com', role:'manager', password:'ClaveSegura1' }, withCsrf:false }); check('POST sin CSRF → 419', r.status === 419);
r = await call('admin/user/save', { method:'POST', body:{ name:'Nuevo', email:'nuevo@test.com', role:'manager', password:'ClaveSegura1' } }); check('crear usuario', r.j.ok && r.j.data.id > 0, JSON.stringify(r.j));
const newId = r.j.data.id;
r = await call('admin/user/save', { method:'POST', body:{ name:'Dup', email:'nuevo@test.com', role:'cashier', password:'ClaveSegura1' } }); check('correo duplicado rechazado', !r.j.ok && /Ya existe/.test(r.j.error));
r = await call('admin/user/delete', { method:'POST', body:{ id: newId } }); check('eliminar usuario', r.j.ok);
r = await call('admin/user/delete', { method:'POST', body:{ id: 1 } }); check('no puede eliminarse a sí mismo', !r.j.ok && /propia cuenta/.test(r.j.error));
r = await call('admin/settings'); check('ajustes: zonas y horario', r.j.ok && r.j.data.zones.length === 8 && typeof r.j.data.settings.business_hours === 'object' && r.j.data.exchange_rate > 0, JSON.stringify(r.j).slice(0,150));
r = await call('admin/settings/save', { method:'POST', body:{ settings:{ exchange_rate: 55.5, exchange_rate_auto: false, announcement:'Hola', instagram_url:'instagram.com/toro', map_lat:'10.0863569', business_hours:{ mon:{open:'08:00',close:'22:00',closed:false} } }, zones:[{name:'Centro',fee:1.5,eta_min:20,eta_max:35,center_lat:10.08,center_lng:-69.12,radius_km:3}], payment_accounts:[{label:'Principal',bank:'Banesco',phone:'0412-0000000',cedula:'V-1',holder:'Toro'}] } });
check('guardar ajustes', r.j.ok, JSON.stringify(r.j));
r = await call('admin/settings'); const s = r.j.data;
check('tasa 55.5000', s.exchange_rate === 55.5 && s.settings.exchange_rate === '55.5000');
check('red social normalizada', s.settings.instagram_url === 'https://instagram.com/toro');
check('latitud con 6 decimales', s.settings.map_lat === '10.086357');
check('zonas reemplazadas (1)', s.zones.length === 1 && s.zones[0].name === 'Centro' && s.zones[0].fee === 1.5);
check('cuenta Pago Móvil + espejo en ajustes', s.payment_accounts.length === 1 && s.settings.payment_pago_movil_bank === 'Banesco');
check('horario normalizado', s.settings.business_hours.mon.open === '08:00' && s.settings.business_hours.sun.open === '07:00');
r = await worker.fetch(new Request('https://x/api/index.php?action=bootstrap'), env); const pub = (await r.json()).data;
check('bootstrap público refleja los cambios', pub.settings.exchange_rate === 55.5 && pub.zones.length === 1 && pub.settings.payment_accounts.length === 1);
check('bootstrap no expone secretos', !JSON.stringify(pub).includes('session_secret') && !JSON.stringify(pub).includes('password'));
r = await call('admin/settings/save', { method:'POST', body:{ settings:{ exchange_rate: 0 } } }); check('tasa 0 rechazada', !r.j.ok);
r = await call('admin/password', { method:'POST', body:{ current_password:'incorrecta', new_password:'OtraClave123' } }); check('cambio de clave con actual errónea', !r.j.ok);
r = await call('admin/password', { method:'POST', body:{ current_password:'Test-Pass-123', new_password:'OtraClave123' } }); check('cambio de clave', r.j.ok);
r = await call('admin/dashboard'); check('dashboard ya migrado (200)', r.status === 200);
r = await call('admin/nada'); check('acción desconocida → 404', r.status === 404);
// cajero: sin permisos de usuarios/ajustes
const c = await call('admin/login', { method:'POST', body:{ email:'caja@test.com', password:'Test-Pass-123' }, ck:'' });
const ck2 = c.sc.split(';')[0]; csrf = c.j.data.csrf;
r = await call('admin/users', { ck: ck2 }); check('cajero sin permiso users.view → 403', r.status === 403);
r = await call('admin/settings/save', { method:'POST', ck: ck2, body:{ settings:{ announcement:'x' } } }); check('cajero no guarda ajustes → 403', r.status === 403);
r = await call('admin/logout', { ck: ck2 }); check('logout limpia cookie', /Max-Age=0/.test(r.sc));
// bloqueo por intentos
for (let i = 0; i < 5; i++) await call('admin/login', { method:'POST', body:{ email:'owner@test.com', password:'x' }, ck:'' });
r = await call('admin/login', { method:'POST', body:{ email:'owner@test.com', password:'OtraClave123' }, ck:'' }); check('bloqueo tras 5 intentos → 429', r.status === 429);
console.log(`\nResultado: ${pass} ok, ${failN} fallas`);
process.exit(failN ? 1 : 0);
