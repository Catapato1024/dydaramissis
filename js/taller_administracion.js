// taller_administracion.js
'use strict';

const TADM_ESTADOS = ['ingresado', 'presupuestado', 'terminado', 'entregado'];

const TADM_ESTADO_CFG = {
  ingresado:     { label: 'Ingresado',     bg: '#3b82f6', color: '#fff' },
  presupuestado: { label: 'Presupuestado', bg: '#f59e0b', color: '#000' },
  terminado:     { label: 'Terminado',     bg: '#10b981', color: '#fff' },
  entregado:     { label: 'Entregado',     bg: '#6b7280', color: '#fff' },
};

let tadm_datos      = [];
let tadm_filtro     = 'todos';
let tadm_tecnicos   = [];
let tadm_artCache   = [];
let tadm_cotizaciones = {};   // { ARS: 1, USD: 1050, ... }

// ============================================================
// RENDER PRINCIPAL
// ============================================================
function renderTallerAdministracion(contenedor) {
  contenedor.innerHTML = `
    <div class="card" style="padding:16px 20px; max-width:1100px;">
      <div class="abm-header">
        <button type="button" onclick="tadm_cargar()" class="btn secundario btn-sm">
          <i class="fa-solid fa-rotate-right"></i> Actualizar
        </button>
      </div>
      <div id="tadm-tabs" style="display:flex;gap:6px;flex-wrap:wrap;margin:14px 0 10px;"></div>
      <div style="margin-bottom:10px;">
        <input id="tadm-buscar-cliente" type="text" placeholder="Buscar por cliente..."
               oninput="tadm_renderTabla()"
               style="padding:6px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;width:280px;">
      </div>
      <div id="tadm-cuerpo"><p style="color:#6b7280;">Cargando...</p></div>
    </div>
  `;

  tadm_cargar();
}

// ============================================================
// CARGA DATOS
// ============================================================
async function tadm_cargar() {
  const cuerpo = document.getElementById('tadm-cuerpo');
  if (!cuerpo) return;
  cuerpo.innerHTML = '<p style="color:#6b7280;">Cargando...</p>';
  try {
    const [rEq, rTec, rArt, rMon] = await Promise.all([
      fetch('api_ingreso.php?action=listar'),
      fetch('api_ingreso.php?action=listar_tecnicos'),
      fetch('api_articulos.php?action=listar'),
      fetch('api_monedas.php?action=listar'),
    ]);
    tadm_datos    = await rEq.json();
    tadm_tecnicos = await rTec.json();
    tadm_artCache = await rArt.json();
    const monedas = await rMon.json();
    tadm_cotizaciones = {};
    if (Array.isArray(monedas)) monedas.forEach(m => { tadm_cotizaciones[m.Moneda] = parseFloat(m.Cotizacion) || 1; });
    if (!Array.isArray(tadm_datos)) throw new Error('Respuesta inesperada');
    tadm_renderTabs();
    tadm_renderTabla();
  } catch (e) {
    cuerpo.innerHTML = `<p style="color:#dc2626;">Error al cargar: ${e.message}</p>`;
  }
}

// ============================================================
// TABS
// ============================================================
function tadm_renderTabs() {
  const tabsEl = document.getElementById('tadm-tabs');
  if (!tabsEl) return;
  const conteos = { todos: tadm_datos.length };
  TADM_ESTADOS.forEach(e => { conteos[e] = 0; });
  tadm_datos.forEach(d => {
    const est = d.Estado || 'ingresado';
    if (conteos[est] !== undefined) conteos[est]++;
  });
  const items = [
    { key: 'todos', label: 'Todos' },
    ...TADM_ESTADOS.map(e => ({ key: e, label: TADM_ESTADO_CFG[e].label })),
  ];
  tabsEl.innerHTML = items.map(({ key, label }) => `
    <button class="tadm-tab ${tadm_filtro === key ? 'tadm-tab-activo' : ''}"
            data-filtro="${key}" onclick="tadm_setFiltro('${key}')">
      ${label} (${conteos[key] ?? 0})
    </button>`).join('');
}

function tadm_setFiltro(f) {
  tadm_filtro = f;
  document.querySelectorAll('.tadm-tab').forEach(t =>
    t.classList.toggle('tadm-tab-activo', t.dataset.filtro === f)
  );
  tadm_renderTabla();
}

// ============================================================
// RENDER TABLA
// ============================================================
function tadm_renderTabla() {
  const cuerpo = document.getElementById('tadm-cuerpo');
  if (!cuerpo) return;

  const busqCliente = (document.getElementById('tadm-buscar-cliente')?.value || '').toLowerCase().trim();

  const filas = (tadm_filtro === 'todos'
    ? tadm_datos
    : tadm_datos.filter(d => (d.Estado || 'ingresado') === tadm_filtro)
  ).filter(d => !busqCliente ||
    (d.ClienteNombre || d.Cliente || '').toLowerCase().includes(busqCliente));

  if (!filas.length) {
    cuerpo.innerHTML = '<p style="color:#6b7280;padding:12px 0;">Sin registros para mostrar.</p>';
    return;
  }

  const rows = filas.map(d => {
    const estado  = d.Estado || 'ingresado';
    const cfg     = TADM_ESTADO_CFG[estado] || TADM_ESTADO_CFG.ingresado;
    const suc     = String(d.Sucursal || 1).padStart(2, '0');
    const aci     = String(d.Aciento  || 0).padStart(5, '0');
    const dias    = d.dias_transcurridos != null ? Number(d.dias_transcurridos) : '?';
    const equipo  = [d.TipoNombre || d.Tipo_de_Equipo, d.MarcaNombre || d.Marca, d.Modelo]
                      .filter(Boolean).join(' · ');
    const falla   = tadm_esc((d.Falla_Reportada || '').substring(0, 55));
    const cnt     = d.Contador;

    return `<tr>
      <td style="white-space:nowrap;font-weight:600;">${suc}-${aci}</td>
      <td style="white-space:nowrap;">${tadm_fmtFecha(d.Fecha)}</td>
      <td style="text-align:center;">
        <span style="font-weight:700;color:${tadm_colorDias(dias)};">${dias}</span>
      </td>
      <td>${tadm_esc(d.ClienteNombre || d.Cliente || '')}</td>
      <td style="font-size:11px;">${tadm_esc(equipo)}</td>
      <td style="font-size:11px;max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
          title="${falla}">${falla}</td>
      <td>${tadm_esc(d.Tecnico || '')}</td>
      <td>
        <button class="tadm-btn-estado"
                style="background:${cfg.bg};color:${cfg.color};"
                onclick="tadm_abrirModal(${cnt})">
          ${cfg.label}
        </button>
      </td>
      <td>
        <a href="remito_ingreso.php?contador=${cnt}" target="_blank"
           style="color:#3b82f6;" title="Ver remito">
          <i class="fa-solid fa-print"></i>
        </a>
      </td>
    </tr>`;
  }).join('');

  cuerpo.innerHTML = `
    <div style="overflow-x:auto;">
      <table class="tadm-tabla">
        <thead>
          <tr>
            <th>Nro</th><th>Fecha</th><th>Días</th><th>Cliente</th>
            <th>Equipo</th><th>Falla</th><th>Técnico</th><th>Estado</th><th></th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  `;
}

// ============================================================
// MODAL
// ============================================================
function tadm_abrirModal(cnt) {
  const d = tadm_datos.find(x => Number(x.Contador) === Number(cnt));
  if (!d) return;

  const estado     = d.Estado || 'ingresado';
  const terminado  = estado === 'terminado';
  const suc        = String(d.Sucursal || 1).padStart(2, '0');
  const aci        = String(d.Aciento  || 0).padStart(5, '0');
  const dis        = terminado ? 'disabled' : '';
  const roStyle    = terminado ? 'background:#f1f5f9;color:#6b7280;cursor:not-allowed;' : '';

  // Select de técnicos
  const tecOpts = tadm_tecnicos.map(t => {
    const sel = (d.Tecnico || '').trim().toUpperCase() === t.Nombre.trim().toUpperCase()
              || d.Tecnico === t.Codigo ? 'selected' : '';
    return `<option value="${tadm_esc(t.Nombre)}" ${sel}>${tadm_esc(t.Nombre)}</option>`;
  }).join('');
  const tecSelect = `
    <select id="tadm-f-tecnico" ${dis} style="${roStyle}">
      <option value="">— Sin asignar —</option>
      ${tecOpts}
    </select>`;

  // Fecha presupuesto: valor actual o hoy
  const hoy    = new Date().toISOString().substring(0, 10);
  const fechaP = (d.FechaP && !d.FechaP.startsWith('1900')) ? d.FechaP.substring(0, 10) : hoy;

  // Importe cobrado y Fecha cobro: siempre solo lectura
  const importeVal = d.Importe ? Number(d.Importe).toLocaleString('es-AR', { minimumFractionDigits: 2 }) : '—';
  const fechaCVal  = (d.FechaC && !d.FechaC.startsWith('1900')) ? tadm_fmtFecha(d.FechaC) : '—';

  // Footer según estado
  let footerBtns = '';
  if (terminado) {
    footerBtns = `
      <button type="button" class="btn btn-sm"
              style="background:#f59e0b;color:#000;font-weight:700;border:none;"
              onclick="tadm_represupuestar(${cnt})">
        <i class="fa-solid fa-rotate-left"></i> Re-presupuestar
      </button>
      <button type="button" class="btn btn-sm" onclick="tadm_cerrarModal()">Salir</button>`;
  } else if (estado === 'presupuestado') {
    footerBtns = `
      <button type="button" class="btn btn-sm"
              style="background:#f59e0b;color:#000;font-weight:700;border:none;"
              onclick="tadm_presupuestar(${cnt})">
        <i class="fa-solid fa-file-invoice-dollar"></i> Presupuestar
      </button>
      <button type="button" class="btn btn-sm"
              style="background:#10b981;color:#fff;font-weight:700;border:none;"
              onclick="tadm_terminar(${cnt})">
        <i class="fa-solid fa-circle-check"></i> Terminado
      </button>
      <button type="button" class="btn btn-sm" onclick="tadm_cerrarModal()">Cancelar</button>`;
  } else {
    footerBtns = `
      <button type="button" class="btn btn-sm"
              style="background:#f59e0b;color:#000;font-weight:700;border:none;"
              onclick="tadm_presupuestar(${cnt})">
        <i class="fa-solid fa-file-invoice-dollar"></i> Presupuestar
      </button>
      <button type="button" class="btn btn-sm" onclick="tadm_cerrarModal()">Cancelar</button>`;
  }

  const overlay = document.createElement('div');
  overlay.id    = 'tadm-overlay';
  overlay.className = 'tadm-overlay';
  overlay.innerHTML = `
    <div class="tadm-modal">

      <div class="tadm-modal-header">
        <div>
          <span class="tadm-modal-nro">Ingreso ${suc}-${aci}</span>
          <span class="tadm-modal-fecha">${tadm_fmtFecha(d.Fecha)}</span>
        </div>
        <button type="button" class="tadm-modal-cerrar" onclick="tadm_cerrarModal()">✕</button>
      </div>

      <div class="tadm-modal-body">

        <!-- IZQUIERDA: solo lectura -->
        <div class="tadm-modal-col">
          <div class="tadm-modal-sec-title">Datos del equipo</div>
          <div class="tadm-modal-field-ro"><span class="tadm-ro-lbl">Cliente</span>
            <span class="tadm-ro-val">${tadm_esc(d.ClienteNombre || d.Cliente || '—')}</span></div>
          <div class="tadm-modal-field-ro"><span class="tadm-ro-lbl">Teléfono</span>
            <span class="tadm-ro-val">${tadm_esc(d.ClienteTelefono || '—')}</span></div>
          <div class="tadm-modal-field-ro"><span class="tadm-ro-lbl">Tipo</span>
            <span class="tadm-ro-val">${tadm_esc(d.TipoNombre || d.Tipo_de_Equipo || '—')}</span></div>
          <div class="tadm-modal-field-ro"><span class="tadm-ro-lbl">Marca</span>
            <span class="tadm-ro-val">${tadm_esc(d.MarcaNombre || d.Marca || '—')}</span></div>
          <div class="tadm-modal-field-ro"><span class="tadm-ro-lbl">Modelo</span>
            <span class="tadm-ro-val">${tadm_esc(d.Modelo || '—')}</span></div>
          <div class="tadm-modal-field-ro"><span class="tadm-ro-lbl">N° Serie</span>
            <span class="tadm-ro-val">${tadm_esc(d.Serie || '—')}</span></div>
          <div class="tadm-modal-field-ro"><span class="tadm-ro-lbl">Accesorios</span>
            <span class="tadm-ro-val">${tadm_esc(d.Accesorios || '—')}</span></div>
          <div class="tadm-modal-field-ro" style="align-items:flex-start;">
            <span class="tadm-ro-lbl" style="padding-top:2px;">Falla reportada</span>
            <span class="tadm-ro-val" style="white-space:pre-wrap;">${tadm_esc(d.Falla_Reportada || '—')}</span>
          </div>
        </div>

        <!-- DERECHA: editable (bloqueada si terminado) -->
        <div class="tadm-modal-col">
          <div class="tadm-modal-sec-title">Gestión</div>

          <div class="tadm-modal-field">
            <label>Técnico</label>
            ${tecSelect}
          </div>
          <div class="tadm-modal-field">
            <label>Falla detectada</label>
            <textarea id="tadm-f-falla-det" maxlength="200" rows="3" ${dis}
                      style="${roStyle}">${tadm_esc(d.Falla_detectada || '')}</textarea>
          </div>
          <div class="tadm-modal-2col">
            <div class="tadm-modal-field">
              <label>Presupuesto $</label>
              <input id="tadm-f-presupuesto" type="number" step="0.01" min="0"
                     value="${d.Presupuesto || ''}" ${dis} style="${roStyle}">
            </div>
            <div class="tadm-modal-field">
              <label>Fecha presupuesto</label>
              <input id="tadm-f-fechap" type="date" value="${fechaP}" ${dis} style="${roStyle}">
            </div>
          </div>
          <div class="tadm-modal-2col">
            <div class="tadm-modal-field">
              <label>Importe cobrado $</label>
              <input type="text" value="${importeVal}" readonly
                     style="background:#f1f5f9;color:#6b7280;cursor:not-allowed;">
            </div>
            <div class="tadm-modal-field">
              <label>Fecha cobro</label>
              <input type="text" value="${fechaCVal}" readonly
                     style="background:#f1f5f9;color:#6b7280;cursor:not-allowed;">
            </div>
          </div>
          <div class="tadm-modal-field">
            <label>Observaciones</label>
            <textarea id="tadm-f-obs" maxlength="200" rows="2" ${dis}
                      style="${roStyle}">${tadm_esc(d.Obsebaciones || '')}</textarea>
          </div>
        </div>

      </div><!-- /body -->

      ${['ingresado','presupuestado','terminado'].includes(estado) ? `
      <div class="tadm-modal-repuestos">
        <div class="tadm-modal-sec-title" style="margin-bottom:10px;">Repuestos / Materiales</div>
        ${!terminado ? `<div class="tadm-rep-search-row">
          <div style="flex:1;position:relative;">
            <input id="tadm-rep-buscar" type="text" placeholder="Código o descripción del artículo..."
                   autocomplete="off" oninput="tadm_repFiltrar()"
                   style="width:100%;padding:5px 8px;border:1px solid #cbd5e1;border-radius:5px;font-size:12px;">
            <div id="tadm-rep-drop" class="tadm-rep-drop" style="display:none;"></div>
          </div>
          <input id="tadm-rep-cant" type="number" step="0.01" min="0.01" value="1" placeholder="Cant."
                 style="width:72px;padding:5px 6px;border:1px solid #cbd5e1;border-radius:5px;font-size:12px;">
          <div style="display:flex;flex-direction:column;gap:2px;">
            <input id="tadm-rep-costo" type="number" step="0.0001" min="0" value="0" placeholder="Costo"
                   style="width:110px;padding:5px 6px;border:1px solid #cbd5e1;border-radius:5px;font-size:12px;">
            <span id="tadm-rep-moneda-lbl" style="font-size:10px;color:#6b7280;padding-left:4px;"></span>
          </div>
          <button type="button" class="btn primario btn-sm" onclick="tadm_agregarRepuesto(${cnt})">
            <i class="fa-solid fa-plus"></i> Agregar
          </button>
        </div>` : ''}
        <div id="tadm-rep-lista" style="margin-top:8px;">
          <p style="color:#9ca3af;font-size:12px;">Cargando repuestos...</p>
        </div>
      </div>` : ''}

      <div class="tadm-modal-footer">
        ${footerBtns}
        <a href="remito_ingreso.php?contador=${cnt}" target="_blank"
           class="btn secundario btn-sm" style="text-decoration:none;margin-left:auto;">
          <i class="fa-solid fa-print"></i> Remito
        </a>
      </div>

    </div>
  `;

  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => { if (e.target === overlay) tadm_cerrarModal(); });

  if (['ingresado','presupuestado','terminado'].includes(estado)) tadm_cargarRepuestos(cnt);
}

function tadm_cerrarModal() {
  const o = document.getElementById('tadm-overlay');
  if (o) o.remove();
}

// ============================================================
// ACCIONES DE ESTADO
// ============================================================
async function tadm_presupuestar(cnt) {
  await tadm_guardarModal(cnt, 'presupuestado');
}

async function tadm_terminar(cnt) {
  await tadm_guardarModal(cnt, 'terminado');
}

async function tadm_represupuestar(cnt) {
  // Solo cambia el estado, no toca los campos (están bloqueados)
  const d = tadm_datos.find(x => Number(x.Contador) === Number(cnt));
  if (!d) return;
  try {
    const r = await fetch('api_ingreso.php?action=cambiar_estado', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ Contador: cnt, Estado: 'presupuestado' }),
    });
    const res = await r.json();
    if (!res.ok) throw new Error(res.message || 'Error');
    const idx = tadm_datos.findIndex(x => Number(x.Contador) === Number(cnt));
    if (idx !== -1) tadm_datos[idx].Estado = 'presupuestado';
    tadm_cerrarModal();
    tadm_renderTabs();
    tadm_renderTabla();
  } catch (e) {
    alert('Error: ' + e.message);
  }
}

// ============================================================
// GUARDAR DESDE MODAL
// ============================================================
async function tadm_guardarModal(cnt, nuevoEstado = null) {
  const d = tadm_datos.find(x => Number(x.Contador) === Number(cnt));
  if (!d) return;

  const estado = nuevoEstado ?? (d.Estado || 'ingresado');

  const payload = {
    ...d,
    Tecnico:         document.getElementById('tadm-f-tecnico')?.value     ?? d.Tecnico,
    Falla_detectada: document.getElementById('tadm-f-falla-det')?.value   ?? d.Falla_detectada,
    Presupuesto:     document.getElementById('tadm-f-presupuesto')?.value ?? d.Presupuesto,
    FechaP:          document.getElementById('tadm-f-fechap')?.value      || null,
    Obsebaciones:    document.getElementById('tadm-f-obs')?.value         ?? d.Obsebaciones,
    Estado:          estado,
    // Importe y FechaC no se tocan — vienen del objeto original (d)
  };

  try {
    const r = await fetch('api_ingreso.php?action=guardar', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });
    const res = await r.json();
    if (!res.ok) throw new Error(res.message || 'Error al guardar');

    // Actualizar array local
    const idx = tadm_datos.findIndex(x => Number(x.Contador) === Number(cnt));
    if (idx !== -1) {
      Object.assign(tadm_datos[idx], {
        Tecnico:         payload.Tecnico,
        Falla_detectada: payload.Falla_detectada,
        Presupuesto:     payload.Presupuesto,
        FechaP:          payload.FechaP,
        Obsebaciones:    payload.Obsebaciones,
        Estado:          estado,
      });
    }

    tadm_cerrarModal();
    tadm_renderTabs();
    tadm_renderTabla();
  } catch (e) {
    alert('Error al guardar: ' + e.message);
  }
}

// ============================================================
// REPUESTOS
// ============================================================
async function tadm_cargarRepuestos(cnt) {
  const el = document.getElementById('tadm-rep-lista');
  if (!el) return;
  try {
    const r = await fetch(`api_ingreso.php?action=listar_repuestos&contador=${cnt}`);
    const lista = await r.json();
    const d = tadm_datos.find(x => Number(x.Contador) === Number(cnt));
    const bloqueado = d && d.Estado === 'terminado';
    tadm_renderRepuestos(cnt, lista, bloqueado);
  } catch(e) {
    if (el) el.innerHTML = `<p style="color:#dc2626;font-size:12px;">Error: ${e.message}</p>`;
  }
}

function tadm_renderRepuestos(cnt, lista, bloqueado = false) {
  const el = document.getElementById('tadm-rep-lista');
  if (!el) return;
  if (!lista.length) {
    el.innerHTML = '<p style="color:#9ca3af;font-size:12px;">Sin repuestos agregados.</p>';
    return;
  }
  const fmtP = v => parseFloat(v || 0).toLocaleString('es-AR', { minimumFractionDigits: 2 });
  let total = 0;
  const rows = lista.map(r => {
    const mon    = r.moneda || 'ARS';
    const cMon   = parseFloat(r.costo_moneda || 0);
    const cPesos = parseFloat(r.costo_pesos  || 0);
    const subP   = parseFloat(r.cantidad) * cPesos;
    total += subP;
    const costoLabel = mon === 'ARS'
      ? `$ ${fmtP(cMon)}`
      : `${mon} ${fmtP(cMon)}`;
    return `<tr>
      <td>${tadm_esc(r.articulo_codigo)}</td>
      <td>${tadm_esc(r.descripcion)}</td>
      <td style="text-align:right;">${fmtP(r.cantidad)}</td>
      <td style="text-align:right;white-space:nowrap;">${costoLabel}</td>
      <td style="text-align:right;color:#6b7280;font-size:11px;">$ ${fmtP(cPesos)}</td>
      <td style="text-align:right;font-weight:600;">$ ${fmtP(subP)}</td>
      <td style="text-align:center;">${!bloqueado ? `
        <button type="button" onclick="tadm_quitarRepuesto(${cnt},${r.id})"
                style="background:none;border:none;color:#dc2626;cursor:pointer;font-size:13px;"
                title="Quitar">✕</button>` : ''}
      </td>
    </tr>`;
  }).join('');
  el.innerHTML = `
    <table style="width:100%;border-collapse:collapse;font-size:12px;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th style="padding:5px 8px;text-align:left;border-bottom:1px solid #e5e7eb;">Código</th>
          <th style="padding:5px 8px;text-align:left;border-bottom:1px solid #e5e7eb;">Descripción</th>
          <th style="padding:5px 8px;text-align:right;border-bottom:1px solid #e5e7eb;">Cant.</th>
          <th style="padding:5px 8px;text-align:right;border-bottom:1px solid #e5e7eb;">Costo</th>
          <th style="padding:5px 8px;text-align:right;border-bottom:1px solid #e5e7eb;">En $</th>
          <th style="padding:5px 8px;text-align:right;border-bottom:1px solid #e5e7eb;">Subtotal $</th>
          <th style="padding:5px 8px;border-bottom:1px solid #e5e7eb;"></th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
      <tfoot>
        <tr>
          <td colspan="5" style="padding:5px 8px;text-align:right;font-weight:700;border-top:2px solid #1e3a8a;color:#1e3a8a;">Total costo repuestos:</td>
          <td style="padding:5px 8px;text-align:right;font-weight:700;border-top:2px solid #1e3a8a;color:#1e3a8a;">$ ${fmtP(total)}</td>
          <td style="border-top:2px solid #1e3a8a;"></td>
        </tr>
      </tfoot>
    </table>`;
}

function tadm_repFiltrar() {
  const q   = (document.getElementById('tadm-rep-buscar')?.value || '').toLowerCase().trim();
  const drop = document.getElementById('tadm-rep-drop');
  if (!drop) return;
  if (!q || q.length < 1) { drop.style.display = 'none'; return; }

  const matches = tadm_artCache.filter(a =>
    String(a.Codigo_Unico || '').toLowerCase().includes(q) ||
    String(a.Descripcion  || '').toLowerCase().includes(q)
  ).slice(0, 12);

  if (!matches.length) { drop.style.display = 'none'; return; }

  drop.innerHTML = matches.map(a => {
    const mon    = a.Moneda_Costo || 'ARS';
    const costo  = parseFloat(a.Costo || 0);
    const fmtCosto = costo.toLocaleString('es-AR', { minimumFractionDigits: 2 });
    const costoLabel = mon === 'ARS' ? `$ ${fmtCosto}` : `${mon} ${fmtCosto}`;
    return `<div class="tadm-rep-drop-item"
      onclick="tadm_repSeleccionar('${tadm_esc(a.Codigo_Unico)}','${tadm_esc(a.Descripcion)}',${costo},'${mon}')">
      <span style="font-weight:600;color:#1e3a8a;">${tadm_esc(a.Codigo_Unico)}</span>
      <span style="margin-left:8px;">${tadm_esc(a.Descripcion)}</span>
      <span style="margin-left:auto;color:#6b7280;">${costoLabel}</span>
    </div>`;
  }).join('');
  drop.style.display = 'block';
}

function tadm_repSeleccionar(codigo, desc, costo, moneda) {
  const inp   = document.getElementById('tadm-rep-buscar');
  const drop  = document.getElementById('tadm-rep-drop');
  const preci = document.getElementById('tadm-rep-costo');
  const monEl = document.getElementById('tadm-rep-moneda-lbl');
  if (inp) {
    inp.value = codigo + ' — ' + desc;
    inp.dataset.codigo = codigo;
    inp.dataset.desc   = desc;
    inp.dataset.moneda = moneda || 'ARS';
  }
  if (drop)  drop.style.display = 'none';
  if (preci) preci.value = costo;
  if (monEl) {
    const cot   = tadm_cotizaciones[moneda] || 1;
    const pesos = costo * cot;
    const fmtP  = v => v.toLocaleString('es-AR', { minimumFractionDigits: 2 });
    monEl.textContent = moneda !== 'ARS'
      ? `${moneda}  →  $ ${fmtP(pesos)}`
      : 'ARS';
  }
  document.getElementById('tadm-rep-cant')?.focus();
}

async function tadm_agregarRepuesto(cnt) {
  const inp       = document.getElementById('tadm-rep-buscar');
  const cant      = parseFloat(document.getElementById('tadm-rep-cant')?.value  || 1);
  const costoMon  = parseFloat(document.getElementById('tadm-rep-costo')?.value || 0);
  const cod       = inp?.dataset.codigo || '';
  const desc      = inp?.dataset.desc   || '';
  const moneda    = inp?.dataset.moneda || 'ARS';
  const cot       = tadm_cotizaciones[moneda] || 1;
  const costoPesos = parseFloat((costoMon * cot).toFixed(2));

  if (!cod) { alert('Seleccione un artículo de la lista.'); return; }
  if (cant <= 0) { alert('La cantidad debe ser mayor a 0.'); return; }

  try {
    const r = await fetch('api_ingreso.php?action=agregar_repuesto', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ Contador: cnt, articulo_codigo: cod, descripcion: desc,
                             cantidad: cant, costo_moneda: costoMon, moneda, costo_pesos: costoPesos }),
    });
    const res = await r.json();
    if (!res.ok) throw new Error(res.message || 'Error');

    if (inp) { inp.value = ''; delete inp.dataset.codigo; delete inp.dataset.desc; delete inp.dataset.moneda; }
    const monLbl = document.getElementById('tadm-rep-moneda-lbl');
    if (monLbl) monLbl.textContent = '';
    document.getElementById('tadm-rep-cant')  && (document.getElementById('tadm-rep-cant').value  = 1);
    document.getElementById('tadm-rep-costo') && (document.getElementById('tadm-rep-costo').value = 0);

    tadm_cargarRepuestos(cnt);
  } catch(e) { alert('Error: ' + e.message); }
}

async function tadm_quitarRepuesto(cnt, id) {
  if (!confirm('¿Quitar este repuesto y devolver al stock?')) return;
  try {
    const r = await fetch('api_ingreso.php?action=quitar_repuesto', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const res = await r.json();
    if (!res.ok) throw new Error(res.message || 'Error');
    tadm_cargarRepuestos(cnt);
  } catch(e) { alert('Error: ' + e.message); }
}

// ============================================================
// HELPERS
// ============================================================
function tadm_fmtFecha(v) {
  if (!v) return '';
  return v.substring(0, 10).split('-').reverse().join('/');
}

function tadm_colorDias(dias) {
  if (typeof dias !== 'number') return '#6b7280';
  if (dias <= 3)  return '#10b981';
  if (dias <= 7)  return '#f59e0b';
  if (dias <= 14) return '#ef4444';
  return '#7f1d1d';
}

function tadm_esc(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
