/* RoFac Clientes: licencias, claves, cobros, reparto entre socios, agenda e informes de los clientes de RoFac.
   Modo nube (Firebase, para los dos socios) o modo local (en este celular/PC) según config.js.
   1.1.0 (05/12/2026): menú lateral, logo, colores, "¿quién sos?", activo hasta, reparto y gastos, agenda, comprobantes. */
const VERSION = '1.1.2';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const hoy = () => iso(new Date());
const mesHoy = () => hoy().slice(0, 7);
const addMes = (ym, n) => { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${p2((t % 12) + 1)}`; };
const rangoMeses = (a, b) => { const out = []; if (!a || !b) return out; for (let m = a; m <= b && out.length < 600; m = addMes(m, 1)) out.push(m); return out; };
const diasEntre = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
const addDias = (f, n) => { const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const finMes = ym => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m, 0)); };
const fmt = n => '$ ' + (Math.round((+n || 0) * 100) / 100).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const fmtN = n => (+n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const fecha = s => s ? String(s).split('-').reverse().join('/') : '';
const mesTxt = ym => ym ? `${MESES[+ym.split('-')[1] - 1].slice(0, 3)} ${ym.split('-')[0]}` : '';
const mesLargo = ym => ym ? `${MESES[+ym.split('-')[1] - 1]} ${ym.split('-')[0]}` : '';
const diaTxt = f => { const d = new Date(f + 'T12:00:00'); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parseMonto = s => { s = String(s ?? '').trim(); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(',', '.'); const n = Number(s); return isFinite(n) ? n : NaN; };
const sinAcentos = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const socios = () => (window.CONFIG && CONFIG.socios) || [];
const nombresSocios = () => [...new Set(socios().map(s => s.nombre))];

/* ---------- íconos del menú ---------- */
const IC = {
  inicio: '<svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>',
  clientes: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.8"/><path d="M16.5 14.6c2.6.2 4.4 1.9 5 5.4"/></svg>',
  cobros: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 9.5v5M18 9.5v5"/></svg>',
  reparto: '<svg viewBox="0 0 24 24"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
  agenda: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  informes: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/></svg>',
  config: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};
$$('.mi').forEach(b => { const ic = b.querySelector('.mi-ic'); if (ic && IC[b.dataset.v]) ic.innerHTML = IC[b.dataset.v]; });
const TITULOS = { inicio: 'Inicio', clientes: 'Clientes', cobros: 'Cobros', reparto: 'Reparto y gastos', agenda: 'Agenda', informes: 'Informes', config: 'Configuración' };

/* ---------- toasts ---------- */
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2800); }
function aviso(msg) { const a = $('#aviso'); a.textContent = msg; a.hidden = !msg; }

/* ---------- datos: nube (Firebase) o local (este aparato) ---------- */
const COLS = ['clientes', 'pagos', 'gastos', 'repartos', 'agenda', 'ajustes'];
const DATOS = Object.fromEntries(COLS.map(c => [c, []]));
let FB = null;        // {app, auth, db, fs} cuando hay nube
let MODO = 'local';

function leerLocal(col) { try { return JSON.parse(localStorage.getItem('ctrl_' + col) || '{}'); } catch (e) { return {}; } }
function listaLocal(col) { const o = leerLocal(col); return Object.entries(o).map(([id, d]) => ({ id, ...d })); }
function guardarLocal(col, o) { localStorage.setItem('ctrl_' + col, JSON.stringify(o)); if (COLS.includes(col)) { DATOS[col] = listaLocal(col); render(); } }

function suscribir(col) {
  if (MODO === 'local') { DATOS[col] = listaLocal(col); return; }
  const { fs, db } = FB;
  fs.onSnapshot(fs.collection(db, col), snap => { DATOS[col] = snap.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, err => { aviso('No se pudo leer la nube: ' + err.message); });
}
async function alta(col, data) {
  if (MODO === 'local') { const o = leerLocal(col); const id = 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); o[id] = data; guardarLocal(col, o); return id; }
  const r = await FB.fs.addDoc(FB.fs.collection(FB.db, col), data); return r.id;
}
async function cambiar(col, id, data) {
  if (MODO === 'local') { const o = leerLocal(col); o[id] = { ...(o[id] || {}), ...data }; guardarLocal(col, o); return; }
  await FB.fs.updateDoc(FB.fs.doc(FB.db, col, id), data);
}
async function fijar(col, id, data) {          // crea o completa un documento con nombre fijo
  if (MODO === 'local') { const o = leerLocal(col); o[id] = { ...(o[id] || {}), ...data }; guardarLocal(col, o); return; }
  await FB.fs.setDoc(FB.fs.doc(FB.db, col, id), data, { merge: true });
}
async function leerUno(col, id) {
  if (MODO === 'local') { const o = leerLocal(col); return o[id] ? { id, ...o[id] } : null; }
  const s = await FB.fs.getDoc(FB.fs.doc(FB.db, col, id)); return s.exists() ? { id: s.id, ...s.data() } : null;
}
async function borrar(col, id) {
  if (MODO === 'local') { const o = leerLocal(col); delete o[id]; guardarLocal(col, o); return; }
  await FB.fs.deleteDoc(FB.fs.doc(FB.db, col, id));
}
async function iniciarNube() {
  const fb = CONFIG.firebase;
  const [app, auth, fs] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js')
  ]);
  const ap = app.initializeApp(fb);
  const db = fs.initializeFirestore(ap, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  FB = { app: ap, auth: auth.getAuth(ap), db, fs: { ...fs, ...auth } };
  return FB;
}
const nubeConfigurada = () => window.CONFIG && CONFIG.firebase && CONFIG.firebase.apiKey && CONFIG.firebase.apiKey !== 'PEGAR_AQUI';
const ajustes = () => DATOS.ajustes.find(a => a.id === 'general') || {};

/* ---------- personas y comercios ---------- */
const persona = c => (c && (c.persona || c.contacto || c.nombre)) || '';
function comercio(c) {
  if (!c) return '';
  if (c.comercio !== undefined) return c.comercio || '';
  return c.nombre && sinAcentos(c.nombre) !== sinAcentos(c.contacto || '') ? c.nombre : '';
}
const titulo = c => persona(c) + (comercio(c) ? ' · ' + comercio(c) : '');
const iniciales = s => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const COLOR_AV = ['#1f5aa6', '#1fa688', '#7b4fb8', '#d0603a', '#2a6cc0', '#0e7c66', '#b0457a', '#3f4a59'];
const colorDe = s => COLOR_AV[[...String(s)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COLOR_AV.length];
const avatar = c => `<div class="avatar" style="background:${colorDe(persona(c))}">${esc(iniciales(persona(c)))}</div>`;

/* ---------- reglas del negocio ---------- */
const pagosDe = c => DATOS.pagos.filter(p => p.cliente_id === c.id);
function cubierto(c, pagos, m) {
  if (c.pagado_hasta && m <= c.pagado_hasta) return true;
  return pagos.some(p => p.periodo && m >= p.periodo && m < addMes(p.periodo, Math.max(1, +p.meses || 1)));
}
function debidos(c, pagos = pagosDe(c), hasta = mesHoy()) {
  if (!c.primer_mes) return [];
  return rangoMeses(c.primer_mes, hasta).filter(m => !cubierto(c, pagos, m));
}
/* Hasta qué día tiene el servicio pago (o la prueba). Sigue los meses pagados sin cortes desde el primer mes que paga. */
function activoHasta(c, pagos = pagosDe(c)) {
  if (!c || c.activo === false) return null;
  if (!c.primer_mes) return c.prueba_hasta ? { f: c.prueba_hasta, prueba: true } : (c.pagado_hasta ? { f: finMes(c.pagado_hasta) } : null);
  let m = c.primer_mes, n = 0;
  while (cubierto(c, pagos, m) && n < 240) { m = addMes(m, 1); n++; }
  if (!n) { const f = c.prueba_hasta && c.prueba_hasta >= finMes(addMes(c.primer_mes, -1)) ? c.prueba_hasta : finMes(addMes(c.primer_mes, -1)); return { f, prueba: !!c.prueba_hasta && !pagos.length && !c.pagado_hasta }; }
  return { f: finMes(addMes(m, -1)), mes: addMes(m, -1) };
}
function estado(c) {
  if (c.activo === false) return { k: 'baja', t: 'Dado de baja', debe: 0 };
  const ps = pagosDe(c);
  if (c.prueba_hasta && c.prueba_hasta >= hoy() && !ps.length && !c.pagado_hasta) return { k: 'prueba', t: 'En prueba', debe: 0 };
  const d = debidos(c, ps);
  if (d.length) return { k: 'debe', t: `Debe ${d.length} ${d.length === 1 ? 'mes' : 'meses'}`, debe: d.length * (+c.cuota || 0), meses: d };
  return { k: 'ok', t: 'Al día', debe: 0 };
}
function licencia(c) {
  if (!c.licencia_vence) return null;
  const d = diasEntre(hoy(), c.licencia_vence);
  if (d < 0) return { k: 'venc', t: `Licencia venció hace ${-d} ${-d === 1 ? 'día' : 'días'}`, d };
  if (d <= 30) return { k: 'porvencer', t: `Licencia vence en ${d} ${d === 1 ? 'día' : 'días'}`, d };
  return { k: 'vigente', t: `Licencia vence ${fecha(c.licencia_vence)}`, d };
}
const pillEstado = e => `<span class="pill p-${e.k === 'ok' ? 'ok' : e.k === 'debe' ? 'debe' : e.k === 'prueba' ? 'prueba' : 'baja'}">${esc(e.t)}</span>`;
const pillLic = l => l && l.k !== 'vigente' ? `<span class="pill p-${l.k === 'venc' ? 'debe' : 'venc'}">${esc(l.t)}</span>` : '';
const cli = id => DATOS.clientes.find(c => c.id === id);
const hastaTxt = (h, e) => !h ? '' : `${e && e.k === 'debe' ? 'Pagó hasta' : h.prueba ? 'Prueba hasta' : 'Activo hasta'} <b>${fecha(h.f)}</b>`;
const filaCliente = (c, der = '') => `<div class="fila" data-cli="${c.id}">${avatar(c)}<div class="m"><b>${esc(persona(c))}</b>
  <small>${comercio(c) ? `<span class="com">${esc(comercio(c))}</span> · ` : ''}${esc(c.programa || '')}</small></div>${der}</div>`;

/* ---------- navegación ---------- */
let VISTA = 'inicio', FILTRO = 'todos', BUSCAR = '', PERIODO = 6, ORDEN = localStorage.getItem('ctrl_orden') || 'vence', MES_REP = mesHoy();

function render() {
  if (MODO === 'nube' && !FB) return;
  const main = $('#main');
  if (!main.dataset.listo) return;
  if (!quienGuardado()) { pantallaElegir(); return; }
  ({ inicio: vInicio, clientes: vClientes, cobros: vCobros, reparto: vReparto, agenda: vAgenda, informes: vInformes, config: vConfig })[VISTA]();
  $$('#menu .mi').forEach(b => b.classList.toggle('act', b.dataset.v === VISTA));
  $('#topTit').textContent = TITULOS[VISTA];
  const pend = agendaPendientes().length;
  const ag = $('#menu .mi[data-v="agenda"]'); let cont = ag.querySelector('.cont');
  if (pend) { if (!cont) { cont = document.createElement('span'); cont.className = 'cont'; ag.appendChild(cont); } cont.textContent = pend; } else if (cont) cont.remove();
}
function ir(v) { VISTA = v; BUSCAR = ''; document.body.classList.remove('menu-abierto'); render(); window.scrollTo(0, 0); }
$$('#menu .mi').forEach(b => b.onclick = () => ir(b.dataset.v));
$('#btnMenu').onclick = () => document.body.classList.toggle('menu-abierto');
$('#velo').onclick = () => document.body.classList.remove('menu-abierto');

/* ---------- inicio ---------- */
function vInicio() {
  const h = hoy(), cs = DATOS.clientes.filter(c => c.activo !== false);
  const est = cs.map(c => ({ c, e: estado(c), l: licencia(c), h: activoHasta(c) }));
  const lic = est.filter(x => x.l && (x.l.k === 'venc' || x.l.k === 'porvencer')).sort((a, b) => a.l.d - b.l.d);
  const deben = est.filter(x => x.e.k === 'debe').sort((a, b) => b.e.debe - a.e.debe);
  const total = deben.reduce((s, x) => s + x.e.debe, 0);
  const semana = addDias(h, 7);
  const aCobrar = est.filter(x => x.e.k !== 'debe' && x.h && !x.h.prueba && x.h.f >= h && x.h.f <= semana).sort((a, b) => a.h.f.localeCompare(b.h.f));
  const pruebas = est.filter(x => x.e.k === 'prueba' && x.c.prueba_hasta <= semana).sort((a, b) => a.c.prueba_hasta.localeCompare(b.c.prueba_hasta));
  const cobradoMes = DATOS.pagos.filter(p => (p.fecha || '').startsWith(mesHoy())).reduce((s, p) => s + (+p.monto || 0), 0);
  const ag = DATOS.agenda.filter(a => !a.hecho && a.fecha <= semana).sort(ordenAgenda);
  const r = reparto(mesHoy()), yo = quienSoy();
  const lineaRep = r.pasa ? (r.pasa.de === yo ? `Le tenés que pasar <b>${fmt(r.pasa.monto)}</b> a ${esc(r.pasa.a)}` : r.pasa.a === yo ? `${esc(r.pasa.de)} te tiene que pasar <b>${fmt(r.pasa.monto)}</b>` : `${esc(r.pasa.de)} le pasa ${fmt(r.pasa.monto)} a ${esc(r.pasa.a)}`) : 'Están parejos este mes ✔';
  $('#main').innerHTML = `
    <div class="saludo"><img src="logo.png" alt="" style="width:46px;height:46px;border-radius:50%"><div><b>Hola, ${esc(yo)}</b><small class="cap" style="display:block">${diaTxt(h)}</small></div></div>
    <div class="kpis">
      <div class="kpi verde tocable" data-kpi="cobros"><small>Cobrado en ${MESES[+mesHoy().slice(5) - 1]}</small><b class="num">${fmt(cobradoMes)}</b></div>
      <div class="kpi rojo tocable" data-kpi="debe"><small>Nos deben</small><b class="num">${fmt(total)}</b><small>${deben.length} ${deben.length === 1 ? 'cliente' : 'clientes'}</small></div>
      <div class="kpi tocable" data-kpi="todos"><small>Clientes activos</small><b class="num">${cs.length}</b></div>
      <div class="kpi amar tocable" data-kpi="licencia"><small>Licencias por vencer</small><b class="num">${lic.length}</b></div>
    </div>
    <div class="pasa" id="irReparto" style="cursor:pointer"><small>Reparto de ${MESES[+mesHoy().slice(5) - 1]} · cada uno ${fmt(r.mitad)}</small><b>${lineaRep}</b></div>
    <div class="bloque"><h3>Agenda: atrasado y próximos 7 días <button class="btn chico der" id="btnAgNueva">＋ Anotar</button></h3>
      ${ag.map(filaAgenda).join('') || '<div class="vacio">Nada anotado para esta semana.</div>'}
    </div>
    <div class="bloque"><h3>Deben cuota</h3>
      ${deben.map(x => filaCliente(x.c, `<div class="der"><span class="pill p-debe num">${fmt(x.e.debe)}</span><div class="hasta">desde ${mesTxt(x.e.meses[0])}</div></div>`)).join('') || '<div class="vacio">Nadie debe cuota. 👍</div>'}
    </div>
    <div class="bloque"><h3>Para cobrar esta semana</h3>
      ${aCobrar.map(x => filaCliente(x.c, `<div class="der"><div class="hasta">vence <b>${fecha(x.h.f)}</b></div>${x.c.cuota ? `<div class="num">${fmt(x.c.cuota)}</div>` : ''}</div>`)).join('') || '<div class="vacio">No vence ninguna cuota esta semana.</div>'}
    </div>
    <div class="bloque"><h3>Licencias vencidas o por vencer</h3>
      ${lic.map(x => filaCliente(x.c, `<div class="der">${pillLic(x.l)}</div>`)).join('') || '<div class="vacio">Ninguna licencia vencida ni por vencer.</div>'}
    </div>
    <div class="bloque"><h3>Pruebas que terminan en 7 días</h3>
      ${pruebas.map(x => filaCliente(x.c, `<div class="der"><div class="hasta">termina <b>${fecha(x.c.prueba_hasta)}</b></div></div>`)).join('') || '<div class="vacio">Ninguna prueba termina esta semana.</div>'}
    </div>`;
  $('#irReparto').onclick = () => ir('reparto');
  /* 1.1.1: las tarjetas de arriba llevan a su pantalla (clientes ya filtrados) */
  $$('[data-kpi]').forEach(k => k.onclick = () => { const v = k.dataset.kpi; if (v === 'cobros') ir('cobros'); else { FILTRO = v; ir('clientes'); } });
  $('#btnAgNueva').onclick = () => formAgenda();
  enlazarFilas();
}

/* ---------- clientes ---------- */
function vClientes() {
  const f = FILTRO, q = sinAcentos(BUSCAR);
  const todos = DATOS.clientes.map(c => ({ c, e: estado(c), l: licencia(c), h: activoHasta(c) }));
  const porNombre = (a, b) => persona(a.c).localeCompare(persona(b.c), 'es');
  todos.sort(ORDEN === 'nombre' ? porNombre : (a, b) => {
    const ba = a.e.k === 'baja', bb = b.e.k === 'baja'; if (ba !== bb) return ba ? 1 : -1;
    const fa = a.h ? a.h.f : '9999', fb = b.h ? b.h.f : '9999';
    return fa.localeCompare(fb) || porNombre(a, b);
  });
  const pasa = x => {
    if (q && ![persona(x.c), comercio(x.c), x.c.programa, x.c.telefono, x.c.codigo_equipo].some(v => sinAcentos(v).includes(q))) return false;
    if (f === 'todos') return x.e.k !== 'baja';
    if (f === 'licencia') return x.l && (x.l.k === 'venc' || x.l.k === 'porvencer');
    return x.e.k === f;
  };
  const lista = todos.filter(pasa);
  const cuenta = k => todos.filter(x => k === 'todos' ? x.e.k !== 'baja' : k === 'licencia' ? x.l && (x.l.k === 'venc' || x.l.k === 'porvencer') : x.e.k === k).length;
  const chips = [['todos', 'Activos'], ['debe', 'Deben'], ['ok', 'Al día'], ['prueba', 'En prueba'], ['licencia', 'Licencia por vencer'], ['baja', 'Dados de baja']]
    .map(([k, t]) => `<button class="chip ${f === k ? 'act' : ''}" data-chip="${k}">${t} (${cuenta(k)})</button>`).join('');
  $('#main').innerHTML = `
    <div class="barra"><input class="buscar" id="buscar" placeholder="Buscar persona, comercio, programa…" value="${esc(BUSCAR)}">
      <select id="orden" class="buscar" style="flex:0 0 auto;width:auto"><option value="vence" ${ORDEN === 'vence' ? 'selected' : ''}>Por vencimiento</option><option value="nombre" ${ORDEN === 'nombre' ? 'selected' : ''}>Por nombre (A-Z)</option></select></div>
    <div class="chips">${chips}</div>
    <div class="bloque" style="padding:4px 14px">
      ${lista.map(x => filaCliente(x.c, `<div class="der">${pillEstado(x.e)}${x.e.debe ? `<div class="num" style="font-size:13px;color:var(--rojo);margin-top:2px">${fmt(x.e.debe)}</div>` : ''}<div class="hasta">${hastaTxt(x.h, x.e)}</div>${pillLic(x.l) && x.l.k ? `<div style="margin-top:3px">${pillLic(x.l)}</div>` : ''}</div>`)).join('') || '<div class="vacio">Nadie con ese filtro.</div>'}
    </div>
    <button class="fab" id="btnNuevoCli" style="background:var(--pri)">＋ Cliente</button>`;
  $('#btnNuevoCli').onclick = () => formCliente();
  $('#orden').onchange = e => { ORDEN = e.target.value; localStorage.setItem('ctrl_orden', ORDEN); render(); };
  $$('[data-chip]').forEach(b => b.onclick = () => { FILTRO = b.dataset.chip; render(); });
  enlazarBuscar();
  enlazarFilas();
}
function enlazarBuscar() {
  const inp = $('#buscar'); if (!inp) return;
  inp.oninput = () => { BUSCAR = inp.value; const pos = inp.selectionStart; render(); const n = $('#buscar'); n.focus(); n.setSelectionRange(pos, pos); };
}

/* ---------- cobros ---------- */
const nombreCobro = p => { const c = cli(p.cliente_id); return c ? titulo(c) : (p.cliente_nombre || ''); };
const cubreTxt = p => { const n = Math.max(1, +p.meses || 1); const fin = addMes(p.periodo, n - 1); return n === 1 ? mesLargo(p.periodo) : `${mesTxt(p.periodo)} a ${mesTxt(fin)} (${n} meses)`; };
function vCobros() {
  const q = sinAcentos(BUSCAR);
  const lista = DATOS.pagos.slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.creado || '').localeCompare(a.creado || ''))
    .filter(p => !q || sinAcentos(nombreCobro(p)).includes(q)).slice(0, 300);
  let mesAnt = '';
  const filas = lista.map(p => {
    const m = (p.fecha || '').slice(0, 7); const cab = m !== mesAnt ? `<div class="dia">${mesLargo(m)}</div>` : ''; mesAnt = m;
    const fin = p.periodo ? finMes(addMes(p.periodo, Math.max(1, +p.meses || 1) - 1)) : '';
    return cab + `<div class="fila" data-pago="${p.id}"><div class="m"><b>${esc(nombreCobro(p))}</b>
      <small>${fecha(p.fecha)} · ${esc(p.medio || '')} · cobró ${esc(p.cobro_por || '')}${p.comprobante_id ? ' · <span class="clip">📎 comprobante</span>' : ''}</small>
      <small>Cubre ${cubreTxt(p)}${fin ? ` · hasta <b>${fecha(fin)}</b>` : ''}</small></div>
      <span class="num"><b>${fmt(p.monto)}</b></span></div>`;
  }).join('');
  $('#main').innerHTML = `
    <input class="buscar" id="buscar" placeholder="Buscar cliente o comercio" value="${esc(BUSCAR)}">
    <div class="bloque" style="padding:4px 14px">${filas || '<div class="vacio">Todavía no hay cobros anotados.</div>'}</div>
    <button class="fab" id="btnCobro">＋ Registrar cobro</button>`;
  $('#btnCobro').onclick = () => formCobro();
  enlazarBuscar();
  $$('[data-pago]').forEach(r => r.onclick = () => detalleCobro(DATOS.pagos.find(p => p.id === r.dataset.pago)));
}

/* ---------- reparto entre socios y gastos ---------- */
function gastosDelMes(m) {
  return DATOS.gastos.filter(g => g.mensual ? (g.desde || '0000-00') <= m && (!g.hasta || g.hasta >= m) : (g.fecha || '').startsWith(m));
}
function reparto(m) {
  const ss = nombresSocios().slice(0, 2);
  const pagos = DATOS.pagos.filter(p => (p.fecha || '').startsWith(m));
  const gastos = gastosDelMes(m);
  const ingresos = pagos.reduce((s, p) => s + (+p.monto || 0), 0);
  const totGastos = gastos.reduce((s, g) => s + (+g.monto || 0), 0);
  const neto = ingresos - totGastos, mitad = neto / 2;
  const reps = DATOS.repartos.filter(r => r.mes === m);
  const sinAsignar = pagos.filter(p => !ss.includes(p.cobro_por)).reduce((s, p) => s + (+p.monto || 0), 0);
  const porSocio = ss.map(n => {
    const cobro = pagos.filter(p => p.cobro_por === n).reduce((s, p) => s + (+p.monto || 0), 0);
    const pagoG = gastos.filter(g => g.pago_por === n).reduce((s, g) => s + (+g.monto || 0), 0);
    const paso = reps.filter(r => r.de === n).reduce((s, r) => s + (+r.monto || 0), 0);
    const recibio = reps.filter(r => r.a === n).reduce((s, r) => s + (+r.monto || 0), 0);
    const tiene = cobro - pagoG - paso + recibio;
    return { n, cobro, pagoG, paso, recibio, tiene, dif: tiene - mitad };
  });
  let pasa = null;
  if (porSocio.length === 2) {
    const [a, b] = porSocio;
    if (a.dif > 0.5) pasa = { de: a.n, a: b.n, monto: Math.round(a.dif * 100) / 100 };
    else if (b.dif > 0.5) pasa = { de: b.n, a: a.n, monto: Math.round(b.dif * 100) / 100 };
  }
  return { m, pagos, gastos, ingresos, totGastos, neto, mitad, porSocio, reps, pasa, sinAsignar };
}
function vReparto() {
  const r = reparto(MES_REP);
  const hist = rangoMeses(addMes(mesHoy(), -5), mesHoy()).reverse().map(m => ({ m, r: reparto(m) }));
  const pend = hist.filter(x => x.r.pasa && x.m !== MES_REP);
  $('#main').innerHTML = `
    <div class="barra"><button class="btn chico" id="mAnt">◀</button><input type="month" id="mesRep" class="buscar" value="${MES_REP}" style="flex:0 1 180px;margin:0"><button class="btn chico" id="mSig">▶</button></div>
    <div class="kpis">
      <div class="kpi verde"><small>Entró (cobros)</small><b class="num">${fmt(r.ingresos)}</b><small>${r.pagos.length} cobros</small></div>
      <div class="kpi rojo"><small>Gastos</small><b class="num">${fmt(r.totGastos)}</b></div>
      <div class="kpi"><small>Queda para repartir</small><b class="num">${fmt(r.neto)}</b></div>
      <div class="kpi amar"><small>A cada uno (mitad)</small><b class="num">${fmt(r.mitad)}</b></div>
    </div>
    <div class="pasa">${r.pasa ? `<small>Para quedar mitad y mitad en ${mesLargo(MES_REP)}</small><b>${esc(r.pasa.de)} le pasa ${fmt(r.pasa.monto)} a ${esc(r.pasa.a)}</b>
      <div class="acciones" style="margin-bottom:0"><button class="btn chico" id="btnPase" style="background:#fff;color:var(--top);border:0;font-weight:700">✔ Ya se lo pasó</button></div>` : `<small>${mesLargo(MES_REP)}</small><b>Están parejos ✔</b>`}</div>
    ${r.sinAsignar ? `<div class="aviso" style="margin:0 0 12px">Hay ${fmt(r.sinAsignar)} cobrados por "Otro" o sin anotar quién cobró: no entran en la cuenta de cada uno. Tocá el cobro en Cobros para corregir quién lo cobró.</div>` : ''}
    <div class="mitad">${r.porSocio.map(s => `<div class="socio-card"><b class="n">${esc(s.n)}</b>
      <div><span>Cobró</span><span class="num">${fmt(s.cobro)}</span></div>
      <div><span>Gastos</span><span class="num">- ${fmt(s.pagoG)}</span></div>
      ${s.paso ? `<div><span>Le pasó</span><span class="num">- ${fmt(s.paso)}</span></div>` : ''}
      ${s.recibio ? `<div><span>Recibió</span><span class="num">+ ${fmt(s.recibio)}</span></div>` : ''}
      <div class="t"><span>Tiene</span><span class="num">${fmt(s.tiene)}</span></div>
      <div><span>Le toca</span><span class="num">${fmt(r.mitad)}</span></div></div>`).join('')}</div>
    <div class="bloque"><h3>Gastos de ${mesLargo(MES_REP)} <button class="btn chico der" id="btnGasto">＋ Gasto</button></h3>
      ${r.gastos.map(g => `<div class="fila" data-gasto="${g.id}"><div class="m"><b>${esc(g.concepto)}</b><small>${g.mensual ? 'Todos los meses' + (g.hasta ? ' hasta ' + mesTxt(g.hasta) : '') : fecha(g.fecha)} · pagó ${esc(g.pago_por || '')}</small></div><span class="num"><b>${fmt(g.monto)}</b></span></div>`).join('') || '<div class="vacio">Sin gastos este mes.</div>'}
      <div class="ayuda" style="margin-top:6px">Ej.: la suscripción de Claude. Si se repite, marcá "todos los meses" y se descuenta sola cada mes.</div>
    </div>
    ${r.reps.length ? `<div class="bloque"><h3>Plata que se pasaron en ${mesLargo(MES_REP)}</h3>
      ${r.reps.map(x => `<div class="fila" data-rep="${x.id}"><div class="m"><b>${esc(x.de)} → ${esc(x.a)}</b><small>${fecha(x.fecha)}${x.nota ? ' · ' + esc(x.nota) : ''}</small></div><span class="num"><b>${fmt(x.monto)}</b></span></div>`).join('')}</div>` : ''}
    <div class="bloque"><h3>Últimos 6 meses</h3><div class="scroll"><table class="grilla">
      <tr><th>Mes</th><th class="r">Entró</th><th class="r">Gastos</th><th class="r">Cada uno</th><th>Pendiente</th></tr>
      ${hist.map(x => `<tr data-mes="${x.m}" style="cursor:pointer"><td>${mesTxt(x.m)}</td><td class="r num">${fmt(x.r.ingresos)}</td><td class="r num">${fmt(x.r.totGastos)}</td><td class="r num">${fmt(x.r.mitad)}</td>
        <td>${x.r.pasa ? `<span class="no">${esc(x.r.pasa.de)} → ${fmt(x.r.pasa.monto)}</span>` : '<span class="ok">✔</span>'}</td></tr>`).join('')}
    </table></div>${pend.length ? `<div class="ayuda" style="margin-top:6px">Hay meses anteriores con plata pendiente de pasar: tocá el mes para verlo.</div>` : ''}</div>`;
  $('#mesRep').onchange = e => { if (e.target.value) { MES_REP = e.target.value; render(); } };
  $('#mAnt').onclick = () => { MES_REP = addMes(MES_REP, -1); render(); };
  $('#mSig').onclick = () => { MES_REP = addMes(MES_REP, 1); render(); };
  $('#btnGasto').onclick = () => formGasto();
  if ($('#btnPase')) $('#btnPase').onclick = () => formPase(r);
  $$('[data-gasto]').forEach(x => x.onclick = () => formGasto(DATOS.gastos.find(g => g.id === x.dataset.gasto)));
  $$('[data-rep]').forEach(x => x.onclick = () => borrarPase(DATOS.repartos.find(g => g.id === x.dataset.rep)));
  $$('[data-mes]').forEach(x => x.onclick = () => { MES_REP = x.dataset.mes; render(); window.scrollTo(0, 0); });
}
function formPase(r) {
  abrirModal('Anotar que se pasó la plata', `
    <div class="resalta"><b>${esc(r.pasa.de)} → ${esc(r.pasa.a)}</b><br>Reparto de ${mesLargo(r.m)}</div>
    <div class="dos siempre"><div class="campo"><label for="rMonto">Monto ($)</label><input id="rMonto" inputmode="decimal" value="${fmtN(r.pasa.monto)}"></div>
    <div class="campo"><label for="rFecha">Fecha</label><input type="date" id="rFecha" value="${hoy()}"></div></div>
    <div class="campo"><label for="rNota">Nota (opcional)</label><input id="rNota" maxlength="100" placeholder="Ej. por transferencia"></div>
    <div class="err" id="mErr"></div>`,
    [{ t: 'Cancelar', f: () => cerrarModal() }, { t: 'Guardar', c: 'verde', f: async () => {
      const monto = parseMonto($('#rMonto').value);
      if (!(monto > 0)) { $('#mErr').textContent = 'Escribí el monto.'; return; }
      await alta('repartos', { mes: r.m, de: r.pasa.de, a: r.pasa.a, monto, fecha: $('#rFecha').value || hoy(), nota: $('#rNota').value.trim(), creado: new Date().toISOString(), creado_por: quienSoy() });
      cerrarModal(); toast('Anotado');
    } }]);
}
function borrarPase(x) {
  if (!x) return;
  abrirModal('¿Borrar este pase de plata?', `<p style="margin-top:0"><b>${esc(x.de)} → ${esc(x.a)}</b> · ${fmt(x.monto)} · ${fecha(x.fecha)}</p><p class="ayuda">Borralo sólo si se anotó por error.</p>`,
    [{ t: 'Cancelar', f: () => cerrarModal() }, { t: 'Sí, borrar', c: 'rojo', f: async () => { await borrar('repartos', x.id); cerrarModal(); toast('Borrado'); } }]);
}
function formGasto(g = null) {
  const v = g || { fecha: MES_REP === mesHoy() ? hoy() : MES_REP + '-01', pago_por: quienSoy(), mensual: false, desde: MES_REP };
  abrirModal(g ? 'Gasto' : 'Nuevo gasto', `
    <div class="campo"><label for="gConcepto">Concepto</label><input id="gConcepto" maxlength="80" value="${esc(v.concepto || '')}" placeholder="Ej. Suscripción Claude"></div>
    <div class="dos siempre"><div class="campo"><label for="gMonto">Monto ($)</label><input id="gMonto" inputmode="decimal" value="${v.monto ? fmtN(v.monto) : ''}"></div>
      <div class="campo"><label for="gPor">Lo pagó</label><select id="gPor">${nombresSocios().map(n => `<option ${n === v.pago_por ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div></div>
    <div class="campo"><label style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="gMensual" style="width:auto" ${v.mensual ? 'checked' : ''}> Se repite todos los meses</label></div>
    <div id="gUnaVez" class="campo"><label for="gFecha">Fecha</label><input type="date" id="gFecha" value="${esc(v.fecha || hoy())}"></div>
    <div id="gFijo" class="dos siempre"><div class="campo"><label for="gDesde">Desde el mes</label><input type="month" id="gDesde" value="${esc(v.desde || mesHoy())}"></div>
      <div class="campo"><label for="gHasta">Hasta el mes (vacío = sigue)</label><input type="month" id="gHasta" value="${esc(v.hasta || '')}"></div></div>
    <div class="err" id="mErr"></div>`,
    [...(g ? [{ t: 'Borrar', c: 'rojo', izq: true, f: async () => { await borrar('gastos', g.id); cerrarModal(); toast('Gasto borrado'); } }] : []),
      { t: 'Cancelar', f: () => cerrarModal() }, { t: 'Guardar', c: 'pri', f: async () => {
      const concepto = $('#gConcepto').value.trim(), monto = parseMonto($('#gMonto').value), mensual = $('#gMensual').checked;
      if (!concepto) { $('#mErr').textContent = 'Escribí qué fue el gasto.'; return; }
      if (!(monto > 0)) { $('#mErr').textContent = 'Escribí el monto.'; return; }
      const data = { concepto, monto, pago_por: $('#gPor').value, mensual, fecha: mensual ? '' : $('#gFecha').value, desde: mensual ? $('#gDesde').value : '', hasta: mensual ? $('#gHasta').value : '',
        actualizado: new Date().toISOString(), actualizado_por: quienSoy() };
      if (mensual && !data.desde) { $('#mErr').textContent = 'Elegí desde qué mes.'; return; }
      if (!mensual && !data.fecha) { $('#mErr').textContent = 'Poné la fecha.'; return; }
      if (g) await cambiar('gastos', g.id, data); else await alta('gastos', { ...data, creado: new Date().toISOString() });
      cerrarModal(); toast('Gasto guardado');
    } }]);
  const vis = () => { const m = $('#gMensual').checked; $('#gUnaVez').hidden = m; $('#gFijo').hidden = !m; };
  $('#gMensual').onchange = vis; vis();
}

/* ---------- agenda ---------- */
const ordenAgenda = (a, b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.hora || '99').localeCompare(b.hora || '99');
const agendaPendientes = () => DATOS.agenda.filter(a => !a.hecho && a.fecha <= hoy() && (!a.para || a.para === 'Los dos' || a.para === quienSoy()));
const TIPOS_AG = ['Visita', 'Instalación', 'Llamada', 'Cobrar', 'Renovar licencia', 'Otro'];
function filaAgenda(a) {
  const c = a.cliente_id ? cli(a.cliente_id) : null, atrasado = !a.hecho && a.fecha < hoy();
  return `<div class="fila ${a.hecho ? 'hecho' : ''}" data-ag="${a.id}"><button class="check ${a.hecho ? 'si' : ''}" data-hecho="${a.id}" title="Hecho">${a.hecho ? '✓' : ''}</button>
    <div class="m"><b>${esc(a.titulo || a.tipo || '')}</b><small>${atrasado ? '<span class="no">Atrasado · </span>' : ''}${a.fecha !== hoy() ? fecha(a.fecha) + ' ' : 'Hoy '}${a.hora ? a.hora + ' hs' : ''}${a.tipo ? ' · ' + esc(a.tipo) : ''}${c ? ' · ' + esc(titulo(c)) : ''}${a.para ? ' · ' + esc(a.para) : ''}</small>${a.nota ? `<small>${esc(a.nota)}</small>` : ''}</div></div>`;
}
function vAgenda() {
  const h = hoy(), todos = DATOS.agenda.slice().sort(ordenAgenda);
  const atras = todos.filter(a => !a.hecho && a.fecha < h);
  const prox = todos.filter(a => a.fecha >= h && !a.hecho);
  const hechos = todos.filter(a => a.hecho).reverse().slice(0, 15);
  let dAnt = '';
  const porDia = prox.map(a => { const cab = a.fecha !== dAnt ? `<div class="dia">${a.fecha === h ? 'Hoy · ' : a.fecha === addDias(h, 1) ? 'Mañana · ' : ''}${diaTxt(a.fecha)}</div>` : ''; dAnt = a.fecha; return cab + filaAgenda(a); }).join('');
  $('#main').innerHTML = `
    ${atras.length ? `<div class="bloque"><h3 class="no">Atrasado (sin hacer)</h3>${atras.map(filaAgenda).join('')}</div>` : ''}
    <div class="bloque"><h3>Próximo</h3>${porDia || '<div class="vacio">No hay nada anotado. Tocá "＋ Anotar".</div>'}</div>
    ${hechos.length ? `<div class="bloque"><h3>Hechos (últimos)</h3>${hechos.map(filaAgenda).join('')}</div>` : ''}
    <button class="fab" id="btnAg">＋ Anotar</button>`;
  $('#btnAg').onclick = () => formAgenda();
  enlazarFilas();
}
function formAgenda(a = null, cliente_id = '') {
  const v = a || { fecha: hoy(), hora: '', tipo: 'Visita', para: quienSoy(), cliente_id };
  const cs = DATOS.clientes.filter(c => c.activo !== false || c.id === v.cliente_id).sort((x, y) => persona(x).localeCompare(persona(y), 'es'));
  abrirModal(a ? 'Agenda' : 'Anotar en la agenda', `
    <div class="campo"><label for="aTit">Qué hay que hacer</label><input id="aTit" maxlength="100" value="${esc(v.titulo || '')}" placeholder="Ej. Instalar el programa"></div>
    <div class="dos siempre"><div class="campo"><label for="aFecha">Día</label><input type="date" id="aFecha" value="${esc(v.fecha)}"></div>
      <div class="campo"><label for="aHora">Hora (opcional)</label><input type="time" id="aHora" value="${esc(v.hora || '')}"></div></div>
    <div class="dos siempre"><div class="campo"><label for="aTipo">Tipo</label><select id="aTipo">${TIPOS_AG.map(t => `<option ${t === v.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="campo"><label for="aPara">Para</label><select id="aPara">${[...nombresSocios(), 'Los dos'].map(t => `<option ${t === v.para ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
    <div class="campo"><label for="aCli">Cliente (opcional)</label><select id="aCli"><option value="">— Ninguno —</option>${cs.map(c => `<option value="${c.id}" ${c.id === v.cliente_id ? 'selected' : ''}>${esc(titulo(c))}</option>`).join('')}</select></div>
    <div class="campo"><label for="aNota">Nota</label><textarea id="aNota">${esc(v.nota || '')}</textarea></div>
    <div class="err" id="mErr"></div>`,
    [...(a ? [{ t: 'Borrar', c: 'rojo', izq: true, f: async () => { await borrar('agenda', a.id); cerrarModal(); toast('Borrado de la agenda'); } }] : []),
      { t: 'Cancelar', f: () => cerrarModal() }, { t: 'Guardar', c: 'pri', f: async () => {
      const t = $('#aTit').value.trim(), f = $('#aFecha').value;
      if (!t) { $('#mErr').textContent = 'Escribí qué hay que hacer.'; return; }
      if (!f) { $('#mErr').textContent = 'Elegí el día.'; return; }
      const data = { titulo: t, fecha: f, hora: $('#aHora').value, tipo: $('#aTipo').value, para: $('#aPara').value, cliente_id: $('#aCli').value, nota: $('#aNota').value.trim(),
        actualizado: new Date().toISOString(), actualizado_por: quienSoy() };
      if (a) await cambiar('agenda', a.id, data); else await alta('agenda', { ...data, hecho: false, creado: new Date().toISOString(), creado_por: quienSoy() });
      cerrarModal(); toast('Anotado en la agenda');
    } }]);
}

/* ---------- informes ---------- */
function datosInforme() {
  const h = hoy(), mes = mesHoy();
  const meses = rangoMeses(addMes(mes, -(PERIODO - 1)), mes);
  const activos = DATOS.clientes.filter(c => c.activo !== false);
  const filas = meses.map(m => {
    const cobrado = DATOS.pagos.filter(p => (p.fecha || '').startsWith(m)).reduce((s, p) => s + (+p.monto || 0), 0);
    const esperado = activos.filter(c => c.primer_mes && c.primer_mes <= m).reduce((s, c) => s + (+c.cuota || 0), 0);
    const pagaron = activos.filter(c => c.primer_mes && c.primer_mes <= m && cubierto(c, pagosDe(c), m)).length;
    const debian = activos.filter(c => c.primer_mes && c.primer_mes <= m && !cubierto(c, pagosDe(c), m)).length;
    return { m, cobrado, esperado, pagaron, debian, futuro: m > h.slice(0, 7) };
  });
  const matriz = activos.map(c => ({ c, celdas: meses.map(m => !c.primer_mes || c.primer_mes > m ? '' : m > h.slice(0, 7) ? '–' : cubierto(c, pagosDe(c), m) ? 'ok' : 'no') }))
    .sort((a, b) => persona(a.c).localeCompare(persona(b.c), 'es'));
  const pagosPeriodo = DATOS.pagos.filter(p => p.fecha && p.fecha >= meses[0] + '-01' && p.fecha <= h);
  const porSocio = {};
  pagosPeriodo.forEach(p => { const k = p.cobro_por || 'Sin anotar'; porSocio[k] = (porSocio[k] || 0) + (+p.monto || 0); });
  const dias = pagosPeriodo.map(p => +p.fecha.slice(8, 10)).sort((a, b) => a - b);
  const mediana = dias.length ? dias[Math.floor(dias.length / 2)] : null;
  const promedio = dias.length ? Math.round(dias.reduce((s, d) => s + d, 0) / dias.length) : null;
  const debeTotal = activos.reduce((s, c) => s + estado(c).debe, 0);
  return { meses, filas, matriz, porSocio, mediana, promedio, debeTotal, cuantosDeben: activos.filter(c => estado(c).k === 'debe').length, mesActual: filas[filas.length - 1] };
}
function vInformes() {
  const d = datosInforme(), ma = d.mesActual;
  const socioFilas = Object.entries(d.porSocio).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="fila" style="cursor:default"><div class="m"><b>${esc(k)}</b></div><span class="num"><b>${fmt(v)}</b></span></div>`).join('') || '<div class="vacio">No hay cobros en el período.</div>';
  const porProg = {};
  DATOS.clientes.filter(c => c.activo !== false).forEach(c => { const k = c.programa || 'Sin programa'; porProg[k] = (porProg[k] || 0) + 1; });
  $('#main').innerHTML = `
    <div class="barra"><select id="periodo" class="buscar" style="width:auto;flex:0 0 auto">
        <option value="6" ${PERIODO === 6 ? 'selected' : ''}>Últimos 6 meses</option>
        <option value="12" ${PERIODO === 12 ? 'selected' : ''}>Últimos 12 meses</option></select></div>
    <div class="kpis">
      <div class="kpi verde"><small>Cobrado en ${mesTxt(mesHoy())}</small><b class="num">${fmt(ma.cobrado)}</b></div>
      <div class="kpi"><small>Cuotas que deberían entrar</small><b class="num">${fmt(ma.esperado)}</b></div>
      <div class="kpi rojo"><small>Nos deben en total</small><b class="num">${fmt(d.debeTotal)}</b><small>${d.cuantosDeben} clientes</small></div>
      <div class="kpi"><small>Día del mes que pagan</small><b class="num">${d.mediana ? 'día ' + d.mediana : '–'}</b><small>${d.promedio ? 'promedio: día ' + d.promedio : 'sin cobros en el período'}</small></div>
    </div>
    <div class="bloque"><h3>Por mes</h3>
      <div class="scroll"><table class="grilla"><tr><th>Mes</th><th class="r">Cobrado</th><th class="r">Esperado</th><th class="r">Diferencia</th><th>Pagaron</th><th>Debían</th></tr>
      ${d.filas.slice().reverse().map(f => `<tr><td>${mesTxt(f.m)}${f.futuro ? ' <small>(futuro)</small>' : ''}</td><td class="r num">${fmt(f.cobrado)}</td><td class="r num">${fmt(f.esperado)}</td>
        <td class="r num ${f.futuro ? '' : (f.cobrado - f.esperado >= 0 ? 'ok' : 'no')}">${f.futuro ? '–' : fmt(f.cobrado - f.esperado)}</td><td>${f.pagaron}</td><td>${f.futuro ? '–' : f.debian}</td></tr>`).join('')}
      </table></div>
      <div class="ayuda" style="margin-top:6px">"Esperado" suma las cuotas de los clientes que ya debían pagar ese mes. "Debían" son los que no tenían ese mes cubierto.</div>
    </div>
    <div class="bloque"><h3>Quién cobró (en el período)</h3>${socioFilas}</div>
    <div class="bloque"><h3>Clientes por programa</h3>${Object.entries(porProg).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="fila" style="cursor:default"><div class="m"><b>${esc(k)}</b></div><span class="num"><b>${v}</b></span></div>`).join('')}</div>
    <div class="bloque"><h3>Clientes mes por mes</h3>
      <div class="ayuda" style="margin-bottom:6px">✔ pagó · ✗ debe · – mes que todavía no llegó · vacío = antes de empezar a pagar</div>
      <div class="scroll"><table class="grilla"><tr><th>Cliente</th>${d.meses.map(m => `<th>${MESES[+m.slice(5) - 1].slice(0, 3)}<br><small>${m.slice(2, 4)}</small></th>`).join('')}</tr>
      ${d.matriz.map(r => `<tr data-cli="${r.c.id}" style="cursor:pointer"><td>${esc(persona(r.c))}${comercio(r.c) ? `<br><small class="ayuda">${esc(comercio(r.c))}</small>` : ''}</td>${r.celdas.map(v => `<td class="${v === 'ok' ? 'ok' : v === 'no' ? 'no' : 'vacio2'}">${v === 'ok' ? '✔' : v === 'no' ? '✗' : v}</td>`).join('')}</tr>`).join('')}
      </table></div>
    </div>`;
  $('#periodo').onchange = e => { PERIODO = +e.target.value; render(); };
  enlazarFilas();
}

/* ---------- configuración ---------- */
const PALETAS = [['', 'RoFac', '#1f5aa6'], ['verde', 'Verde', '#0e7c66'], ['lila', 'Lila', '#7b4fb8'], ['coral', 'Coral', '#d0603a'], ['grafito', 'Grafito', '#3f4a59']];
function apariencia() { try { return JSON.parse(localStorage.getItem('ctrl_apariencia') || '{}'); } catch (e) { return {}; } }
function aplicarApariencia(a) {
  localStorage.setItem('ctrl_apariencia', JSON.stringify(a));
  if (a.pal) document.documentElement.dataset.pal = a.pal; else delete document.documentElement.dataset.pal;
  if (a.oscuro) document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
}
function vConfig() {
  const quien = quienSoy(), ap = apariencia(), aj = ajustes();
  $('#main').innerHTML = `
    <div class="bloque"><h3>Quién usa este celular</h3>
      <div class="fila" style="cursor:default"><div class="avatar" style="background:${colorDe(quien)}">${esc(iniciales(quien))}</div><div class="m"><b>${esc(quien)}</b><small>Se usa para anotar quién cobra, quién paga y la agenda.</small></div>
      <button class="btn chico" id="cfCambiarQuien">Cambiar</button></div>
    </div>
    <div class="bloque"><h3>Colores</h3>
      <div class="ap-colores">${PALETAS.map(([k, t, col]) => `<button class="ap-color ${(ap.pal || '') === k ? 'act' : ''}" data-pal="${k}"><i style="background:${col}"></i>${t}</button>`).join('')}</div>
      <div class="campo" style="margin-top:12px"><label style="display:flex;gap:8px;align-items:center;color:var(--txt)"><input type="checkbox" id="cfOscuro" style="width:auto" ${ap.oscuro ? 'checked' : ''}> Modo oscuro</label></div>
      <div class="ayuda">Los colores se guardan en este celular nomás.</div>
    </div>
    <div class="bloque"><h3>Corregir nombres de los clientes</h3>
      <div class="ayuda" style="margin-bottom:8px">Pone arriba el nombre de la persona y abajo el comercio, para los ${CORRECCION.length} clientes de la planilla. No toca cobros ni claves. Los que no tienen comercio quedan para completar.</div>
      ${aj.correccion_nombres ? `<div class="resalta">Ya se aplicó el ${fecha(aj.correccion_nombres.slice(0, 10))}${aj.correccion_por ? ' (' + esc(aj.correccion_por) + ')' : ''}.</div>` : ''}
      <div class="acciones"><button class="btn ${aj.correccion_nombres ? '' : 'pri'}" id="btnCorregir">${aj.correccion_nombres ? 'Aplicar de nuevo' : 'Aplicar corrección de nombres'}</button></div>
      <div id="corrResultado" class="ayuda"></div>
    </div>
    <div class="bloque"><h3>Importar la planilla</h3>
      <div class="ayuda" style="margin-bottom:8px">Subí el Excel de clientes (la hoja Clientes). Los que ya estén (mismo nombre y programa) no se repiten.</div>
      <input type="file" id="cfArchivo" accept=".xlsx">
      <div class="acciones"><button class="btn pri" id="btnImportar">Importar clientes</button></div>
      <div id="cfResultado" class="ayuda"></div>
    </div>
    <div class="bloque"><h3>Copia de seguridad</h3>
      <div class="ayuda" style="margin-bottom:8px">Baja un Excel con clientes, cobros, gastos, reparto y agenda. Guardalo de vez en cuando. (Los comprobantes no van en el Excel: quedan en la nube.)</div>
      <div class="acciones"><button class="btn" id="btnExportar">Descargar copia (Excel)</button></div>
    </div>
    <div class="bloque"><h3>Conexión</h3>
      <div class="ayuda">${MODO === 'nube' ? 'Conectada a la nube: los dos socios ven los mismos datos.' : 'Modo local: los datos quedan solo en este aparato. Para compartir con tu socio hay que configurar Firebase (ver LEEME.txt).'}</div>
      ${MODO === 'nube' ? '<div class="acciones"><button class="btn" id="btnSalir">Cerrar sesión</button></div>' : ''}
      <div class="ayuda" style="margin-top:8px">RoFac Clientes v${VERSION}</div>
    </div>`;
  $('#cfCambiarQuien').onclick = () => { localStorage.removeItem('ctrl_quien'); render(); };
  $$('.ap-color[data-pal]').forEach(b => b.onclick = () => { aplicarApariencia({ ...apariencia(), pal: b.dataset.pal }); render(); });
  $('#cfOscuro').onchange = e => { aplicarApariencia({ ...apariencia(), oscuro: e.target.checked }); };
  $('#btnCorregir').onclick = aplicarCorreccion;
  $('#btnImportar').onclick = importarPlanilla;
  $('#btnExportar').onclick = exportarCopia;
  if ($('#btnSalir')) $('#btnSalir').onclick = () => FB.fs.signOut(FB.auth);
}

/* Corrección de nombres (05/12/2026): [nombre cargado, programa cargado, persona, comercio, programa nuevo]. '' = comercio para completar. */
const CORRECCION = [
  ['KINETFIT', 'Kinesiología', 'Lázaro Gómez', 'KINETFIT'],
  ['ARES', 'Gimnasio', 'Alejandro Allaman', 'ARES'],
  ['NADIA ACADEMIA', 'Academia', 'Nadia Krilich', 'Nadia Academia'],
  ['MI HERENCIA', 'Distribuidora', 'Lampiño', 'Mi Herencia'],
  ['TAMARA SEQUEIRA', 'Odontología', 'Tamara Sequeira', ''],
  ['Ely Accesorios', 'Joyería', 'José Vallejos', 'Ely Accesorios'],
  ['ZAYVA', 'Joyería', 'José Vallejos', 'ZAYVA'],
  ['Sole BLOECK', 'Nutrición', 'Sole Bloeck', ''],
  ['RODRIGO ALMIRON', 'Veterinaria', 'Rodrigo Almirón', ''],
  ['RODRIGO ALMIRON', 'Presupuestos de obra', 'Rodrigo Almirón', ''],
  ['JABALI1', 'Supermercado', 'Karen Pereyra', 'Jabalí 1'],
  ['JABALI2', 'Supermercado', 'Karen Pereyra', 'Jabalí 2'],
  ['Crow Drinks', 'Supermercado', 'Mateo Krilich', 'Crow Drinks'],
  ['ROBER RIMER', 'Motos', 'Rober Rimer', ''],
  ['agarrate catalina jesica', 'viandas', 'Jésica', 'Agarrate Catalina', 'Viandas'],
  ['Tiempo relax', 'Otro', 'Camila Redchuk', 'Tiempo Relax', 'Estética'],
  ['Clinica Dental del Carmen', 'Odontología', 'Andrea Dip', 'Clínica Dental del Carmen']
];
async function aplicarCorreccion() {
  $('#corrResultado').textContent = 'Corrigiendo…';
  let ok = 0; const falta = [];
  for (const [nom, prog, per, com, progNuevo] of CORRECCION) {
    const c = DATOS.clientes.find(x => sinAcentos(x.nombre) === sinAcentos(nom) && [x.programa, x.programa_antes].some(p => sinAcentos(p) === sinAcentos(prog)));
    if (!c) { falta.push(`${nom} (${prog})`); continue; }
    const data = { persona: per, comercio: com, contacto: per, actualizado: new Date().toISOString(), actualizado_por: quienSoy() };
    if (progNuevo && c.programa !== progNuevo) { data.programa = progNuevo; data.programa_antes = c.programa; }
    await cambiar('clientes', c.id, data); ok++;
  }
  await fijar('ajustes', 'general', { correccion_nombres: new Date().toISOString(), correccion_por: quienSoy() });
  $('#corrResultado').textContent = `Listo: ${ok} clientes corregidos.` + (falta.length ? ` No encontré: ${falta.join(', ')} (corregilos a mano).` : '');
  toast('Nombres corregidos');
}

/* ---------- ¿quién sos? (una sola vez por celular) ---------- */
function quienGuardado() { const g = localStorage.getItem('ctrl_quien'); return g && nombresSocios().includes(g) ? g : ''; }
function quienSoy() { return quienGuardado() || nombresSocios()[0] || ''; }
function pantallaElegir() {
  mostrarApp(false);
  $('#main').innerHTML = `<div class="elegir"><img src="logo.png" alt=""><h2>¿Quién sos?</h2>
    <div class="ayuda">Se elige una sola vez en este celular. Después se puede cambiar en Configuración.</div>
    ${nombresSocios().map(n => `<button class="socio-btn" data-soy="${esc(n)}">${esc(n)}</button>`).join('')}</div>`;
  $$('[data-soy]').forEach(b => b.onclick = () => { localStorage.setItem('ctrl_quien', b.dataset.soy); mostrarApp(true); VISTA = 'inicio'; render(); toast('¡Hola, ' + b.dataset.soy + '!'); });
}
function enlazarFilas() {
  $$('[data-cli]').forEach(r => r.onclick = () => { const c = cli(r.dataset.cli); if (c) formCliente(c); });
  $$('[data-ag]').forEach(r => r.onclick = e => { if (e.target.closest('[data-hecho]')) return; const a = DATOS.agenda.find(x => x.id === r.dataset.ag); if (a) formAgenda(a); });
  $$('[data-hecho]').forEach(b => b.onclick = async e => { e.stopPropagation(); const a = DATOS.agenda.find(x => x.id === b.dataset.hecho); if (!a) return;
    await cambiar('agenda', a.id, { hecho: !a.hecho, hecho_por: quienSoy(), hecho_el: new Date().toISOString() }); if (!a.hecho) toast('¡Hecho!'); });
}

/* ---------- formulario de cliente ---------- */
const PROGRAMAS = ['Gimnasio', 'Supermercado', 'Farmacia', 'Kinesiología', 'Odontología', 'Distribuidora', 'Academia', 'Nutrición', 'Veterinaria', 'Joyería', 'Corralón', 'Motos', 'Estética', 'Viandas', 'Presupuestos de obra', 'Otro'];
const telWa = t => { let d = String(t || '').replace(/\D/g, ''); if (!d) return ''; if (d.startsWith('0')) d = d.slice(1); d = d.replace(/^(\d{2,4})15/, '$1'); if (!d.startsWith('54')) d = '549' + d; return d; };
function formCliente(c = null) {
  const v = c || { activo: true };
  const campo = (id, lab, val, tipo = 'text', extra = '') => `<div class="campo"><label for="${id}">${lab}</label><input id="${id}" type="${tipo}" value="${esc(val ?? '')}" ${extra}></div>`;
  const progs = [...new Set([...PROGRAMAS, v.programa].filter(Boolean))];
  const e = c ? estado(c) : null, h = c ? activoHasta(c) : null, wa = telWa(v.telefono);
  abrirModal(c ? 'Cliente' : 'Nuevo cliente', `
    ${c ? `<div class="resalta">${pillEstado(e)} ${h ? hastaTxt(h, e) : ''}${e.debe ? ` · debe <b>${fmt(e.debe)}</b>` : ''}</div>` : ''}
    <div class="campo"><label for="fPersona">Nombre y apellido (persona)</label><input id="fPersona" value="${esc(c ? persona(c) : '')}" maxlength="80"></div>
    <div class="campo"><label for="fComercio">Nombre del comercio</label><input id="fComercio" value="${esc(c ? comercio(c) : '')}" maxlength="80" placeholder="${c && !comercio(c) ? 'Falta completar' : 'Ej. KINETFIT'}"></div>
    <div class="dos siempre">
      <div class="campo"><label for="fPrograma">Programa</label><select id="fPrograma"><option value="">—</option>${progs.map(p => `<option ${p === v.programa ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
      <div class="campo"><label for="fActivo">Estado</label><select id="fActivo"><option value="1" ${v.activo !== false ? 'selected' : ''}>Activo</option><option value="0" ${v.activo === false ? 'selected' : ''}>Dado de baja</option></select></div>
    </div>
    <div class="campo"><label for="fTel">Teléfono</label><input id="fTel" type="tel" value="${esc(v.telefono || '')}">
      ${wa ? `<div class="acciones" style="margin:6px 0 0"><a class="btn chico verde" href="https://wa.me/${wa}" target="_blank" rel="noopener" style="text-decoration:none">WhatsApp</a>
        ${c ? '<button class="btn chico" id="fAgenda" type="button">＋ Agenda</button><button class="btn chico" id="fCobrar" type="button">＄ Registrar cobro</button>' : ''}</div>` : (c ? '<div class="acciones" style="margin:6px 0 0"><button class="btn chico" id="fAgenda" type="button">＋ Agenda</button><button class="btn chico" id="fCobrar" type="button">＄ Registrar cobro</button></div>' : '')}</div>
    <div class="sub">Licencia</div>
    <div class="dos">
      ${campo('fCodigo', 'Código de equipo', v.codigo_equipo)}
      ${campo('fVence', 'Licencia vence', v.licencia_vence, 'date')}
    </div>
    <div class="campo"><label for="fClave">Clave entregada al cliente</label><textarea id="fClave" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px">${esc(v.clave || '')}</textarea>
      <div class="acciones" style="margin:6px 0 0"><button class="btn chico" id="fCopiar" type="button">Copiar clave</button></div></div>
    <div class="sub">Cuotas y pagos</div>
    <div class="dos siempre">
      ${campo('fAlta', 'Alta', v.alta, 'date')}
      ${campo('fPrueba', 'Prueba gratis hasta', v.prueba_hasta, 'date')}
    </div>
    <div class="dos siempre">
      ${campo('fCuota', 'Cuota mensual ($)', v.cuota ?? '', 'text', 'inputmode="decimal" placeholder="Ej. 50000"')}
      ${campo('fPrimer', 'Primer mes que paga', v.primer_mes, 'month')}
    </div>
    <div class="dos siempre">
      ${campo('fPagado', 'Pagó hasta (mes)', v.pagado_hasta, 'month')}
      ${campo('fMesesGratis', 'Meses gratis', v.meses_gratis ?? '', 'text', 'inputmode="numeric"')}
    </div>
    <div class="ayuda">"Pagó hasta" marca los meses ya pagados antes de empezar a usar la app. Después, cada cobro se anota en Cobros.</div>
    <div class="campo" style="margin-top:8px"><label for="fNotas">Notas</label><textarea id="fNotas">${esc(v.notas || '')}</textarea></div>
    ${c ? `<div class="sub">Últimos cobros</div>${pagosDe(c).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).slice(0, 6).map(p => `<div class="fila" style="cursor:default"><div class="m"><b>${fecha(p.fecha)} · ${fmt(p.monto)}</b><small>Cubre ${cubreTxt(p)}${p.comprobante_id ? ' · 📎' : ''}</small></div></div>`).join('') || '<div class="vacio">Sin cobros todavía.</div>'}` : ''}
    <div class="err" id="mErr"></div>`,
    [
      ...(c ? [{ t: 'Borrar', c: 'rojo', izq: true, f: () => confirmarBorrarCliente(c) }] : []),
      { t: 'Cancelar', f: () => cerrarModal() },
      { t: 'Guardar', c: 'pri', f: async () => guardarCliente(c) }
    ]);
  const cp = $('#fCopiar'); if (cp) cp.onclick = async () => { const t = $('#fClave').value; try { await navigator.clipboard.writeText(t); toast('Clave copiada'); } catch (e2) { $('#fClave').select(); document.execCommand('copy'); toast('Clave copiada'); } };
  if ($('#fAgenda')) $('#fAgenda').onclick = () => formAgenda(null, c.id);
  if ($('#fCobrar')) $('#fCobrar').onclick = () => formCobro(c.id);
  if (!c) setTimeout(() => { const f = $('#fPersona'); if (f) f.focus(); }, 60);
}

async function guardarCliente(c) {
  const per = $('#fPersona').value.trim(), com = $('#fComercio').value.trim();
  if (!per && !com) { $('#mErr').textContent = 'Escribí el nombre de la persona.'; return; }
  const nombre = com || per;
  const cuota = parseMonto($('#fCuota').value || 0);
  if (!(cuota >= 0)) { $('#mErr').textContent = 'La cuota tiene que ser un número.'; return; }
  const dup = DATOS.clientes.find(x => x.id !== (c && c.id) && llave(x.nombre, x.programa) === llave(nombre, $('#fPrograma').value));
  if (dup) { $('#mErr').textContent = 'Ya hay un cliente con ese nombre y programa.'; return; }
  const data = {
    nombre, persona: per || com, comercio: com, programa: $('#fPrograma').value, contacto: per, telefono: $('#fTel').value.trim(),
    activo: $('#fActivo').value === '1', codigo_equipo: $('#fCodigo').value.trim(), licencia_vence: $('#fVence').value,
    clave: $('#fClave').value.trim(), alta: $('#fAlta').value, prueba_hasta: $('#fPrueba').value, cuota,
    primer_mes: $('#fPrimer').value, pagado_hasta: $('#fPagado').value, meses_gratis: +$('#fMesesGratis').value || 0,
    notas: $('#fNotas').value.trim(), actualizado: new Date().toISOString(), actualizado_por: quienSoy()
  };
  if (c) await cambiar('clientes', c.id, data); else await alta('clientes', { ...data, creado: new Date().toISOString() });
  cerrarModal(); toast(c ? 'Cliente guardado' : 'Cliente anotado');
}

function confirmarBorrarCliente(c) {
  const pagos = pagosDe(c).length;
  abrirModal('¿Borrar este cliente?', `<p style="margin-top:0"><b>${esc(titulo(c))}</b></p>
    <p class="ayuda">${pagos ? `Tiene ${pagos} cobros anotados: también se borran. ` : ''}Si solo dejó de ser cliente, mejor marcalo como "Dado de baja".</p>`,
    [{ t: 'Cancelar', f: () => formCliente(c) }, { t: 'Sí, borrar', c: 'rojo', f: async () => {
      for (const p of pagosDe(c)) { if (p.comprobante_id) await borrar('comprobantes', p.comprobante_id).catch(() => {}); await borrar('pagos', p.id); }
      await borrar('clientes', c.id); cerrarModal(); toast('Cliente borrado');
    } }]);
}

/* ---------- cobros: registrar, ver, comprobante ---------- */
function formCobro(clienteId = '') {
  const activos = DATOS.clientes.filter(c => c.activo !== false).sort((a, b) => persona(a).localeCompare(persona(b), 'es'));
  if (!activos.length) { toast('Primero cargá un cliente'); return; }
  const socioSel = quienSoy();
  const otros = [...nombresSocios(), 'Otro'];
  abrirModal('Registrar cobro', `
    <div class="campo"><label for="cCliente">Cliente</label><select id="cCliente">${activos.map(c => `<option value="${c.id}" ${c.id === clienteId ? 'selected' : ''}>${esc(titulo(c))}${c.cuota ? ' · ' + fmt(c.cuota) : ''}</option>`).join('')}</select></div>
    <div class="ayuda" id="cAyuda" style="margin:-4px 0 8px"></div>
    <div class="dos siempre">
      <div class="campo"><label for="cMeses">Cantidad de meses</label><input type="number" id="cMeses" value="1" min="1" max="36" inputmode="numeric"></div>
      <div class="campo"><label for="cPeriodo">Desde el mes</label><input type="month" id="cPeriodo"></div>
    </div>
    <div class="resalta" id="cHasta"></div>
    <div class="bloque-lic">
      <div class="dos siempre">
        <div class="campo"><label for="cLic">Licencia hasta</label><input type="date" id="cLic"></div>
        <div class="campo"><label for="cClave">Clave nueva (opcional)</label><input id="cClave" autocomplete="off" autocapitalize="characters" placeholder="Pegala acá"></div>
      </div>
      <div class="ayuda" id="cLicAyuda" style="margin:-4px 0 8px"></div>
    </div>
    <div class="dos siempre">
      <div class="campo"><label for="cMonto">Monto cobrado ($)</label><input id="cMonto" inputmode="decimal"></div>
      <div class="campo"><label for="cFecha">Fecha del cobro</label><input type="date" id="cFecha" value="${hoy()}"></div>
    </div>
    <div class="dos siempre">
      <div class="campo"><label for="cMedio">Medio</label><select id="cMedio">${['Efectivo', 'Transferencia', 'Mercado Pago', 'Otro'].map(m => `<option>${m}</option>`).join('')}</select></div>
      <div class="campo"><label for="cPor">Cobró</label><select id="cPor">${otros.map(n => `<option ${n === socioSel ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    </div>
    <div class="campo"><label for="cComp">Comprobante (foto o captura de la transferencia)</label><input type="file" id="cComp" accept="image/*,application/pdf"></div>
    <div class="campo"><label for="cNota">Nota (opcional)</label><input id="cNota" maxlength="120" placeholder="Ej. le pagó 6 meses juntos"></div>
    <div class="err" id="mErr"></div>`,
    [{ t: 'Cancelar', f: () => cerrarModal() }, { t: 'Guardar cobro', c: 'verde', f: guardarCobro }]);
  const actualizar = () => {
    const c = cli($('#cCliente').value);
    const deb = debidos(c);
    if (!$('#cMeses').dataset.tocado) $('#cMeses').value = Math.min(36, Math.max(1, deb.length));
    const meses = Math.max(1, Math.min(36, Math.floor(+$('#cMeses').value || 1)));
    const h0 = activoHasta(c);
    if (!$('#cPeriodo').dataset.tocado) $('#cPeriodo').value = deb[0] || (h0 && h0.mes ? addMes(h0.mes, 1) : (c.primer_mes && c.primer_mes > mesHoy() ? c.primer_mes : mesHoy()));
    if (!$('#cMonto').dataset.tocado) $('#cMonto').value = (+c.cuota || 0) * meses ? fmtN((+c.cuota || 0) * meses) : '';
    $('#cAyuda').innerHTML = deb.length ? `<span class="no">Debe ${deb.length} ${deb.length === 1 ? 'mes' : 'meses'} (desde ${mesTxt(deb[0])}): ${fmt(deb.length * (+c.cuota || 0))}.</span>` : (h0 ? hastaTxt(h0, estado(c)) + '. No debe nada.' : 'No debe nada este cliente.');
    const per = $('#cPeriodo').value;
    if (/^\d{4}-\d{2}$/.test(per)) {
      const fin = addMes(per, meses - 1);
      const nuevo = { periodo: per, meses };
      const h1 = activoHasta(c.primer_mes ? c : { ...c, primer_mes: per }, [...pagosDe(c), nuevo]);
      const finReal = h1 && h1.f > finMes(fin) ? h1.f : finMes(fin);
      $('#cHasta').innerHTML = `Cubre <b>${meses === 1 ? mesLargo(per) : mesLargo(per) + ' a ' + mesLargo(fin)}</b> (${meses} ${meses === 1 ? 'mes' : 'meses'}).<br>Queda activado hasta el <b>${fecha(finReal)}</b>.`;
      /* 1.1.2: la licencia se propone hasta la misma fecha que cubre el cobro (se puede cambiar) */
      if (!$('#cLic').dataset.tocado) $('#cLic').value = c.licencia_vence && c.licencia_vence > finReal ? c.licencia_vence : finReal;
      const lv = $('#cLic').value;
      $('#cLicAyuda').innerHTML = (c.licencia_vence ? `Ahora la licencia vence el <b>${fecha(c.licencia_vence)}</b>. ` : 'Todavía no tiene fecha de licencia cargada. ') +
        (lv && lv !== c.licencia_vence ? `Al guardar queda <b>${fecha(lv)}</b>: acordate de generarle la clave nueva hasta esa fecha${c.codigo_equipo ? ` (código ${esc(c.codigo_equipo)})` : ''}.` : '');
    } else $('#cHasta').textContent = 'Elegí desde qué mes cubre.';
  };
  $('#cCliente').onchange = () => { $('#cPeriodo').dataset.tocado = ''; $('#cMonto').dataset.tocado = ''; $('#cMeses').dataset.tocado = ''; $('#cLic').dataset.tocado = ''; $('#cClave').value = ''; actualizar(); };
  $('#cLic').oninput = () => { $('#cLic').dataset.tocado = '1'; actualizar(); };
  $('#cMeses').oninput = () => { $('#cMeses').dataset.tocado = '1'; $('#cMonto').dataset.tocado = ''; actualizar(); };
  $('#cPeriodo').oninput = () => { $('#cPeriodo').dataset.tocado = '1'; actualizar(); };
  $('#cMonto').oninput = () => { $('#cMonto').dataset.tocado = '1'; };
  $('#cMedio').onchange = () => { if ($('#cMedio').value !== 'Efectivo') $('#cComp').parentElement.style.outline = ''; };
  actualizar();
}

/* Achica la foto para guardarla en la base (cada documento puede tener hasta 1 MB). */
async function prepararComprobante(file) {
  if (!file) return null;
  if (file.type === 'application/pdf') {
    if (file.size > 650000) throw new Error('El PDF es muy grande (más de 650 KB). Mandá una captura de pantalla en lugar del PDF.');
    const data = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(new Error('No se pudo leer el archivo')); r.readAsDataURL(file); });
    return { data, tipo: 'pdf', nombre: file.name };
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('Esa imagen no se puede abrir')); i.src = url; });
    let max = 1400, q = 0.72, data = '';
    for (let intento = 0; intento < 6; intento++) {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
      data = cv.toDataURL('image/jpeg', q);
      if (data.length < 850000) break;
      max = Math.round(max * 0.8); q = Math.max(0.5, q - 0.06);
    }
    return { data, tipo: 'imagen', nombre: file.name };
  } finally { URL.revokeObjectURL(url); }
}
async function guardarComprobante(pagoId, file) {
  const comp = await prepararComprobante(file);
  if (!comp) return null;
  const cid = await alta('comprobantes', { pago_id: pagoId, ...comp, creado: new Date().toISOString(), creado_por: quienSoy() });
  await cambiar('pagos', pagoId, { comprobante_id: cid });
  return cid;
}

async function guardarCobro() {
  const c = cli($('#cCliente').value);
  const fechaC = $('#cFecha').value, periodo = $('#cPeriodo').value;
  const meses = Math.floor(+$('#cMeses').value || 0), monto = parseMonto($('#cMonto').value);
  if (!c) { $('#mErr').textContent = 'Elegí el cliente.'; return; }
  if (!fechaC) { $('#mErr').textContent = 'Poné la fecha del cobro.'; return; }
  if (!/^\d{4}-\d{2}$/.test(periodo)) { $('#mErr').textContent = 'Elegí desde qué mes cubre el cobro.'; return; }
  if (!(meses >= 1 && meses <= 36)) { $('#mErr').textContent = 'La cantidad de meses tiene que ser de 1 a 36.'; return; }
  if (!(monto > 0)) { $('#mErr').textContent = 'Escribí el monto cobrado.'; return; }
  const file = $('#cComp').files[0];
  let comp = null;
  if (file) { $('#mErr').textContent = ''; try { comp = await prepararComprobante(file); } catch (e) { $('#mErr').textContent = e.message; return; } }
  const id = await alta('pagos', { cliente_id: c.id, cliente_nombre: titulo(c), fecha: fechaC, periodo, meses, monto,
    medio: $('#cMedio').value, cobro_por: $('#cPor').value, nota: $('#cNota').value.trim(), creado: new Date().toISOString(), creado_por: quienSoy() });
  if (!c.primer_mes) await cambiar('clientes', c.id, { primer_mes: periodo });
  /* 1.1.2: actualiza la licencia del cliente (fecha y clave) en el mismo paso */
  const lic = $('#cLic').value, clave = $('#cClave').value.replace(/\s+/g, '').toUpperCase(), cambiosLic = {};
  if (lic && lic !== c.licencia_vence) cambiosLic.licencia_vence = lic;
  if (clave && clave !== c.clave) cambiosLic.clave = clave;
  if (Object.keys(cambiosLic).length) await cambiar('clientes', c.id, cambiosLic);
  if (comp) {
    try { const cid = await alta('comprobantes', { pago_id: id, ...comp, creado: new Date().toISOString(), creado_por: quienSoy() }); await cambiar('pagos', id, { comprobante_id: cid }); }
    catch (e) { cerrarModal(); toast('El cobro se guardó, pero el comprobante no: ' + e.message); return; }
  }
  const h = activoHasta(cli(c.id) || c);
  cerrarModal(); toast(`Cobro anotado: ${persona(c)} ${fmt(monto)}${h ? ' · activo hasta ' + fecha(h.f) : ''}${cambiosLic.licencia_vence ? ' · licencia hasta ' + fecha(cambiosLic.licencia_vence) : ''}`);
}

function detalleCobro(p) {
  if (!p) return;
  const c = cli(p.cliente_id), fin = p.periodo ? finMes(addMes(p.periodo, Math.max(1, +p.meses || 1) - 1)) : '';
  abrirModal('Cobro', `
    <div class="fila" style="cursor:default;border:0">${c ? avatar(c) : ''}<div class="m"><b>${esc(c ? persona(c) : p.cliente_nombre)}</b><small>${c && comercio(c) ? esc(comercio(c)) + ' · ' : ''}${esc(c ? c.programa || '' : '')}</small></div><span class="num"><b>${fmt(p.monto)}</b></span></div>
    <div class="resalta">Cubre <b>${cubreTxt(p)}</b>${fin ? `<br>Ese cobro lo deja activo hasta el <b>${fecha(fin)}</b>` : ''}</div>
    <div class="dos siempre"><div class="campo"><label>Fecha</label><div>${fecha(p.fecha)}</div></div><div class="campo"><label>Medio</label><div>${esc(p.medio || '')}</div></div></div>
    <div class="dos siempre"><div class="campo"><label for="dPor">Cobró</label><select id="dPor">${[...nombresSocios(), 'Otro'].map(n => `<option ${n === p.cobro_por ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      <div class="campo"><label>Anotó</label><div>${esc(p.creado_por || '')}</div></div></div>
    ${p.nota ? `<div class="campo"><label>Nota</label><div>${esc(p.nota)}</div></div>` : ''}
    <div class="sub">Comprobante</div>
    <div id="dComp">${p.comprobante_id ? '<div class="ayuda">Cargando el comprobante…</div>' : '<div class="ayuda">Sin comprobante.</div>'}</div>
    <div class="campo" style="margin-top:8px"><label for="dArchivo">${p.comprobante_id ? 'Cambiar el comprobante' : 'Adjuntar comprobante'}</label><input type="file" id="dArchivo" accept="image/*,application/pdf"></div>
    <div class="err" id="mErr"></div>`,
    [{ t: 'Borrar', c: 'rojo', izq: true, f: () => confirmarBorrarCobro(p) }, { t: 'Cerrar', f: () => cerrarModal() },
     { t: 'Guardar', c: 'pri', f: async () => {
       if ($('#dPor').value !== p.cobro_por) await cambiar('pagos', p.id, { cobro_por: $('#dPor').value });
       const file = $('#dArchivo').files[0];
       if (file) {
         const viejo = p.comprobante_id;
         try { await guardarComprobante(p.id, file); } catch (e) { $('#mErr').textContent = e.message; return; }
         if (viejo) await borrar('comprobantes', viejo).catch(() => {});
       }
       cerrarModal(); toast('Cobro guardado');
     } }]);
  if (p.comprobante_id) leerUno('comprobantes', p.comprobante_id).then(cp => {
    const box = $('#dComp'); if (!box) return;
    if (!cp) { box.innerHTML = '<div class="ayuda">No se encontró el comprobante.</div>'; return; }
    box.innerHTML = cp.tipo === 'pdf' ? `<div class="acciones"><button class="btn" id="dVerPdf">Abrir PDF</button></div>` : `<a href="#" id="dVerImg"><img class="comp" src="${cp.data}" alt="Comprobante"></a>`;
    const abrir = () => { fetch(cp.data).then(r => r.blob()).then(b => window.open(URL.createObjectURL(b), '_blank')); };
    if ($('#dVerPdf')) $('#dVerPdf').onclick = abrir;
    if ($('#dVerImg')) $('#dVerImg').onclick = e => { e.preventDefault(); abrir(); };
  }).catch(e => { const box = $('#dComp'); if (box) box.innerHTML = `<div class="err">No se pudo leer: ${esc(e.message)}</div>`; });
}

function confirmarBorrarCobro(p) {
  if (!p) return;
  abrirModal('¿Borrar este cobro?', `<p style="margin-top:0"><b>${esc(nombreCobro(p))}</b> · ${fmt(p.monto)} · ${fecha(p.fecha)}</p>
    <p class="ayuda">Si fue un error, borralo. Después esos meses vuelven a figurar como debidos.</p>`,
    [{ t: 'Cancelar', f: () => detalleCobro(p) }, { t: 'Sí, borrar', c: 'rojo', f: async () => {
      if (p.comprobante_id) await borrar('comprobantes', p.comprobante_id).catch(() => {});
      await borrar('pagos', p.id); cerrarModal(); toast('Cobro borrado');
    } }]);
}

/* ---------- importar y copia ---------- */
function fechaDeCelda(v) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 86400 * 1000)); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${p2(m[2])}-${p2(m[1])}`; }
  return '';
}
const llave = (nombre, programa) => (String(nombre || '') + '|' + String(programa || '')).trim().toLowerCase();
const llavesExistentes = () => new Set(DATOS.clientes.flatMap(c => [llave(c.nombre, c.programa), ...(c.programa_antes ? [llave(c.nombre, c.programa_antes)] : [])]));
const COLUMNAS = { cliente: 'nombre', programa: 'programa', contacto: 'contacto', telefono: 'telefono', alta: 'alta', 'meses gratis': 'meses_gratis',
  'cuota mensual': 'cuota', 'primer mes que paga': 'primer_mes', 'licencia vence': 'licencia_vence', 'codigo de equipo': 'codigo_equipo',
  'clave entregada': 'clave', notas: 'notas', 'prueba gratis hasta': 'prueba_hasta', 'pago hasta': 'pagado_hasta' };
const FECHAS = ['alta', 'licencia_vence', 'prueba_hasta'];

async function importarPlanilla() {
  const f = $('#cfArchivo').files[0];
  if (!f) { toast('Elegí el archivo primero'); return; }
  $('#cfResultado').textContent = 'Leyendo…';
  try {
    const filas = await XLSX_MINI.leer(await f.arrayBuffer(), 'Clientes');
    const fila0 = filas.findIndex(r => r.some(c => sinAcentos(c) === 'cliente') && r.some(c => sinAcentos(c) === 'programa'));
    if (fila0 < 0) throw new Error('No encontré la fila con los títulos (Cliente, Programa…).');
    const cab = filas[fila0].map(sinAcentos);
    const idx = {}; Object.entries(COLUMNAS).forEach(([t, campo]) => { const i = cab.indexOf(t); if (i >= 0) idx[campo] = i; });
    const existentes = llavesExistentes();
    let nuevos = 0, repetidos = 0, vacios = 0, sinPagoHasta = 0;
    for (const r of filas.slice(fila0 + 1)) {
      const nombre = String(r[idx.nombre] ?? '').trim();
      if (!nombre) { vacios++; continue; }
      const programa = idx.programa !== undefined ? String(r[idx.programa] ?? '').trim() : '';
      if (existentes.has(llave(nombre, programa))) { repetidos++; continue; }
      const d = { activo: true, nombre };
      for (const [campo, i] of Object.entries(idx)) {
        if (campo === 'nombre') continue;
        let v = r[i];
        if (FECHAS.includes(campo)) v = fechaDeCelda(v);
        else if (campo === 'primer_mes' || campo === 'pagado_hasta') { const x = fechaDeCelda(v); v = x ? x.slice(0, 7) : String(v ?? '').trim().slice(0, 7); }
        else if (campo === 'cuota' || campo === 'meses_gratis') v = v === '' || v == null ? 0 : (typeof v === 'number' ? v : parseMonto(v) || 0);
        else v = v == null ? '' : String(v).trim();
        d[campo] = v;
      }
      if (!d.pagado_hasta && !(d.prueba_hasta && d.prueba_hasta >= hoy())) { d.pagado_hasta = mesHoy(); sinPagoHasta++; }
      d.creado = new Date().toISOString(); d.creado_por = 'importación';
      await alta('clientes', d); existentes.add(llave(nombre, programa)); nuevos++;
    }
    $('#cfResultado').textContent = `Listo: ${nuevos} clientes nuevos. ${repetidos} ya estaban (no se repiten).` +
      (sinPagoHasta ? ` ${sinPagoHasta} sin columna "Pagó hasta": se tomaron como al día hasta ${mesTxt(mesHoy())}. Corregí en cada cliente los que deben.` : '');
    toast('Importación lista');
  } catch (e) { $('#cfResultado').textContent = 'No se pudo importar: ' + e.message; }
}

function exportarCopia() {
  const cab = ['Persona', 'Comercio', 'Programa', 'Teléfono', 'Alta', 'Cuota', 'Primer mes que paga', 'Pagó hasta', 'Activo hasta', 'Licencia vence', 'Código de equipo', 'Clave entregada', 'Prueba hasta', 'Notas', 'Estado', 'Debe'];
  const cl = DATOS.clientes.slice().sort((a, b) => persona(a).localeCompare(persona(b), 'es'));
  const f1 = [cab, ...cl.map(c => { const e = estado(c), h = activoHasta(c); return [persona(c), comercio(c), c.programa, c.telefono, c.alta, +c.cuota || 0, c.primer_mes, c.pagado_hasta, h ? h.f : '', c.licencia_vence, c.codigo_equipo, c.clave, c.prueba_hasta, c.notas, e.t, e.debe]; })];
  const cob = [['Fecha', 'Cliente', 'Cubre desde', 'Meses', 'Monto', 'Medio', 'Cobró', 'Comprobante', 'Nota'], ...DATOS.pagos.slice().sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')).map(p => [p.fecha, nombreCobro(p), p.periodo, +p.meses || 1, +p.monto || 0, p.medio, p.cobro_por, p.comprobante_id ? 'Sí' : '', p.nota])];
  const gas = [['Concepto', 'Monto', 'Pagó', 'Todos los meses', 'Fecha', 'Desde', 'Hasta'], ...DATOS.gastos.map(g => [g.concepto, +g.monto || 0, g.pago_por, g.mensual ? 'Sí' : '', g.fecha, g.desde, g.hasta])];
  const rep = [['Mes', 'De', 'A', 'Monto', 'Fecha', 'Nota'], ...DATOS.repartos.slice().sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')).map(r => [r.mes, r.de, r.a, +r.monto || 0, r.fecha, r.nota])];
  const age = [['Fecha', 'Hora', 'Qué', 'Tipo', 'Para', 'Cliente', 'Hecho', 'Nota'], ...DATOS.agenda.slice().sort(ordenAgenda).map(a => [a.fecha, a.hora, a.titulo, a.tipo, a.para, a.cliente_id && cli(a.cliente_id) ? titulo(cli(a.cliente_id)) : '', a.hecho ? 'Sí' : '', a.nota])];
  const blob = XLSX_MINI.escribir([{ nombre: 'Clientes', filas: f1, plata: [5, 15] }, { nombre: 'Cobros', filas: cob, plata: [4] }, { nombre: 'Gastos', filas: gas, plata: [1] },
    { nombre: 'Reparto', filas: rep, plata: [3] }, { nombre: 'Agenda', filas: age, plata: [] }]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `RoFac Clientes copia ${hoy()}.xlsx`; a.click();
}

/* ---------- ventana ---------- */
function abrirModal(tit, cuerpo, botones) {
  $('#mTit').textContent = tit;
  $('#mCuerpo').innerHTML = cuerpo;
  $('#mCuerpo').scrollTop = 0;
  const pie = $('#mPie'); pie.innerHTML = '';
  botones.forEach(b => {
    const el = document.createElement('button');
    el.className = 'btn ' + (b.c || '') + (b.izq ? ' izq' : ''); el.textContent = b.t;
    if (b.izq) el.style.marginRight = 'auto';
    el.onclick = async () => { el.disabled = true; try { await b.f(); } catch (e) { const er = $('#mErr'); if (er) er.textContent = 'No se pudo guardar: ' + e.message; else toast(e.message); } finally { el.disabled = false; } };
    pie.appendChild(el);
  });
  $('#modal').hidden = false;
}
function cerrarModal() { $('#modal').hidden = true; $('#mCuerpo').innerHTML = ''; }
$('#mX').onclick = cerrarModal;
$('#aviso').onclick = () => aviso('');
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') cerrarModal(); });

/* ---------- arranque ---------- */
function mostrarApp(on) {
  $('#side').hidden = !on; $('.top').hidden = !on;
  const q = on ? quienSoy() : '';
  $('#quien').textContent = q ? 'Hola, ' + q : '';
  $('#sideQuien').textContent = q; $('#sideVersion').textContent = 'RoFac Clientes v' + VERSION;
  document.body.classList.toggle('sin-menu', !on);
}

function pantallaLogin(error = '') {
  mostrarApp(false);
  $('#main').innerHTML = `<div class="login"><img src="logo.png" alt=""><h2 style="text-align:center">Entrar</h2>
    <div class="campo"><label for="lMail">Mail</label><input id="lMail" type="email" autocomplete="username"></div>
    <div class="campo"><label for="lPass">Contraseña</label><input id="lPass" type="password" autocomplete="current-password"></div>
    <div class="acciones"><button class="btn pri" id="lEntrar" style="width:100%">Entrar</button></div>
    <div class="err" id="lErr">${esc(error)}</div></div>`;
  const entrar = async () => {
    try { await FB.fs.signInWithEmailAndPassword(FB.auth, $('#lMail').value.trim(), $('#lPass').value); }
    catch (e) { $('#lErr').textContent = 'No entró: revisá el mail y la contraseña.'; }
  };
  $('#lEntrar').onclick = entrar;
  $('#lPass').onkeydown = e => { if (e.key === 'Enter') entrar(); };
}

let SUSCRITO = false;
async function arrancarDatos() {
  $('#main').dataset.listo = '1';
  if (!SUSCRITO) { SUSCRITO = true; COLS.forEach(suscribir); }
  if (quienGuardado()) mostrarApp(true);
  VISTA = 'inicio';
  render();
}

(async function iniciar() {
  if (!nubeConfigurada()) {
    MODO = 'local';
    aviso('Modo local: los datos quedan solo en este aparato. Para compartir con tu socio, configurá Firebase (ver LEEME.txt).');
    await arrancarDatos();
    return;
  }
  try {
    MODO = 'nube';
    await iniciarNube();
    FB.fs.onAuthStateChanged(FB.auth, async user => {
      if (!user) { pantallaLogin(); return; }
      const mail = (user.email || '').toLowerCase();
      if (!socios().some(s => (s.email || '').toLowerCase() === mail)) {
        await FB.fs.signOut(FB.auth); pantallaLogin('Ese mail no está autorizado para esta app.'); return;
      }
      await arrancarDatos();
    });
  } catch (e) {
    aviso('No se pudo conectar con la nube: ' + e.message + '. Revisá la conexión o la configuración.');
  }
})();

window.addEventListener('online', () => aviso(''));
