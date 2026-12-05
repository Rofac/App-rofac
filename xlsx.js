/* Leer y escribir archivos de Excel (.xlsx) sin internet y sin instalar nada.
   Un .xlsx es un .zip con archivos XML adentro. */
'use strict';

const XLSX_MINI = (() => {
  const u16 = (b, o) => b[o] | (b[o + 1] << 8);
  const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
  const dec = new TextDecoder('utf-8');

  async function inflar(datos) {
    const ds = new DecompressionStream('deflate-raw');
    const r = new Response(new Blob([datos]).stream().pipeThrough(ds));
    return new Uint8Array(await r.arrayBuffer());
  }

  /* devuelve {nombre: Uint8Array} con los archivos del zip */
  async function abrirZip(buf) {
    const b = new Uint8Array(buf);
    let fin = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (u32(b, i) === 0x06054b50) { fin = i; break; }
    if (fin < 0) throw new Error('Ese archivo no se puede leer. Si termina en .xls o .csv: abrilo con Excel y guardalo como "Libro de Excel (.xlsx)".');
    const n = u16(b, fin + 10); let p = u32(b, fin + 16);
    const out = {};
    for (let k = 0; k < n; k++) {
      if (u32(b, p) !== 0x02014b50) break;
      const metodo = u16(b, p + 10), comp = u32(b, p + 20), ln = u16(b, p + 28), le = u16(b, p + 30), lc = u16(b, p + 32), off = u32(b, p + 42);
      const nombre = dec.decode(b.subarray(p + 46, p + 46 + ln));
      const ini = off + 30 + u16(b, off + 26) + u16(b, off + 28), datos = b.subarray(ini, ini + comp);
      out[nombre] = { metodo, datos };
      p += 46 + ln + le + lc;
    }
    return {
      nombres: Object.keys(out),
      async texto(nombre) { const f = out[nombre]; if (!f) return null; return dec.decode(f.metodo === 8 ? await inflar(f.datos) : f.datos); },
    };
  }

  const xml = t => new DOMParser().parseFromString(t, 'application/xml');
  /* algunos programas (como Plex) escriben las etiquetas con prefijo (<x:sheet>): se buscan por el nombre sin prefijo */
  const tags = (el, nombre) => [...el.getElementsByTagNameNS('*', nombre)];
  const attr = (el, nombre) => { for (const a of el.attributes) if (a.localName === nombre) return a.value; return null; };
  const col = ref => { let n = 0; for (const ch of ref) { const c = ch.charCodeAt(0); if (c < 65 || c > 90) break; n = n * 26 + c - 64; } return n - 1; };

  /* lee la primera hoja (o la que se pida): devuelve un arreglo de filas */
  async function leer(buf, nombreHoja) {
    const z = await abrirZip(buf);
    const nWb = z.nombres.find(n => /(^|\/)workbook\.xml$/i.test(n)) || 'xl/workbook.xml', base = nWb.replace(/workbook\.xml$/i, '');
    const twb = await z.texto(nWb); if (!twb) throw new Error('El archivo no es un Excel (.xlsx). Abrilo con Excel y guardalo como "Libro de Excel (.xlsx)".');
    const wb = xml(twb);
    const hojas = tags(wb, 'sheet');
    if (!hojas.length) throw new Error('El Excel no tiene hojas');
    const rels = xml(await z.texto(base + '_rels/workbook.xml.rels') || '<r/>');
    const hoja = (nombreHoja && hojas.find(h => attr(h, 'name') === nombreHoja)) || hojas[0];
    const rid = attr(hoja, 'id');
    let destino = 'worksheets/sheet1.xml';
    for (const r of tags(rels, 'Relationship')) if (r.getAttribute('Id') === rid) destino = r.getAttribute('Target');
    const ruta = destino.startsWith('/') ? destino.slice(1) : base + destino;
    const ss = [];
    const tss = await z.texto(z.nombres.find(n => /sharedStrings\.xml$/i.test(n)) || base + 'sharedStrings.xml');
    if (tss) for (const si of tags(xml(tss), 'si')) { let s = ''; for (const t of tags(si, 't')) s += t.textContent; ss.push(s); }
    const th = await z.texto(ruta) || await z.texto(z.nombres.find(n => /worksheets\/[^/]+\.xml$/i.test(n)));
    if (!th) throw new Error('No encontré la hoja dentro del Excel');
    const filas = [];
    for (const row of tags(xml(th), 'row')) {
      const f = [];
      let i = 0;
      for (const c of tags(row, 'c')) {
        const r = c.getAttribute('r'); if (r) i = col(r);
        const t = c.getAttribute('t'), v = tags(c, 'v')[0];
        let val = null;
        if (t === 's') val = v ? ss[+v.textContent] : '';
        else if (t === 'inlineStr') { val = ''; for (const x of tags(c, 't')) val += x.textContent; }
        else if (t === 'str' || t === 'e') val = v ? v.textContent : '';
        else if (t === 'b') val = v ? v.textContent === '1' : false;
        else if (v) { const tx = v.textContent; val = /^-?\d+$/.test(tx) && tx.replace('-', '').length > 15 ? tx : +tx; }
        f[i++] = val;
      }
      filas[(+row.getAttribute('r') || filas.length + 1) - 1] = f;
    }
    return Array.from({ length: filas.length }, (_, i) => filas[i] || []);   // rellena las filas vacías (huecos) que deja Excel
  }

  /* ---------- escribir ---------- */
  const TABLA_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = TABLA_CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(archivos) {   // [{nombre, texto}] sin comprimir
    const enc = new TextEncoder(), partes = [], central = []; let off = 0;
    for (const a of archivos) {
      const n = enc.encode(a.nombre), d = enc.encode(a.texto), c = crc32(d);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true);
      h.setUint16(26, n.length, true); h.setUint16(28, 0, true);
      partes.push(new Uint8Array(h.buffer), n, d);
      const ce = new DataView(new ArrayBuffer(46));
      ce.setUint32(0, 0x02014b50, true); ce.setUint16(4, 20, true); ce.setUint16(6, 20, true); ce.setUint16(8, 0x0800, true); ce.setUint16(10, 0, true);
      ce.setUint16(12, 0, true); ce.setUint16(14, 0x21, true); ce.setUint32(16, c, true); ce.setUint32(20, d.length, true); ce.setUint32(24, d.length, true);
      ce.setUint16(28, n.length, true); ce.setUint32(42, off, true);
      central.push(new Uint8Array(ce.buffer), n);
      off += 30 + n.length + d.length;
    }
    const tamC = central.reduce((s, x) => s + x.length, 0), f = new DataView(new ArrayBuffer(22));
    f.setUint32(0, 0x06054b50, true); f.setUint16(8, archivos.length, true); f.setUint16(10, archivos.length, true); f.setUint32(12, tamC, true); f.setUint32(16, off, true);
    return new Blob([...partes, ...central, new Uint8Array(f.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  const escX = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
  const letra = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = (i - m - 1) / 26; } return s; };

  /* hojas = [{nombre, filas:[[...]], anchos:[...], plata:[índices de columnas con $]}]. La fila 0 es el encabezado (negrita) */
  function escribir(hojas) {
    const arch = [];
    arch.push({ nombre: '[Content_Types].xml', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas.map((h, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` });
    arch.push({ nombre: '_rels/.rels', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` });
    arch.push({ nombre: 'xl/workbook.xml', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${hojas.map((h, i) => `<sheet name="${escX(h.nombre.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` });
    arch.push({ nombre: 'xl/_rels/workbook.xml.rels', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((h, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` });
    arch.push({ nombre: 'xl/styles.xml', texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;$&quot; #,##0.00;[Red]&quot;-$&quot; #,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDE7F0"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/></cellXfs></styleSheet>` });
    hojas.forEach((h, i) => {
      const plata = new Set(h.plata || []);
      const filas = h.filas.map((f, r) => `<row r="${r + 1}">${f.map((v, c) => {
        if (v === null || v === undefined || v === '') return '';
        const ref = letra(c) + (r + 1), s = r === 0 ? ' s="1"' : plata.has(c) ? ' s="2"' : '';
        return typeof v === 'number' && isFinite(v) ? `<c r="${ref}"${s}><v>${v}</v></c>` : `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${escX(v)}</t></is></c>`;
      }).join('')}</row>`).join('');
      const cols = h.anchos ? `<cols>${h.anchos.map((a, c) => `<col min="${c + 1}" max="${c + 1}" width="${a}" customWidth="1"/>`).join('')}</cols>` : '';
      arch.push({ nombre: `xl/worksheets/sheet${i + 1}.xml`, texto: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${filas}</sheetData>${h.filas.length > 1 ? `<autoFilter ref="A1:${letra(Math.max(0, h.filas[0].length - 1))}${h.filas.length}"/>` : ''}</worksheet>` });
    });
    return zip(arch);
  }

  return { leer, escribir };
})();
