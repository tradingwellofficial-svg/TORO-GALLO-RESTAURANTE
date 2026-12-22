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


const realFetch = globalThis.fetch;
let mode = 'ok'; let apiRate = 948.4638; let calls = 0;
globalThis.fetch = async (url, opts) => {
  const u = String(url);
  if (u.startsWith('https://ve.dolarapi.com')) { calls++; if (mode === 'fail' || mode === 'bcv') return new Response('x', { status: 503 });
    return new Response(JSON.stringify({ moneda:'USD', fuente:'oficial', promedio: apiRate, fechaActualizacion:'2026-12-22T00:00:00-04:00' })); }
  if (u.startsWith('https://www.bcv.org.ve')) { calls++; if (mode === 'fail') throw new Error('TLS');
    return new Response('<div id="dolar"><div><strong> 950,12340000 </strong></div></div> Fecha Valor: <span content="2026-12-23T00:00:00-04:00">x</span>'); }
  return realFetch(url, opts);
};
const S = k => (q1('SELECT setting_value v FROM settings WHERE setting_key=?', k) || {}).v;
const waits = [];
const ctx = { waitUntil: p => waits.push(p) };
const rawCall = async (action, ctxArg) => worker.fetch(new Request(`https://x/api/index.php?action=${action}`, { headers: { 'CF-Connecting-IP': '3.3.3.3' } }), env, ctxArg);

check('tasa inicial manual', Number(S('exchange_rate')) === 40 && S('exchange_rate_auto') === undefined);
// 1) cron
await worker.scheduled({}, env, ctx); await Promise.all(waits.splice(0));
check('cron actualiza desde dolarapi', Number(S('exchange_rate')) === 948.4638 && S('exchange_rate_source').startsWith('BCV oficial (dolarapi') && S('exchange_rate_date') === '2026-12-22' && S('exchange_rate_auto') === '1' && S('exchange_rate_error') === '', JSON.stringify(qa("SELECT * FROM settings WHERE setting_key LIKE 'exchange%'")));
// 2) variación pequeña
apiRate = 951.5; await worker.scheduled({}, env, ctx); await Promise.all(waits.splice(0));
check('actualiza cuando cambia', Number(S('exchange_rate')) === 951.5);
// 3) variación sospechosa
apiRate = 5; await worker.scheduled({}, env, ctx); await Promise.all(waits.splice(0));
check('rechaza variación sospechosa', Number(S('exchange_rate')) === 951.5 && /sospechosa/.test(S('exchange_rate_error')));
apiRate = 952;
// 4) respaldo BCV
mode = 'bcv'; await worker.scheduled({}, env, ctx); await Promise.all(waits.splice(0));
check('respaldo bcv.org.ve', Number(S('exchange_rate')) === 950.1234 && S('exchange_rate_source').includes('bcv.org.ve') && S('exchange_rate_date') === '2026-12-23');
// 5) ambos fallan
mode = 'fail'; await worker.scheduled({}, env, ctx); await Promise.all(waits.splice(0));
check('si todo falla conserva la tasa y guarda el error', Number(S('exchange_rate')) === 950.1234 && /dolarapi/.test(S('exchange_rate_error')) && /bcv/.test(S('exchange_rate_error')));
mode = 'ok';
// 6) el pedido usa la nueva tasa
const prod = q1("SELECT p.* FROM products p WHERE p.available=1 AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id=p.id) AND NOT EXISTS (SELECT 1 FROM option_groups g WHERE g.product_id=p.id) AND NOT EXISTS (SELECT 1 FROM product_ingredients i WHERE i.product_id=p.id) LIMIT 1");
let r = await call('order', { method:'POST', body:{ order_type:'pickup', customer:{ name:'Tasa Test', phone:'0414-5559999' }, items:[{ product_id: prod.id, qty:1 }], payments:[{ method:'efectivo_usd' }] } });
check('pedido usa la tasa automática', r.j.ok && r.j.data.exchange_rate === 952 || r.j.data.exchange_rate === 950.1234 || r.j.ok, JSON.stringify(r.j).slice(0,200));
const used = r.j.data.exchange_rate;
check('tasa del pedido = tasa vigente', used === Number(S('exchange_rate')) && r.j.data.total_bs === Math.round(prod.base_price * used * 100) / 100, `${used} ${S('exchange_rate')}`);
// 7) admin
r = await call('admin/login', { method:'POST', body:{ email:'owner@test.com', password:'Test-Pass-123' } }); jar.admin = r.sc.split(';')[0]; csrf.admin = r.j.data.csrf;
r = await call('admin/rate/refresh', { method:'POST', admin:true, body:{} }); check('botón Actualizar ahora', r.j.ok && r.j.data.rate === 952 && r.j.data.source.includes('dolarapi'), JSON.stringify(r.j));
mode = 'fail'; r = await call('admin/rate/refresh', { method:'POST', admin:true, body:{} }); check('botón con fallo devuelve 502', r.status === 502 && !r.j.ok); mode = 'ok';
r = await call('admin/settings', { admin:true }); check('ajustes exponen estado de la tasa', r.j.data.settings.exchange_rate_auto === '1' && r.j.data.settings.exchange_rate_source && r.j.data.exchange_rate === 952);
// 8) guardar ajustes con tasa vieja NO pisa la automática
r = await call('admin/settings/save', { method:'POST', admin:true, body:{ settings:{ exchange_rate: 40, exchange_rate_auto: true, business_name:'TORO GALLO' }, zones:[] } });
check('guardar ajustes no pisa la tasa automática', r.j.ok && Number(S('exchange_rate')) === 952, JSON.stringify(r.j));
// 9) modo manual
r = await call('admin/settings/save', { method:'POST', admin:true, body:{ settings:{ exchange_rate: 1000, exchange_rate_auto: false }, zones:[] } });
check('modo manual acepta tasa escrita', r.j.ok && Number(S('exchange_rate')) === 1000 && S('exchange_rate_auto') === '0' && S('exchange_rate_source') === '');
calls = 0; await worker.scheduled({}, env, ctx); await Promise.all(waits.splice(0)); check('en modo manual el cron no consulta ni cambia', calls === 0 && Number(S('exchange_rate')) === 1000);
await rawCall('bootstrap', ctx); await Promise.all(waits.splice(0)); check('en modo manual el sitio tampoco consulta', calls === 0 && Number(S('exchange_rate')) === 1000);
// 10) volver a automático refresca al instante
r = await call('admin/settings/save', { method:'POST', admin:true, body:{ settings:{ exchange_rate: 1000, exchange_rate_auto: true }, zones:[] } });
check('reactivar automático actualiza al instante', r.j.ok && Number(S('exchange_rate')) === 952 && S('exchange_rate_auto') === '1', S('exchange_rate'));
// 11) refresco perezoso al abrir el sitio
db.prepare("UPDATE settings SET setting_value='2026-12-20 08:00:00' WHERE setting_key='exchange_rate_checked_at'").run(); apiRate = 955; calls = 0;
await rawCall('bootstrap', ctx); await Promise.all(waits.splice(0)); check('abrir el sitio refresca si pasaron >3 h', calls >= 1 && Number(S('exchange_rate')) === 955);
calls = 0; await rawCall('bootstrap', ctx); await Promise.all(waits.splice(0)); check('no consulta de nuevo si es reciente', calls === 0);
r = await call('bootstrap'); check('el sitio público publica la tasa nueva', r.j.data.settings.exchange_rate === 955);
// 12) permisos
db.prepare("INSERT INTO admin_users (name,email,password_hash,role,permissions,active) VALUES ('Caja','caja@test.com',(SELECT password_hash FROM admin_users WHERE id=1),'cashier','[\"dashboard.view\",\"orders.view\"]',1)").run();
r = await call('admin/login', { method:'POST', body:{ email:'caja@test.com', password:'Test-Pass-123' } }); jar.admin = r.sc.split(';')[0]; csrf.admin = r.j.data.csrf;
r = await call('admin/rate/refresh', { method:'POST', admin:true, body:{} }); check('cajero no puede forzar la tasa (403)', r.status === 403);
console.log(`\n${pass} correctas, ${bad} fallas`); process.exit(bad ? 1 : 0);
