/* RoFac Clientes: licencias, claves, cobros e informes de los clientes de RoFac.
   Modo nube (Firebase, para los dos socios) o modo local (en este celular/PC) según config.js. */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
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
const fmt = n => '$ ' + (Math.round((+n || 0) * 100) / 100).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const fmtN = n => (+n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const fecha = s => s ? String(s).split('-').reverse().join('/') : '';
const mesTxt = ym => ym ? `${MESES[+ym.split('-')[1] - 1].slice(0, 3)} ${ym.split('-')[0]}` : '';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const parseMonto = s => { s = String(s ?? '').trim(); if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(',', '.'); const n = Number(s); return isFinite(n) ? n : NaN; };
const socios = () => (window.CONFIG && CONFIG.socios) || [];
const nombresSocios = () => socios().map(s => s.nombre);

/* ---------- toasts ---------- */
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
function aviso(msg) { const a = $('#aviso'); a.textContent = msg; a.hidden = !msg; }

/* ---------- datos: nube (Firebase) o local (este aparato) ---------- */
const DATOS = { clientes: [], pagos: [] };
let FB = null;        // {app, auth, db, fs} cuando hay nube
let MODO = 'local';
const listeners = { clientes: [], pagos: [] };

function leerLocal(col) { try { return JSON.parse(localStorage.getItem('ctrl_' + col) || '{}'); } catch (e) { return {}; } }
function listaLocal(col) { const o = leerLocal(col); return Object.entries(o).map(([id, d]) => ({ id, ...d })); }
function guardarLocal(col, o) { localStorage.setItem('ctrl_' + col, JSON.stringify(o)); avisarCambio(col); }
function avisarCambio(col) { DATOS[col] = MODO === 'local' ? listaLocal(col) : DATOS[col]; listeners[col].forEach(cb => cb(DATOS[col])); render(); }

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
  if (d < 0) return { k: 'venc', t: `Venció hace ${-d} ${-d === 1 ? 'día' : 'días'}`, d };
  if (d <= 30) return { k: 'porvencer', t: `Vence en ${d} ${d === 1 ? 'día' : 'días'}`, d };
  return { k: 'vigente', t: `Vence ${fecha(c.licencia_vence)}`, d };
}
const pillEstado = e => `<span class="pill p-${e.k === 'ok' ? 'ok' : e.k === 'debe' ? 'debe' : e.k === 'prueba' ? 'prueba' : 'baja'}">${esc(e.t)}</span>`;
const pillLic = l => l && l.k !== 'vigente' ? `<span class="pill p-${l.k === 'venc' ? 'debe' : 'venc'}">${esc(l.t)}</span>` : '';
const cli = id => DATOS.clientes.find(c => c.id === id);

/* ---------- pantallas ---------- */
let VISTA = 'inicio', FILTRO = 'todos', BUSCAR = '', PERIODO = 6;

function render() {
  if (!DATOS.clientes || MODO === 'nube' && !FB) return;
  const main = $('#main');
  if (!main.dataset.listo) return;
  ({ inicio: vInicio, clientes: vClientes, cobros: vCobros, informes: vInformes, config: vConfig })[VISTA]();
  $$('#tabs button').forEach(b => b.classList.toggle('act', b.dataset.v === VISTA));
}
function ir(v) { VISTA = v; render(); window.scrollTo(0, 0); }

function vInicio() {
  const h = hoy(), cs = DATOS.clientes.filter(c => c.activo !== false);
  const est = cs.map(c => ({ c, e: estado(c), l: licencia(c) }));
  const vencidas = est.filter(x => x.l && x.l.k === 'venc').sort((a, b) => a.l.d - b.l.d);
  const porVencer = est.filter(x => x.l && x.l.k === 'porvencer').sort((a, b) => a.l.d - b.l.d);
  const deben = est.filter(x => x.e.k === 'debe').sort((a, b) => b.e.debe - a.e.debe);
  const pruebas = cs.filter(c => c.prueba_hasta && c.prueba_hasta >= h && c.prueba_hasta <= addDias(h, 7) && estado(c).k === 'prueba')
    .sort((a, b) => a.prueba_hasta < b.prueba_hasta ? -1 : 1);
  const total = deben.reduce((s, x) => s + x.e.debe, 0);
  const fila = (c, extra) => `<div class="fila" data-cli="${c.id}"><div class="m"><b>${esc(c.nombre)}</b><small>${esc(c.programa || '')}${extra ? ' · ' + extra : ''}</small></div></div>`;
  $('#main').innerHTML = `
    <h2>Resumen de hoy</h2>
    <div class="kpis">
      <div class="kpi"><small>Clientes activos</small><b class="num">${cs.length}</b></div>
      <div class="kpi rojo"><small>Nos deben</small><b class="num">${fmt(total)}</b><small>${deben.length} ${deben.length === 1 ? 'cliente' : 'clientes'}</small></div>
      <div class="kpi rojo"><small>Licencias vencidas</small><b class="num">${vencidas.length}</b></div>
      <div class="kpi amar"><small>Vencen en 30 días</small><b class="num">${porVencer.length}</b></div>
    </div>
    <div class="bloque"><h3>Licencias vencidas o por vencer</h3>
      ${[...vencidas, ...porVencer].map(x => `<div class="fila" data-cli="${x.c.id}"><div class="m"><b>${esc(x.c.nombre)}</b><small>${esc(x.c.programa || '')} · vence ${fecha(x.c.licencia_vence)}</small></div>${pillLic(x.l)}</div>`).join('') || '<div class="vacio">Ninguna licencia vencida ni por vencer.</div>'}
    </div>
    <div class="bloque"><h3>Deben cuota</h3>
      ${deben.map(x => `<div class="fila" data-cli="${x.c.id}"><div class="m"><b>${esc(x.c.nombre)}</b><small>${esc(x.c.programa || '')} · desde ${mesTxt(x.e.meses[0])}</small></div><span class="pill p-debe num">${fmt(x.e.debe)}</span></div>`).join('') || '<div class="vacio">Nadie debe cuota. 👍</div>'}
    </div>
    <div class="bloque"><h3>Pruebas que terminan en 7 días</h3>
      ${pruebas.map(c => fila(c, 'termina ' + fecha(c.prueba_hasta))).join('') || '<div class="vacio">Ninguna prueba termina esta semana.</div>'}
    </div>`;
  enlazarFilas();
}

function vClientes() {
  const f = FILTRO, q = BUSCAR.trim().toLowerCase();
  const todos = DATOS.clientes.map(c => ({ c, e: estado(c), l: licencia(c) }))
    .sort((a, b) => a.c.nombre.localeCompare(b.c.nombre, 'es'));
  const pasa = x => {
    if (q && ![x.c.nombre, x.c.programa, x.c.contacto, x.c.telefono, x.c.codigo_equipo].some(v => String(v || '').toLowerCase().includes(q))) return false;
    if (f === 'todos') return true;
    if (f === 'licencia') return x.l && (x.l.k === 'venc' || x.l.k === 'porvencer');
    if (f === 'baja') return x.e.k === 'baja';
    return x.e.k === f;
  };
  const lista = todos.filter(pasa);
  const chips = [['todos', 'Todos'], ['debe', 'Deben'], ['ok', 'Al día'], ['prueba', 'En prueba'], ['licencia', 'Licencia por vencer'], ['baja', 'Dados de baja']]
    .map(([k, t]) => `<button class="chip ${f === k ? 'act' : ''}" data-chip="${k}">${t}</button>`).join('');
  $('#main').innerHTML = `
    <div class="acciones" style="margin-top:0"><button class="btn pri" id="btnNuevoCli">＋ Nuevo cliente</button></div>
    <input class="buscar" id="buscar" placeholder="Buscar por nombre, programa, teléfono o código" value="${esc(BUSCAR)}">
    <div class="chips">${chips}</div>
    <div class="bloque" style="padding:4px 14px">
      ${lista.map(x => `<div class="fila" data-cli="${x.c.id}"><div class="m"><b>${esc(x.c.nombre)}</b>
        <small>${esc(x.c.programa || '')}${x.c.cuota ? ' · cuota ' + fmt(x.c.cuota) : ''}${x.c.licencia_vence ? ' · licencia ' + fecha(x.c.licencia_vence) : ''}</small></div>
        <div style="text-align:right">${pillEstado(x.e)}${x.e.debe ? `<div class="num" style="font-size:13px;color:var(--rojo)">${fmt(x.e.debe)}</div>` : ''}${pillLic(x.l) ? '<div style="margin-top:4px">' + pillLic(x.l) + '</div>' : ''}</div></div>`).join('') || '<div class="vacio">Nadie con ese filtro.</div>'}
    </div>`;
  $('#btnNuevoCli').onclick = () => formCliente();
  $$('[data-chip]').forEach(b => b.onclick = () => { FILTRO = b.dataset.chip; render(); });
  const inp = $('#buscar'); inp.oninput = () => { BUSCAR = inp.value; const pos = inp.selectionStart; render(); const n = $('#buscar'); n.focus(); n.setSelectionRange(pos, pos); };
  enlazarFilas();
}

function vCobros() {
  const q = BUSCAR.trim().toLowerCase();
  const lista = DATOS.pagos.slice().sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.creado || '').localeCompare(a.creado || ''))
    .filter(p => !q || String(p.cliente_nombre || '').toLowerCase().includes(q)).slice(0, 300);
  $('#main').innerHTML = `
    <div class="acciones" style="margin-top:0"><button class="btn verde" id="btnCobro">＋ Registrar cobro</button></div>
    <input class="buscar" id="buscar" placeholder="Buscar cliente" value="${esc(BUSCAR)}">
    <div class="bloque" style="padding:4px 14px">
      ${lista.map(p => `<div class="fila" data-pago="${p.id}"><div class="m"><b>${esc(p.cliente_nombre)}</b>
        <small>${fecha(p.fecha)} · cubre ${mesTxt(p.periodo)}${(+p.meses || 1) > 1 ? ' (' + p.meses + ' meses)' : ''} · ${esc(p.medio || '')} · cobró ${esc(p.cobro_por || '')}</small></div>
        <span class="num"><b>${fmt(p.monto)}</b></span></div>`).join('') || '<div class="vacio">Todavía no hay cobros anotados.</div>'}
    </div>`;
  $('#btnCobro').onclick = () => formCobro();
  const inp = $('#buscar'); inp.oninput = () => { BUSCAR = inp.value; const pos = inp.selectionStart; render(); const n = $('#buscar'); n.focus(); n.setSelectionRange(pos, pos); };
  $$('[data-pago]').forEach(r => r.onclick = () => confirmarBorrarCobro(DATOS.pagos.find(p => p.id === r.dataset.pago)));
}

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
    .sort((a, b) => a.c.nombre.localeCompare(b.c.nombre, 'es'));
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
  const dif = Object.values(d.porSocio);
  const parejos = dif.length > 1 ? Math.max(...dif) - Math.min(...dif) : 0;
  $('#main').innerHTML = `
    <div class="acciones" style="margin-top:0">
      <select id="periodo" class="buscar" style="width:auto;margin:0">
        <option value="6" ${PERIODO === 6 ? 'selected' : ''}>Últimos 6 meses</option>
        <option value="12" ${PERIODO === 12 ? 'selected' : ''}>Últimos 12 meses</option>
      </select>
    </div>
    <div class="kpis">
      <div class="kpi verde"><small>Cobrado en ${mesTxt(mesHoy())}</small><b class="num">${fmt(ma.cobrado)}</b></div>
      <div class="kpi"><small>Cuotas que deberían entrar</small><b class="num">${fmt(ma.esperado)}</b></div>
      <div class="kpi rojo"><small>Nos deben en total</small><b class="num">${fmt(d.debeTotal)}</b><small>${d.cuantosDeben} clientes</small></div>
      <div class="kpi"><small>Día del mes que pagan</small><b class="num">${d.mediana ? 'día ' + d.mediana : '–'}</b><small>${d.promedio ? 'promedio: día ' + d.promedio : 'sin cobros en el período'}</small></div>
    </div>
    <div class="bloque"><h3>Por mes</h3>
      <div class="scroll"><table class="grilla"><tr><th>Mes</th><th>Cobrado</th><th>Esperado</th><th>Diferencia</th><th>Pagaron</th><th>Debían</th></tr>
      ${d.filas.slice().reverse().map(f => `<tr><td>${mesTxt(f.m)}${f.futuro ? ' <small>(futuro)</small>' : ''}</td><td class="num">${fmt(f.cobrado)}</td><td class="num">${fmt(f.esperado)}</td>
        <td class="num ${f.futuro ? '' : (f.cobrado - f.esperado >= 0 ? 'ok' : 'no')}">${f.futuro ? '–' : fmt(f.cobrado - f.esperado)}</td><td>${f.pagaron}</td><td>${f.futuro ? '–' : f.debian}</td></tr>`).join('')}
      </table></div>
      <div class="ayuda" style="margin-top:6px">"Esperado" suma las cuotas de los clientes que ya debían pagar ese mes. "Debían" son los que no tenían ese mes cubierto.</div>
    </div>
    <div class="bloque"><h3>Quién cobró (en el período)</h3>
      ${socioFilas}
      ${dif.length > 1 ? `<div class="ayuda" style="margin-top:6px">Diferencia entre socios: ${fmt(parejos)}</div>` : ''}
    </div>
    <div class="bloque"><h3>Clientes mes por mes</h3>
      <div class="ayuda" style="margin-bottom:6px">✔ pagó · ✗ debe · – mes que todavía no llegó · vacío = antes de empezar a pagar</div>
      <div class="scroll"><table class="grilla"><tr><th>Cliente</th>${d.meses.map(m => `<th>${MESES[+m.slice(5) - 1].slice(0, 3)}<br><small>${m.slice(2, 4)}</small></th>`).join('')}</tr>
      ${d.matriz.map(r => `<tr data-cli="${r.c.id}" style="cursor:pointer"><td>${esc(r.c.nombre)}</td>${r.celdas.map(v => `<td class="${v === 'ok' ? 'ok' : v === 'no' ? 'no' : 'vacio2'}">${v === 'ok' ? '✔' : v === 'no' ? '✗' : v}</td>`).join('')}</tr>`).join('')}
      </table></div>
    </div>`;
  $('#periodo').onchange = e => { PERIODO = +e.target.value; render(); };
  enlazarFilas();
}

function vConfig() {
  const quien = quienSoy();
  $('#main').innerHTML = `
    <h2>Configuración</h2>
    <div class="bloque">
      <h3>Quién usa esta app</h3>
      <div class="campo"><label>Estoy usando la app como</label>
        <select id="cfQuien">${nombresSocios().map(n => `<option ${n === quien ? 'selected' : ''}>${esc(n)}</option>`).join('') || '<option>Socio</option>'}</select></div>
      <div class="ayuda">Se usa para anotar quién hace cada cobro.</div>
    </div>
    ${window.DATOS_INICIALES ? `<div class="bloque">
      <h3>Clientes de la planilla</h3>
      <div class="ayuda" style="margin-bottom:8px">Carga de una vez los ${window.DATOS_INICIALES.length} clientes de RoFac_Control. Si ya estaban, no se repiten.</div>
      <div class="acciones"><button class="btn pri" id="btnSeed">Cargar los ${window.DATOS_INICIALES.length} clientes</button></div>
      <div id="seedResultado" class="ayuda"></div>
    </div>` : ''}
    <div class="bloque">
      <h3>Importar la planilla</h3>
      <div class="ayuda" style="margin-bottom:8px">Subí el Excel de RoFac_Control (la hoja Clientes). Los que ya estén (mismo nombre) no se repiten.</div>
      <input type="file" id="cfArchivo" accept=".xlsx">
      <div class="acciones"><button class="btn pri" id="btnImportar">Importar clientes</button></div>
      <div id="cfResultado" class="ayuda"></div>
    </div>
    <div class="bloque">
      <h3>Copia de seguridad</h3>
      <div class="ayuda" style="margin-bottom:8px">Baja un Excel con todos los clientes y todos los cobros. Guardalo de vez en cuando.</div>
      <div class="acciones"><button class="btn" id="btnExportar">Descargar copia (Excel)</button></div>
    </div>
    <div class="bloque">
      <h3>Modo</h3>
      <div class="ayuda">${MODO === 'nube' ? 'Conectada a la nube: los dos socios ven los mismos datos.' : 'Modo local: los datos quedan solo en este aparato. Para compartir con tu socio hay que configurar Firebase (ver LEEME.txt).'}</div>
      ${MODO === 'nube' ? '<div class="acciones"><button class="btn" id="btnSalir">Cerrar sesión</button></div>' : ''}
    </div>`;
  $('#cfQuien').onchange = e => localStorage.setItem('ctrl_quien', e.target.value);
  $('#btnImportar').onclick = importarPlanilla;
  if ($('#btnSeed')) $('#btnSeed').onclick = async () => {
    $('#seedResultado').textContent = 'Cargando…';
    try {
      const r = await cargarDatosIniciales();
      $('#seedResultado').textContent = `Listo: ${r.nuevos} clientes nuevos. ${r.repetidos} ya estaban.` + (r.sinPagoHasta ? ` ${r.sinPagoHasta} se tomaron como al día hasta ${mesTxt(mesHoy())}: revisá los que deben.` : '');
      toast('Clientes cargados');
    } catch (e) { $('#seedResultado').textContent = 'No se pudo cargar: ' + e.message; }
  };
  $('#btnExportar').onclick = exportarCopia;
  if ($('#btnSalir')) $('#btnSalir').onclick = () => FB.fs.signOut(FB.auth);
}

function quienSoy() {
  const g = localStorage.getItem('ctrl_quien');
  const nombres = nombresSocios();
  if (g && nombres.includes(g)) return g;
  return nombres[0] || '';
}
function enlazarFilas() {
  $$('[data-cli]').forEach(r => r.onclick = () => { const c = cli(r.dataset.cli); if (c) formCliente(c); });
}

/* ---------- formulario de cliente ---------- */
function formCliente(c = null) {
  const v = c || { activo: true };
  const campo = (id, lab, val, tipo = 'text', extra = '') => `<div class="campo"><label for="${id}">${lab}</label><input id="${id}" type="${tipo}" value="${esc(val ?? '')}" ${extra}></div>`;
  const programas = ['Gimnasio', 'Supermercado', 'Farmacia', 'Kinesiología', 'Odontología', 'Distribuidora', 'Academia', 'Nutrición', 'Veterinaria', 'Joyería', 'Corralón', 'Otro'];
  const progs = [...new Set([...programas, v.programa].filter(Boolean))];
  abrirModal(c ? 'Cliente' : 'Nuevo cliente', `
    <div class="campo"><label for="fNombre">Cliente (nombre)</label><input id="fNombre" value="${esc(v.nombre || '')}" maxlength="80"></div>
    <div class="dos">
      <div class="campo"><label for="fPrograma">Programa</label><select id="fPrograma"><option value="">—</option>${progs.map(p => `<option ${p === v.programa ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
      ${campo('fContacto', 'Contacto (persona)', v.contacto)}
    </div>
    <div class="dos">
      ${campo('fTel', 'Teléfono', v.telefono, 'tel')}
      <div class="campo"><label for="fActivo">Estado</label><select id="fActivo"><option value="1" ${v.activo !== false ? 'selected' : ''}>Activo</option><option value="0" ${v.activo === false ? 'selected' : ''}>Dado de baja</option></select></div>
    </div>
    <h3 style="font-size:15px;margin:12px 0 6px">Licencia</h3>
    <div class="dos">
      ${campo('fCodigo', 'Código de equipo', v.codigo_equipo)}
      ${campo('fVence', 'Licencia vence', v.licencia_vence, 'date')}
    </div>
    <div class="campo"><label for="fClave">Clave entregada al cliente</label><textarea id="fClave" style="font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px">${esc(v.clave || '')}</textarea>
      <div class="acciones" style="margin:6px 0 0"><button class="btn chico" id="fCopiar" type="button">Copiar clave</button></div></div>
    <h3 style="font-size:15px;margin:12px 0 6px">Cuotas y pagos</h3>
    <div class="dos">
      ${campo('fAlta', 'Alta', v.alta, 'date')}
      ${campo('fPrueba', 'Prueba gratis hasta', v.prueba_hasta, 'date')}
    </div>
    <div class="dos">
      ${campo('fCuota', 'Cuota mensual ($)', v.cuota ?? '', 'text', 'inputmode="decimal" placeholder="Ej. 50000"')}
      ${campo('fPrimer', 'Primer mes que paga (AAAA-MM)', v.primer_mes, 'month')}
    </div>
    <div class="dos">
      ${campo('fPagado', 'Pagó hasta (mes, AAAA-MM)', v.pagado_hasta, 'month')}
      ${campo('fMesesGratis', 'Meses gratis', v.meses_gratis ?? '', 'text', 'inputmode="numeric"')}
    </div>
    <div class="ayuda">"Pagó hasta" marca los meses ya pagados antes de empezar a usar la app. Después, cada cobro se anota en Cobros.</div>
    <div class="campo"><label for="fNotas">Notas</label><textarea id="fNotas">${esc(v.notas || '')}</textarea></div>
    <div class="err" id="mErr"></div>`,
    [
      ...(c ? [{ t: 'Borrar', c: 'rojo', izq: true, f: () => confirmarBorrarCliente(c) }] : []),
      { t: 'Cancelar', f: () => cerrarModal() },
      { t: 'Guardar', c: 'pri', f: async () => guardarCliente(c) }
    ]);
  const cp = $('#fCopiar'); if (cp) cp.onclick = async () => { const t = $('#fClave').value; try { await navigator.clipboard.writeText(t); toast('Clave copiada'); } catch (e) { $('#fClave').select(); document.execCommand('copy'); toast('Clave copiada'); } };
  setTimeout(() => { const f = $('#fNombre'); if (f) f.focus(); }, 60);
}

async function guardarCliente(c) {
  const nombre = $('#fNombre').value.trim();
  if (!nombre) { $('#mErr').textContent = 'Escribí el nombre del cliente.'; return; }
  const cuota = parseMonto($('#fCuota').value || 0);
  if (!(cuota >= 0)) { $('#mErr').textContent = 'La cuota tiene que ser un número.'; return; }
  const dup = DATOS.clientes.find(x => x.id !== (c && c.id) && llave(x.nombre, x.programa) === llave(nombre, $('#fPrograma').value));
  if (dup) { $('#mErr').textContent = 'Ya hay un cliente con ese nombre y programa.'; return; }
  const data = {
    nombre, programa: $('#fPrograma').value, contacto: $('#fContacto').value.trim(), telefono: $('#fTel').value.trim(),
    activo: $('#fActivo').value === '1', codigo_equipo: $('#fCodigo').value.trim(), licencia_vence: $('#fVence').value,
    clave: $('#fClave').value.trim(), alta: $('#fAlta').value, prueba_hasta: $('#fPrueba').value, cuota,
    primer_mes: $('#fPrimer').value, pagado_hasta: $('#fPagado').value, meses_gratis: +$('#fMesesGratis').value || 0,
    notas: $('#fNotas').value.trim(), actualizado: new Date().toISOString(), actualizado_por: quienSoy()
  };
  try {
    if (c) await cambiar('clientes', c.id, data); else await alta('clientes', { ...data, creado: new Date().toISOString() });
    cerrarModal(); toast(c ? 'Cliente guardado' : 'Cliente anotado');
  } catch (e) { $('#mErr').textContent = 'No se pudo guardar: ' + e.message; }
}

function confirmarBorrarCliente(c) {
  const pagos = pagosDe(c).length;
  abrirModal('¿Borrar este cliente?', `<p style="margin-top:0"><b>${esc(c.nombre)}</b></p>
    <p class="ayuda">${pagos ? `Tiene ${pagos} cobros anotados: también se borran. ` : ''}Si solo dejó de ser cliente, mejor marcalo como "Dado de baja".</p>`,
    [{ t: 'Cancelar', f: () => formCliente(c) }, { t: 'Sí, borrar', c: 'rojo', f: async () => {
      for (const p of pagosDe(c)) await borrar('pagos', p.id);
      await borrar('clientes', c.id); cerrarModal(); toast('Cliente borrado');
    } }]);
}

/* ---------- cobros ---------- */
function formCobro() {
  const activos = DATOS.clientes.filter(c => c.activo !== false).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  if (!activos.length) { toast('Primero cargá un cliente'); return; }
  const socioSel = quienSoy();
  const otros = [...nombresSocios(), 'Otro'];
  abrirModal('Registrar cobro', `
    <div class="campo"><label for="cCliente">Cliente</label><select id="cCliente">${activos.map(c => `<option value="${c.id}">${esc(c.nombre)}${c.cuota ? ' · ' + fmt(c.cuota) : ''}</option>`).join('')}</select></div>
    <div class="dos">
      <div class="campo"><label for="cFecha">Fecha del cobro</label><input type="date" id="cFecha" value="${hoy()}"></div>
      <div class="campo"><label for="cPeriodo">Cubre desde el mes</label><input type="month" id="cPeriodo"></div>
    </div>
    <div class="dos">
      <div class="campo"><label for="cMeses">Cantidad de meses</label><input type="number" id="cMeses" value="1" min="1" max="36" inputmode="numeric"></div>
      <div class="campo"><label for="cMonto">Monto cobrado ($)</label><input id="cMonto" inputmode="decimal"></div>
    </div>
    <div class="dos">
      <div class="campo"><label for="cMedio">Medio</label><select id="cMedio">${['Efectivo', 'Transferencia', 'Mercado Pago', 'Otro'].map(m => `<option>${m}</option>`).join('')}</select></div>
      <div class="campo"><label for="cPor">Cobró</label><select id="cPor">${otros.map(n => `<option ${n === socioSel ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
    </div>
    <div class="campo"><label for="cNota">Nota (opcional)</label><input id="cNota" maxlength="120" placeholder="Ej. le pagó 6 meses juntos"></div>
    <div class="ayuda" id="cAyuda"></div>
    <div class="err" id="mErr"></div>`,
    [{ t: 'Cancelar', f: () => cerrarModal() }, { t: 'Guardar cobro', c: 'verde', f: guardarCobro }]);
  const actualizar = () => {
    const c = cli($('#cCliente').value);
    const deb = debidos(c);
    if (!$('#cMeses').dataset.tocado) $('#cMeses').value = Math.min(36, Math.max(1, deb.length));
    const meses = Math.max(1, +$('#cMeses').value || 1);
    if (!$('#cPeriodo').dataset.tocado) $('#cPeriodo').value = deb[0] || mesHoy();
    if (!$('#cMonto').dataset.tocado) $('#cMonto').value = (+c.cuota || 0) * meses ? fmtN((+c.cuota || 0) * meses) : '';
    $('#cAyuda').textContent = deb.length ? `Debe ${deb.length} ${deb.length === 1 ? 'mes' : 'meses'} (desde ${mesTxt(deb[0])}). Son ${fmt(deb.length * (+c.cuota || 0))}.` : 'No debe nada este cliente.';
  };
  $('#cCliente').onchange = () => { $('#cPeriodo').dataset.tocado = ''; $('#cMonto').dataset.tocado = ''; $('#cMeses').dataset.tocado = ''; actualizar(); };
  $('#cMeses').oninput = () => { $('#cMeses').dataset.tocado = '1'; $('#cMonto').dataset.tocado = ''; actualizar(); };
  $('#cPeriodo').oninput = () => { $('#cPeriodo').dataset.tocado = '1'; };
  $('#cMonto').oninput = () => { $('#cMonto').dataset.tocado = '1'; };
  actualizar();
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
  try {
    await alta('pagos', { cliente_id: c.id, cliente_nombre: c.nombre, fecha: fechaC, periodo, meses, monto,
      medio: $('#cMedio').value, cobro_por: $('#cPor').value, nota: $('#cNota').value.trim(), creado: new Date().toISOString(), creado_por: quienSoy() });
    cerrarModal(); toast(`Cobro anotado: ${c.nombre} ${fmt(monto)}`);
  } catch (e) { $('#mErr').textContent = 'No se pudo guardar: ' + e.message; }
}

function confirmarBorrarCobro(p) {
  if (!p) return;
  abrirModal('¿Borrar este cobro?', `<p style="margin-top:0"><b>${esc(p.cliente_nombre)}</b> · ${fmt(p.monto)} · ${fecha(p.fecha)}</p>
    <p class="ayuda">Si fue un error, borralo. Después ese mes vuelve a figurar como debido.</p>`,
    [{ t: 'Cancelar', f: () => cerrarModal() }, { t: 'Sí, borrar', c: 'rojo', f: async () => { await borrar('pagos', p.id); cerrarModal(); toast('Cobro borrado'); } }]);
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
/* Datos de la planilla (sólo si existe datos_iniciales.js, versión privada). Idempotente: no repite. */
async function cargarDatosIniciales() {
  const lista = window.DATOS_INICIALES || [];
  const existentes = new Set(DATOS.clientes.map(c => llave(c.nombre, c.programa)));
  let nuevos = 0, repetidos = 0, sinPagoHasta = 0;
  for (const d of lista) {
    if (existentes.has(llave(d.nombre, d.programa))) { repetidos++; continue; }
    const data = { ...d };
    if (!data.pagado_hasta && !(data.prueba_hasta && data.prueba_hasta >= hoy())) { data.pagado_hasta = mesHoy(); sinPagoHasta++; }
    data.creado = new Date().toISOString(); data.creado_por = 'datos iniciales';
    await alta('clientes', data); existentes.add(llave(d.nombre, d.programa)); nuevos++;
  }
  return { nuevos, repetidos, sinPagoHasta };
}
const sinAcentos = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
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
    const existentes = new Set(DATOS.clientes.map(c => llave(c.nombre, c.programa)));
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
    $('#cfResultado').textContent = `Listo: ${nuevos} clientes nuevos. ${repetidos} ya estaban (no se repiten). ${vacios} filas vacías.` +
      (sinPagoHasta ? ` ${sinPagoHasta} sin columna "Pagó hasta": se tomaron como al día hasta ${mesTxt(mesHoy())}. Corregí en cada cliente los que deben.` : '');
    toast('Importación lista');
  } catch (e) { $('#cfResultado').textContent = 'No se pudo importar: ' + e.message; }
}

function exportarCopia() {
  const cab = ['Cliente', 'Programa', 'Contacto', 'Teléfono', 'Alta', 'Cuota', 'Primer mes que paga', 'Pagó hasta', 'Licencia vence', 'Código de equipo', 'Clave entregada', 'Prueba hasta', 'Notas', 'Estado', 'Debe'];
  const cl = DATOS.clientes.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const f1 = [cab, ...cl.map(c => { const e = estado(c); return [c.nombre, c.programa, c.contacto, c.telefono, c.alta, +c.cuota || 0, c.primer_mes, c.pagado_hasta, c.licencia_vence, c.codigo_equipo, c.clave, c.prueba_hasta, c.notas, e.t, e.debe]; })];
  const cob = [['Fecha', 'Cliente', 'Cubre desde', 'Meses', 'Monto', 'Medio', 'Cobró', 'Nota'], ...DATOS.pagos.slice().sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')).map(p => [p.fecha, p.cliente_nombre, p.periodo, +p.meses || 1, +p.monto || 0, p.medio, p.cobro_por, p.nota])];
  const blob = XLSX_MINI.escribir([{ nombre: 'Clientes', filas: f1, plata: [5, 14] }, { nombre: 'Cobros', filas: cob, plata: [4] }]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `RoFac Clientes copia ${hoy()}.xlsx`; a.click();
}

/* ---------- modal ---------- */
function abrirModal(titulo, cuerpo, botones) {
  $('#mTit').textContent = titulo;
  $('#mCuerpo').innerHTML = cuerpo;
  const pie = $('#mPie'); pie.innerHTML = '';
  botones.forEach(b => {
    const el = document.createElement('button');
    el.className = 'btn ' + (b.c || '') + (b.izq ? ' izq' : ''); el.textContent = b.t;
    if (b.izq) el.style.marginRight = 'auto';
    el.onclick = async () => { el.disabled = true; try { await b.f(); } catch (e) { const er = $('#mErr'); if (er) er.textContent = e.message; else toast(e.message); } finally { el.disabled = false; } };
    pie.appendChild(el);
  });
  $('#modal').hidden = false;
}
function cerrarModal() { $('#modal').hidden = true; $('#mCuerpo').innerHTML = ''; }
$('#mX').onclick = cerrarModal;
$('#aviso').onclick = () => aviso('');
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') cerrarModal(); });
$$('#tabs button').forEach(b => b.onclick = () => ir(b.dataset.v));

/* ---------- arranque ---------- */
function mostrarApp(on) { $('#tabs').hidden = !on; $('#btnCerrar').hidden = !(on && MODO === 'nube'); $('#quien').textContent = on ? quienSoy() : ''; }

function pantallaLogin(error = '') {
  mostrarApp(false);
  $('#main').innerHTML = `<div class="login"><h2>Entrar</h2>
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
  if (!SUSCRITO) { SUSCRITO = true; suscribir('clientes'); suscribir('pagos'); }
  mostrarApp(true);
  VISTA = 'inicio';
  render();
}

(async function iniciar() {
  if (!nubeConfigurada()) {
    MODO = 'local';
    aviso('Modo local: los datos quedan solo en este aparato. Para compartir con tu socio, configurá Firebase (ver LEEME.txt).');
    $('#main').dataset.listo = '1';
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

// Si se pierde la sesión o vuelve la conexión, la pantalla sigue la base sola.
window.addEventListener('online', () => aviso(''));
