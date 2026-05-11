// compra_recibos.js
let cr_facturas          = [];
let cr_editId            = null;
let cr_provCache         = null;
let cr_cuentasBanCache   = null;
let _cr_datosParaGuardar = null;
let cr_ccMovs            = [];
let cr_seleccionados     = new Set();
let cr_provMoneda        = 'ARS';
let cr_provCotizacion    = 1;
let cr_monedasCache      = null;

// ============================================================
// PUNTO DE ENTRADA
// ============================================================
function renderCompraRecibos(contenedor) {
  if (window.ingresoProveedorSeleccionado && window._crEstadoGuardado !== undefined) {
    const prov  = window.ingresoProveedorSeleccionado;
    const state = window._crEstadoGuardado;
    window.ingresoProveedorSeleccionado = null;
    window._crEstadoGuardado = undefined;
    cr_editId = state.editId;
    cr_abrirFormulario(state.editId, state, prov);
    return;
  }
  cr_abrirFormulario(null);
}

function cr_irABMProveedores() {
  window._crEstadoGuardado = {
    editId:      cr_editId,
    numero:      document.getElementById('cr-numero')?.value      || '',
    fecha:       document.getElementById('cr-fecha')?.value       || '',
    obs:         document.getElementById('cr-observacion')?.value || '',
    totalManual: document.getElementById('cr-total-input')?.value || '0',
  };
  window.modoSeleccionProveedor        = true;
  window.modoSeleccionProveedorRetorno = 'compra_recibos';
  window.cargarSeccion('abm_proveedores');
}

// ============================================================
// LISTA
// ============================================================
function cr_mostrarLista(contenedor) {
  contenedor = contenedor || document.getElementById('contenido');
  cr_editId         = null;
  cr_ccMovs         = [];
  cr_seleccionados  = new Set();
  cr_provMoneda     = 'ARS';
  cr_provCotizacion = 1;
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <button id="cr-btn-nuevo" class="btn primario btn-sm">
          <i class="fa-solid fa-plus"></i> Nuevo Recibo
        </button>
        <input type="text" id="cr-buscar" class="abm-buscar" placeholder="Buscar por N°, proveedor..." style="width:240px;margin:0;">
      </div>
      <div class="abm-tabla-scroll">
        <table id="cr-tabla" style="min-width:600px;">
          <thead>
            <tr>
              <th style="width:70px;text-align:right;">N°</th>
              <th style="width:105px;">Fecha</th>
              <th>Proveedor</th>
              <th style="width:130px;text-align:right;">Total $</th>
              <th style="width:75px;text-align:center;">Estado</th>
              <th style="width:38px;"></th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
    </div>
  `;
  document.getElementById('cr-btn-nuevo').onclick = () => cr_abrirFormulario(null);
  document.getElementById('cr-buscar').addEventListener('input', cr_renderTablaLista);
  cr_cargarLista();
}

async function cr_cargarLista() {
  try {
    const r = await fetch('api_compras.php?action=listar&tipo_doc=recibo');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cr_facturas = await r.json();
    cr_renderTablaLista();
  } catch(e) { alert('Error al cargar recibos: ' + e.message); }
}

function cr_renderTablaLista() {
  const tbody = document.querySelector('#cr-tabla tbody');
  if (!tbody) return;
  const q   = (document.getElementById('cr-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';
  cr_facturas.forEach(f => {
    const str    = `${f.numero} ${f.proveedor_razon||''}`.toLowerCase();
    if (q && !str.includes(q)) return;
    const activa = f.estado !== 'anulada';
    const tr = document.createElement('tr');
    if (!activa) tr.style.opacity = '0.55';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td style="text-align:right;font-weight:600;">${String(f.numero).padStart(5,'0')}</td>
      <td>${f.fecha||''}</td>
      <td>${f.proveedor_razon||''}</td>
      <td style="text-align:right;font-weight:600;">${fmt(f.total)}</td>
      <td style="text-align:center;">
        <span style="font-size:.7rem;padding:2px 7px;border-radius:10px;
          background:${activa?'#fef3c7':'#fee2e2'};color:${activa?'#b45309':'#dc2626'}">
          ${activa?'Activo':'Anulado'}
        </span>
      </td>
      <td>
        <button class="btn-mini cr-abrir" data-id="${f.id}" title="Abrir">
          <i class="fa-solid fa-folder-open"></i>
        </button>
      </td>
    `;
    tr.querySelector('.cr-abrir').onclick = e => { e.stopPropagation(); cr_abrirFormulario(f.id); };
    tr.ondblclick = () => cr_abrirFormulario(f.id);
    tbody.appendChild(tr);
  });
  if (!tbody.children.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:24px;">Sin recibos</td></tr>`;
  }
}

// ============================================================
// FORMULARIO
// ============================================================
async function cr_abrirFormulario(id, preState = null, provRetorno = null) {
  const contenedor = document.getElementById('contenido');
  cr_editId = id;
  if (!preState) {
    cr_ccMovs        = [];
    cr_seleccionados = new Set();
  }
  const hoy    = new Date().toISOString().slice(0,10);
  const esNuevo = !id;

  contenedor.innerHTML = `
    <div class="card vf-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;align-items:center;">
          ${esNuevo
            ? `<button id="cr-btn-guardar" class="btn primario btn-sm">
                 <i class="fa-solid fa-hand-holding-dollar"></i> Pagar
               </button>`
            : `<button id="cr-btn-anular" class="btn peligro btn-sm">
                 <i class="fa-solid fa-ban"></i> Anular
               </button>`}
          <button id="cr-btn-listado" class="btn btn-sm">
            <i class="fa-solid fa-list"></i> Listado
          </button>
        </div>
      </div>

      <div class="vf-fila vf-cabecera">
        <div class="vf-field" style="width:160px">
          <label>N° Recibo</label>
          <input id="cr-numero" type="text" maxlength="20" placeholder="Ingresá el N°"
            style="font-weight:700;color:#b45309;letter-spacing:.05em">
        </div>
        <div class="vf-field" style="width:155px">
          <label>Fecha</label>
          <input id="cr-fecha" type="date" value="${hoy}"
            ${!esNuevo ? 'readonly style="background:#f8fafc"' : ''}>
        </div>
        <div class="vf-field" style="flex:1">
          <label>Observación</label>
          <input id="cr-observacion" type="text" maxlength="200"
            ${!esNuevo ? 'readonly style="background:#f8fafc"' : ''}>
        </div>
      </div>

      <div class="vf-fila vf-cliente-row">
        <div class="vf-field">
          <label>Proveedor</label>
          <div class="vf-input-btn-group">
            <input id="cr-prov-codigo" type="text" maxlength="25" placeholder="Código"
              style="width:90px${!esNuevo ? ';background:#f8fafc' : ''}"
              ${!esNuevo ? 'readonly' : ''}>
            ${esNuevo ? `<button type="button" id="cr-btn-prov" class="btn secundario btn-sm" title="Buscar en ABM Proveedores">
              <i class="fa-solid fa-magnifying-glass"></i>
            </button>` : ''}
          </div>
        </div>
        <div class="vf-field" style="flex:2;min-width:160px">
          <label>Razón Social</label>
          <input id="cr-prov-razon" type="text" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div style="padding:4px 16px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;
             display:flex;flex-direction:column;align-items:center;min-width:150px;justify-content:center;">
          <span style="font-size:.75rem;color:#64748b;">Saldo CC</span>
          <span id="cr-saldo-lbl" style="font-size:1.1rem;font-weight:700;color:#b45309;">$ 0,00</span>
        </div>
      </div>

      <div id="cr-panel-cc" style="margin:8px 0;">
        <div style="padding:7px 12px;background:#fff7ed;border:1px solid #fed7aa;
             border-radius:8px 8px 0 0;display:flex;justify-content:space-between;align-items:center;">
          <span style="font-weight:700;color:#b45309;font-size:.85rem;">
            <i class="fa-solid fa-file-invoice-dollar" style="margin-right:5px;"></i>
            Facturas en Cuenta Corriente
          </span>
          <span id="cr-sel-resumen" style="font-size:.8rem;color:#64748b;font-weight:400;"></span>
        </div>
        <div style="border:1px solid #fed7aa;border-top:none;border-radius:0 0 8px 8px;
             max-height:240px;overflow-y:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:.83rem;">
            <thead style="background:#fef3c7;position:sticky;top:0;">
              <tr>
                ${esNuevo ? '<th style="width:36px;padding:5px 8px;text-align:center;"></th>' : ''}
                <th style="padding:5px 8px;text-align:left;width:100px;">Fecha</th>
                <th style="padding:5px 8px;text-align:left;width:115px;">Comprobante</th>
                <th style="padding:5px 8px;text-align:left;">Descripción</th>
                <th style="padding:5px 8px;text-align:right;width:120px;">Importe $</th>
              </tr>
            </thead>
            <tbody id="cr-cc-tbody">
              <tr><td colspan="${esNuevo ? 5 : 4}"
                style="text-align:center;color:#94a3b8;padding:16px;font-size:.82rem;">
                ${esNuevo ? 'Seleccione un proveedor para ver sus facturas pendientes' : 'Cargando...'}
              </td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="vf-footer" style="justify-content:flex-end;">
        <div class="vf-totales">
          <div class="vf-total-row vf-total-final">
            <span>${esNuevo ? 'Importe a pagar:' : 'Total pagado:'}</span>
            ${esNuevo
              ? `<input id="cr-total-input" type="number" step="0.01" min="0" value="0"
                  style="width:155px;text-align:right;font-size:1rem;font-weight:700;
                         border:2px solid #b45309;border-radius:6px;padding:4px 8px;
                         color:#b45309;background:#fff7ed;">`
              : `<span id="cr-total-val">$ 0,00</span>`}
          </div>
        </div>
      </div>

    </div>

    ${esNuevo ? `
    <div id="cr-modal-pago" class="modal-overlay" style="display:none">
      <div class="modal-box" style="width:580px">
        <div class="modal-header">
          <span>Formas de Pago</span>
          <button class="btn-modal-close" id="cr-modal-pago-cerrar">&times;</button>
        </div>
        <div style="padding:16px 16px 8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;
               padding:12px 16px;background:#fff7ed;border-radius:8px;border:1px solid #fed7aa;margin-bottom:16px;">
            <span style="font-weight:600;color:#b45309;">Total a pagar:</span>
            <span id="cr-pago-total-lbl" style="font-size:1.2rem;font-weight:700;color:#b45309;">$ 0,00</span>
          </div>
          <div id="cr-pago-rows" style="display:flex;flex-direction:column;gap:8px;min-height:34px;"></div>
          <button type="button" id="cr-pago-agregar" class="btn secundario btn-sm" style="margin-top:10px;">
            <i class="fa-solid fa-plus"></i> Agregar forma de pago
          </button>
          <div style="margin-top:14px;padding:10px 14px;background:#f8fafc;border-radius:8px;
               border:1px solid #e2e8f0;font-size:.9rem;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span style="color:#64748b;">Total ingresado:</span>
              <span id="cr-pago-ingresado" style="font-weight:600;">$ 0,00</span>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:#64748b;">Diferencia:</span>
              <span id="cr-pago-diferencia" style="font-weight:600;">$ 0,00</span>
            </div>
          </div>
        </div>
        <div style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;
             border-top:1px solid #e2e8f0;margin-top:8px;">
          <button type="button" id="cr-pago-cancelar" class="btn btn-sm">Cancelar</button>
          <button type="button" id="cr-pago-confirmar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Confirmar y Guardar
          </button>
        </div>
      </div>
    </div>
    ` : ''}
  `;

  cr_wireFormulario(id, preState, provRetorno);
}

// ============================================================
// WIRING
// ============================================================
function cr_wireFormulario(id, preState, provRetorno) {
  document.getElementById('cr-btn-listado').onclick = () => cr_mostrarLista();

  if (id) {
    document.getElementById('cr-btn-anular')?.addEventListener('click', cr_anular);
    cr_cargarRecibo(id);
    return;
  }

  document.getElementById('cr-btn-guardar').onclick = cr_guardar;
  document.getElementById('cr-btn-prov').onclick    = cr_irABMProveedores;

  const inpProv = document.getElementById('cr-prov-codigo');
  const cr_validarProv = async relatedTarget => {
    if (relatedTarget?.id === 'cr-btn-prov') return;
    const cod = inpProv.value.trim();
    if (!cod) {
      cr_marcarCampoInvalido('cr-prov-codigo', true);
      setTimeout(() => inpProv.focus(), 0);
      return;
    }
    if (!cr_provCache) {
      try { const r = await fetch('api_proveedores.php?action=listar'); cr_provCache = await r.json(); }
      catch(_) { return; }
    }
    const p = cr_provCache.find(x => String(x.Codigo_Unico || x.Codigo || '').toLowerCase() === cod.toLowerCase());
    if (p) {
      cr_marcarCampoInvalido('cr-prov-codigo', false);
      await cr_tomarProveedor(p);
    } else {
      cr_marcarCampoInvalido('cr-prov-codigo', true);
      document.getElementById('cr-prov-razon').value = '';
      document.getElementById('cr-saldo-lbl').textContent = '$ 0,00';
      cr_ccMovs = []; cr_seleccionados = new Set();
      cr_renderTablaCC(); cr_calcTotal();
      setTimeout(() => { inpProv.focus(); inpProv.select(); }, 0);
    }
  };
  inpProv.addEventListener('blur',    e => cr_validarProv(e.relatedTarget));
  inpProv.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); cr_validarProv(null); } });
  inpProv.addEventListener('input',   () => cr_marcarCampoInvalido('cr-prov-codigo', false));

  const _cerrarModal = () => {
    document.getElementById('cr-modal-pago').style.display = 'none';
    _cr_datosParaGuardar = null;
  };
  document.getElementById('cr-modal-pago-cerrar').onclick = _cerrarModal;
  document.getElementById('cr-pago-cancelar').onclick     = _cerrarModal;
  document.getElementById('cr-pago-agregar').onclick      = () => cr_agregarFilaPago();
  document.getElementById('cr-pago-confirmar').onclick    = cr_pagoConfirmar;

  document.addEventListener('keydown', function crEsc(e) {
    if (e.key === 'Escape') {
      const mp = document.getElementById('cr-modal-pago');
      if (mp && mp.style.display !== 'none') { mp.style.display = 'none'; _cr_datosParaGuardar = null; }
    }
  });

  if (preState) {
    document.getElementById('cr-numero').value      = preState.numero || '';
    document.getElementById('cr-fecha').value       = preState.fecha  || new Date().toISOString().slice(0,10);
    document.getElementById('cr-observacion').value = preState.obs    || '';
    if (provRetorno) {
      cr_tomarProveedor(provRetorno).then(() => {
        if (preState.totalManual && parseFloat(preState.totalManual) > 0) {
          const el = document.getElementById('cr-total-input');
          if (el) el.value = preState.totalManual;
        }
      });
    }
  }
}

async function cr_fetchNumero() {
  try {
    const r = await fetch('api_compras.php?action=siguiente_numero&tipo=B&tipo_doc=recibo');
    const d = await r.json();
    const el = document.getElementById('cr-numero');
    if (el) el.value = String(d.siguiente || 1).padStart(5,'0');
  } catch(_) {}
}

// ============================================================
// PROVEEDOR
// ============================================================
async function cr_tomarProveedor(p) {
  const cod = String(p.Codigo_Unico || p.Codigo || '');
  document.getElementById('cr-prov-codigo').value = cod;
  document.getElementById('cr-prov-razon').value  = p.Razon_Social || p.Nombre || '';

  cr_provMoneda = p.Moneda || 'ARS';

  if (!cr_monedasCache) {
    try {
      const rm = await fetch('api_monedas.php?action=listar');
      cr_monedasCache = await rm.json();
    } catch(_) { cr_monedasCache = []; }
  }
  const monInfo = cr_monedasCache.find(m => m.Moneda === cr_provMoneda);
  cr_provCotizacion = monInfo ? parseFloat(monInfo.Cotizacion) || 1 : 1;

  await cr_cargarCC(cod);
}

async function cr_cargarCC(provCod) {
  if (!provCod) return;
  try {
    const r    = await fetch(`api_cc.php?tipo=proveedores&action=listar&cod=${encodeURIComponent(provCod)}`);
    const movs = await r.json();

    const ult   = movs[movs.length - 1];
    const saldo = ult ? parseFloat(ult.saldo) : 0;
    const lbl   = document.getElementById('cr-saldo-lbl');
    if (lbl) {
      lbl.textContent = '$ ' + saldo.toLocaleString('es-AR', {minimumFractionDigits:2});
      lbl.style.color = saldo < 0 ? '#15803d' : saldo > 0 ? '#b45309' : '#374151';
    }

    // Facturas de compra en CC: tipo 'Factura' (cargadas por compra_facturas) o 'Factura Compra' (manual)
    cr_ccMovs = movs.filter(m =>
      (m.tipo === 'Factura' || m.tipo === 'Factura Compra') &&
      (parseFloat(m.haber_ars||0) > 0 || parseFloat(m.haber||0) > 0)
    );
    cr_seleccionados = new Set();
    cr_renderTablaCC();
    cr_calcTotal();
  } catch(e) { console.warn('Error CC prov:', e); }
}

// ============================================================
// TABLA CC
// ============================================================
function cr_renderTablaCC() {
  const tbody = document.getElementById('cr-cc-tbody');
  if (!tbody) return;
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';

  if (!cr_ccMovs.length) {
    tbody.innerHTML = `<tr><td colspan="5"
      style="text-align:center;color:#94a3b8;padding:16px;font-size:.82rem;">
      Sin facturas pendientes en cuenta corriente</td></tr>`;
    return;
  }

  cr_ccMovs.forEach(m => {
    const sel = cr_seleccionados.has(m.id);
    const tr  = document.createElement('tr');
    tr.style.background = sel ? '#fef3c7' : '';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td style="padding:6px 8px;text-align:center;">
        <input type="checkbox" ${sel ? 'checked' : ''}
          style="width:16px;height:16px;cursor:pointer;">
      </td>
      <td style="padding:6px 8px;">${m.fecha||''}</td>
      <td style="padding:6px 8px;font-weight:600;">${m.comprobante||''}</td>
      <td style="padding:6px 8px;">${m.descripcion||''}</td>
      <td style="padding:6px 8px;text-align:right;font-weight:600;color:#b45309;">$ ${fmt(m.haber_ars || m.haber)}</td>
    `;
    const chk = tr.querySelector('input[type=checkbox]');
    const toggle = () => {
      if (cr_seleccionados.has(m.id)) {
        cr_seleccionados.delete(m.id);
        tr.style.background = '';
        chk.checked = false;
      } else {
        cr_seleccionados.add(m.id);
        tr.style.background = '#fef3c7';
        chk.checked = true;
      }
      cr_calcTotal();
    };
    chk.addEventListener('change', toggle);
    tr.onclick = e => { if (e.target !== chk) toggle(); };
    tbody.appendChild(tr);
  });
}

function cr_calcTotal() {
  let sugerido = 0;
  cr_ccMovs.forEach(m => {
    if (cr_seleccionados.has(m.id)) sugerido += parseFloat(m.haber_ars || m.haber || 0);
  });
  sugerido = parseFloat(sugerido.toFixed(2));

  const elInput = document.getElementById('cr-total-input');
  if (elInput) elInput.value = sugerido.toFixed(2);

  const res = document.getElementById('cr-sel-resumen');
  if (res) res.textContent = cr_seleccionados.size > 0 ? `${cr_seleccionados.size} seleccionada(s)` : '';
}

// ============================================================
// GUARDAR
// ============================================================
async function cr_guardar() {
  const provCod   = document.getElementById('cr-prov-codigo')?.value.trim();
  const provRazon = document.getElementById('cr-prov-razon')?.value.trim();
  const fecha     = document.getElementById('cr-fecha')?.value;

  const numero = document.getElementById('cr-numero')?.value.trim();
  if (!numero)  { alert('Ingresá el N° de recibo.'); document.getElementById('cr-numero')?.focus(); return; }
  if (!provCod) { alert('Seleccione un proveedor.'); return; }
  if (!fecha)   { alert('Ingrese la fecha.'); return; }

  const total = parseFloat(document.getElementById('cr-total-input')?.value || 0);
  if (total <= 0) { alert('Ingresá el importe a pagar.'); return; }

  const items = [];
  cr_ccMovs.forEach(m => {
    if (!cr_seleccionados.has(m.id)) return;
    const monto = parseFloat(m.haber_ars || m.haber || 0);
    items.push({
      codigo:          '',
      descripcion:     (m.comprobante ? m.comprobante + ' — ' : '') + (m.descripcion || provRazon),
      cantidad:        1,
      precio_unitario: monto,
      descuento_pct:   0,
      subtotal:        monto,
      impuesto_pct:    0,
    });
  });

  const datos = {
    tipo_doc:             'recibo',
    tipo:                 'B',
    numero:               numero,
    fecha,
    proveedor_codigo:     provCod,
    proveedor_razon:      provRazon,
    proveedor_cuit:       '',
    proveedor_iva:        '',
    condicion_pago:       '',
    neto:                 total,
    iva_pct:              0,
    iva_monto:            0,
    total,
    observacion:          document.getElementById('cr-observacion')?.value.trim() || '',
    estado:               'activa',
    proveedor_moneda:     cr_provMoneda,
    proveedor_cotizacion: cr_provCotizacion,
    items,
  };

  await cr_abrirModalPago(total, datos);
}

async function cr_abrirModalPago(total, datos) {
  _cr_datosParaGuardar = datos;
  await cr_cargarCuentasBan();

  const fmt   = v => '$ ' + parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  const modal = document.getElementById('cr-modal-pago');
  modal.dataset.total = total;
  document.getElementById('cr-pago-total-lbl').textContent = fmt(total);
  document.getElementById('cr-pago-rows').innerHTML = '';
  cr_agregarFilaPago(total);
  cr_recalcPago();
  modal.style.display = 'flex';
}

async function cr_cargarCuentasBan() {
  if (cr_cuentasBanCache) return;
  try {
    const r = await fetch('api_cuentas_bancarias.php?action=listar');
    cr_cuentasBanCache = await r.json();
  } catch(_) { cr_cuentasBanCache = []; }
}

// ============================================================
// MODAL PAGO
// ============================================================
function cr_agregarFilaPago(montoSugerido) {
  const modal = document.getElementById('cr-modal-pago');
  const total = parseFloat(modal?.dataset.total || 0);

  if (montoSugerido === undefined) {
    let ingresado = 0;
    document.querySelectorAll('.cr-pago-monto').forEach(inp => ingresado += parseFloat(inp.value || 0));
    montoSugerido = Math.max(0, parseFloat((total - ingresado).toFixed(2)));
  }

  const cuentaOpts = (cr_cuentasBanCache || []).map(c =>
    `<option value="${c.Codigo}">${c.Banco}${c.Tipo ? ' - ' + c.Tipo : ''}${c.Numero_Cuenta ? ' · ' + c.Numero_Cuenta : ''}</option>`
  ).join('');

  const div = document.createElement('div');
  div.className = 'cr-pago-row';
  div.style.cssText = 'display:grid;grid-template-columns:155px 1fr 130px 32px;gap:8px;align-items:center;margin-bottom:6px;';
  div.innerHTML = `
    <select class="cr-pago-tipo"
      style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
      <option value="efectivo">Efectivo</option>
      <option value="tarjeta">Tarjeta</option>
      <option value="cuenta_bancaria">Cuenta Bancaria</option>
    </select>
    <select class="cr-pago-cuenta"
      style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;visibility:hidden;pointer-events:none;">
      <option value="">-- Seleccionar cuenta --</option>
      ${cuentaOpts}
    </select>
    <input type="number" class="cr-pago-monto" step="0.01" min="0"
      value="${parseFloat(montoSugerido).toFixed(2)}"
      style="height:34px;text-align:right;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;width:100%;">
    <button type="button" class="btn-mini cr-pago-quitar"
      style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
      <i class="fa-solid fa-xmark"></i>
    </button>
  `;
  div.querySelector('.cr-pago-monto').addEventListener('input', cr_recalcPago);
  div.querySelector('.cr-pago-tipo').addEventListener('change', () => cr_onTipoCambio(div));
  div.querySelector('.cr-pago-quitar').addEventListener('click', () => { div.remove(); cr_recalcPago(); });
  document.getElementById('cr-pago-rows').appendChild(div);
}

function cr_onTipoCambio(row) {
  const tipo = row.querySelector('.cr-pago-tipo').value;
  const sel  = row.querySelector('.cr-pago-cuenta');
  if (!sel) return;
  const needsCuenta = tipo === 'tarjeta' || tipo === 'cuenta_bancaria';
  sel.style.visibility    = needsCuenta ? 'visible' : 'hidden';
  sel.style.pointerEvents = needsCuenta ? 'auto'    : 'none';
  if (!needsCuenta) sel.value = '';
  else if (sel.options.length <= 1) {
    (cr_cuentasBanCache || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value       = c.Codigo;
      opt.textContent = `${c.Banco}${c.Tipo ? ' - ' + c.Tipo : ''}${c.Numero_Cuenta ? ' · ' + c.Numero_Cuenta : ''}`;
      sel.appendChild(opt);
    });
  }
}

function cr_recalcPago() {
  const total     = parseFloat(document.getElementById('cr-modal-pago')?.dataset.total || 0);
  let   ingresado = 0;
  document.querySelectorAll('.cr-pago-monto').forEach(inp => ingresado += parseFloat(inp.value || 0));
  ingresado = parseFloat(ingresado.toFixed(2));

  const diferencia = parseFloat((ingresado - total).toFixed(2));
  const fmt = v => '$ ' + Math.abs(v).toLocaleString('es-AR', {minimumFractionDigits:2});

  const elIng = document.getElementById('cr-pago-ingresado');
  const elDif = document.getElementById('cr-pago-diferencia');
  if (elIng) elIng.textContent = '$ ' + ingresado.toLocaleString('es-AR', {minimumFractionDigits:2});
  if (elDif) {
    elDif.textContent = (diferencia < 0 ? '- ' : '') + fmt(diferencia);
    elDif.style.color = diferencia < 0 ? '#dc2626' : diferencia > 0 ? '#16a34a' : '#374151';
  }
}

async function cr_pagoConfirmar() {
  const datos = _cr_datosParaGuardar;
  if (!datos) return;

  const pagos = [];
  const tipoLabel = { efectivo:'Efectivo', tarjeta:'Tarjeta', cuenta_bancaria:'Cuenta Bancaria' };
  document.querySelectorAll('.cr-pago-row').forEach(row => {
    const categoria  = row.querySelector('.cr-pago-tipo')?.value  || 'efectivo';
    const monto      = parseFloat(row.querySelector('.cr-pago-monto').value || 0);
    const cuenta_cod = row.querySelector('.cr-pago-cuenta')?.value || '';
    pagos.push({ forma_pago: tipoLabel[categoria] || categoria, monto, categoria, cuenta_cod });
  });

  if (!pagos.length) { alert('Ingresá al menos una forma de pago.'); return; }

  const total     = parseFloat(datos.total || 0);
  const ingresado = pagos.reduce((s, p) => s + p.monto, 0);
  if (ingresado < total) {
    if (!confirm(`Total ingresado ($${ingresado.toLocaleString('es-AR',{minimumFractionDigits:2})}) es menor al total. ¿Guardar igual?`)) return;
  }

  datos.pagos = pagos.map(p => ({ forma_pago: p.forma_pago, monto: p.monto }));

  try {
    const r = await fetch('api_compras.php?action=guardar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');

    document.getElementById('cr-modal-pago').style.display = 'none';
    _cr_datosParaGuardar = null;

    const rec = d.compra || d.factura;
    cr_routePayments(pagos, datos, rec);

    cr_editId        = null;
    cr_ccMovs        = [];
    cr_seleccionados = new Set();
    cr_abrirFormulario(null);
    cr_mostrarConfirmacion(rec);
  } catch(e) { alert('Error: ' + e.message); }
}

function cr_mostrarConfirmacion(rec) {
  const fmt2   = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  const numStr = `Recibo de pago ${String(rec.numero).padStart(5,'0')}`;
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:9100;display:flex;align-items:center;justify-content:center;';
  overlay.innerHTML = `
    <div style="background:#fff;border-radius:12px;max-width:400px;width:90%;padding:24px;
         box-shadow:0 8px 32px rgba(0,0,0,.25);">
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:1.5rem;">✅</span>
        <div>
          <div style="font-weight:700;font-size:1rem;color:#b45309;">${numStr} guardado</div>
          <div style="font-size:.82rem;color:#64748b;">Total: $ ${fmt2(rec.total)}</div>
        </div>
      </div>
      <div style="text-align:right;margin-top:16px;">
        <button id="cr-conf-ok" style="padding:7px 24px;background:#b45309;color:#fff;border:none;
          border-radius:7px;font-size:.88rem;cursor:pointer;font-weight:600;">Aceptar</button>
      </div>
    </div>`;
  const cerrar = () => document.body.removeChild(overlay);
  overlay.querySelector('#cr-conf-ok').addEventListener('click', cerrar);
  overlay.addEventListener('click', e => { if (e.target === overlay) cerrar(); });
  document.body.appendChild(overlay);
}

// ============================================================
// ROUTE PAYMENTS
// ============================================================
async function cr_routePayments(pagos, datos, rec) {
  const fecha      = datos.fecha;
  const ref        = `Rec.Pago ${String(rec.numero).padStart(5,'0')}`;
  const provCod    = datos.proveedor_codigo;
  const provRazon  = datos.proveedor_razon || '';
  const moneda     = datos.proveedor_moneda     || 'ARS';
  const cotizacion = datos.proveedor_cotizacion || 1;
  const h          = {'Content-Type':'application/json'};

  // CC proveedores: un solo debe por el total pagado (reduce lo que les debemos)
  const totalPagado = parseFloat(pagos.reduce((s, p) => s + (p.monto || 0), 0).toFixed(2));
  if (provCod && totalPagado > 0) {
    try {
      await fetch('api_cc.php?tipo=proveedores&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
        cod: provCod, fecha, tipo: 'Recibo Pago', comprobante: ref,
        descripcion: provRazon, moneda, cotizacion,
        debe: totalPagado, haber: 0,
      })});
    } catch(e) { console.warn('Error cc proveedores recibo:', e); }
  }

  const colCaja = { efectivo:'efectivo', tarjeta:'tarjetas', cuenta_bancaria:'transferencia' };

  for (const p of pagos) {
    const { forma_pago, monto, categoria, cuenta_cod } = p;
    if (!monto || monto <= 0) continue;

    // Caja: negativo (salida de dinero para pagar al proveedor)
    try {
      const col = colCaja[categoria] || 'efectivo';
      await fetch('api_caja.php?action=guardar', {method:'POST', headers:h, body: JSON.stringify({
        fecha,
        cliente_razon:    provRazon,
        descripcion:      ref,
        efectivo:         col === 'efectivo'      ? -monto : 0,
        transferencia:    col === 'transferencia' ? -monto : 0,
        tarjetas:         col === 'tarjetas'      ? -monto : 0,
        cuenta_corriente: 0,
        gastos: 0, retiros: 0,
        importe_usd: 0, costo_ars: 0, cotizacion: 1,
      })});
    } catch(e) { console.warn('Error caja recibo pago:', e); }

    // CC bancaria: haber (sale de nuestra cuenta)
    if ((categoria === 'tarjeta' || categoria === 'cuenta_bancaria') && cuenta_cod) {
      try {
        await fetch('api_cc.php?tipo=bancario&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: cuenta_cod, fecha, tipo: 'Débito', comprobante: ref,
          descripcion: forma_pago, debe: 0, haber: monto,
        })});
      } catch(e) { console.warn('Error cc bancario recibo pago:', e); }
    }
  }
}

// ============================================================
// CARGAR RECIBO EXISTENTE
// ============================================================
async function cr_cargarRecibo(id) {
  try {
    const r = await fetch(`api_compras.php?action=obtener&id=${id}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = await r.json();

    document.getElementById('cr-numero').value      = String(f.numero).padStart(5,'0');
    document.getElementById('cr-fecha').value       = f.fecha       || '';
    document.getElementById('cr-observacion').value = f.observacion || '';
    document.getElementById('cr-prov-codigo').value = f.proveedor_codigo || '';
    document.getElementById('cr-prov-razon').value  = f.proveedor_razon  || '';

    if (f.proveedor_codigo) {
      try {
        const cr2  = await fetch(`api_cc.php?tipo=proveedores&action=listar&cod=${encodeURIComponent(f.proveedor_codigo)}`);
        const movs = await cr2.json();
        const ult  = movs[movs.length - 1];
        const saldo = ult ? parseFloat(ult.saldo) : 0;
        const lbl   = document.getElementById('cr-saldo-lbl');
        if (lbl) {
          lbl.textContent = '$ ' + saldo.toLocaleString('es-AR', {minimumFractionDigits:2});
          lbl.style.color = saldo < 0 ? '#15803d' : saldo > 0 ? '#b45309' : '#374151';
        }
      } catch(_) {}
    }

    const tbody = document.getElementById('cr-cc-tbody');
    const fmt   = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
    tbody.innerHTML = '';
    const items = f.items || [];
    if (items.length) {
      items.forEach(it => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td style="padding:6px 8px;">${f.fecha||''}</td>
          <td style="padding:6px 8px;font-weight:600;">${it.codigo||''}</td>
          <td style="padding:6px 8px;">${it.descripcion||''}</td>
          <td style="padding:6px 8px;text-align:right;font-weight:600;color:#b45309;">$ ${fmt(it.subtotal)}</td>
        `;
        tbody.appendChild(tr);
      });
    } else {
      tbody.innerHTML = `<tr><td colspan="4"
        style="text-align:center;color:#94a3b8;padding:16px;">Sin detalle</td></tr>`;
    }

    const elTotal = document.getElementById('cr-total-val');
    if (elTotal) elTotal.textContent = '$ ' + parseFloat(f.total||0).toLocaleString('es-AR', {minimumFractionDigits:2});

    if (f.estado === 'anulada') {
      const btn = document.getElementById('cr-btn-anular');
      if (btn) btn.disabled = true;
    }
  } catch(e) { alert('Error al cargar recibo: ' + e.message); }
}

// ============================================================
// ANULAR
// ============================================================
async function cr_anular() {
  if (!cr_editId) return;
  if (!confirm('¿Anular este recibo?')) return;
  try {
    const r = await fetch('api_compras.php?action=anular', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ id: cr_editId }),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al anular');
    alert('Recibo anulado.');
    cr_mostrarLista();
  } catch(e) { alert('Error: ' + e.message); }
}

function cr_marcarCampoInvalido(id, invalido) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.borderColor = invalido ? '#ef4444' : '';
  el.style.background  = invalido ? '#fef2f2' : '';
}
