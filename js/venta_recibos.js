// venta_recibos.js
let vr_facturas          = [];
let vr_editId            = null;
let vr_clientesCache     = null;
let vr_cuentasBanCache   = null;
let _vr_datosParaGuardar = null;
let vr_ccMovs            = [];
let vr_seleccionados     = new Set();

// ============================================================
// PUNTO DE ENTRADA
// ============================================================
function renderVentaRecibos(contenedor) {
  if (window.ingresoClienteSeleccionado && window._vrEstadoGuardado !== undefined) {
    const cli   = window.ingresoClienteSeleccionado;
    const state = window._vrEstadoGuardado;
    window.ingresoClienteSeleccionado = null;
    window._vrEstadoGuardado = undefined;
    vr_editId = state.editId;
    vr_abrirFormulario(state.editId, state, cli);
    return;
  }
  vr_abrirFormulario(null);
}

function vr_irABMClientes() {
  window._vrEstadoGuardado = {
    editId:      vr_editId,
    numero:      document.getElementById('vr-numero')?.value      || '',
    fecha:       document.getElementById('vr-fecha')?.value       || '',
    obs:         document.getElementById('vr-observacion')?.value || '',
    totalManual: document.getElementById('vr-total-input')?.value || '0',
  };
  window.modoSeleccionCliente        = true;
  window.modoSeleccionClienteRetorno = 'venta_recibos';
  window.cargarSeccion('abm_clientes');
}

// ============================================================
// LISTA
// ============================================================
function vr_mostrarLista(contenedor) {
  contenedor = contenedor || document.getElementById('contenido');
  vr_editId        = null;
  vr_ccMovs        = [];
  vr_seleccionados = new Set();
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <button id="vr-btn-nuevo" class="btn primario btn-sm">
          <i class="fa-solid fa-plus"></i> Nuevo Recibo
        </button>
        <input type="text" id="vr-buscar" class="abm-buscar" placeholder="Buscar por N°, cliente..." style="width:240px;margin:0;">
      </div>
      <div class="abm-tabla-scroll">
        <table id="vr-tabla" style="min-width:600px;">
          <thead>
            <tr>
              <th style="width:70px;text-align:right;">N°</th>
              <th style="width:105px;">Fecha</th>
              <th>Cliente</th>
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
  document.getElementById('vr-btn-nuevo').onclick = () => vr_abrirFormulario(null);
  document.getElementById('vr-buscar').addEventListener('input', vr_renderTablaLista);
  vr_cargarLista();
}

async function vr_cargarLista() {
  try {
    const r = await fetch('api_facturas.php?action=listar&tipo_doc=recibo');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    vr_facturas = await r.json();
    vr_renderTablaLista();
  } catch(e) { alert('Error al cargar recibos: ' + e.message); }
}

function vr_renderTablaLista() {
  const tbody = document.querySelector('#vr-tabla tbody');
  if (!tbody) return;
  const q   = (document.getElementById('vr-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';
  vr_facturas.forEach(f => {
    const str    = `${f.numero} ${f.cliente_razon||''}`.toLowerCase();
    if (q && !str.includes(q)) return;
    const activa = f.estado !== 'anulada';
    const tr = document.createElement('tr');
    if (!activa) tr.style.opacity = '0.55';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td style="text-align:right;font-weight:600;">${String(f.numero).padStart(5,'0')}</td>
      <td>${f.fecha||''}</td>
      <td>${f.cliente_razon||''}</td>
      <td style="text-align:right;font-weight:600;">${fmt(f.total)}</td>
      <td style="text-align:center;">
        <span style="font-size:.7rem;padding:2px 7px;border-radius:10px;
          background:${activa?'#dcfce7':'#fee2e2'};color:${activa?'#15803d':'#dc2626'}">
          ${activa?'Activo':'Anulado'}
        </span>
      </td>
      <td>
        <button class="btn-mini vr-abrir" data-id="${f.id}" title="Abrir">
          <i class="fa-solid fa-folder-open"></i>
        </button>
      </td>
    `;
    tr.querySelector('.vr-abrir').onclick = e => { e.stopPropagation(); vr_abrirFormulario(f.id); };
    tr.ondblclick = () => vr_abrirFormulario(f.id);
    tbody.appendChild(tr);
  });
  if (!tbody.children.length) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:24px;">Sin recibos</td></tr>`;
  }
}

// ============================================================
// FORMULARIO
// ============================================================
async function vr_abrirFormulario(id, preState = null, cliRetorno = null) {
  const contenedor = document.getElementById('contenido');
  vr_editId = id;
  if (!preState) {
    vr_ccMovs        = [];
    vr_seleccionados = new Set();
  }
  const hoy    = new Date().toISOString().slice(0,10);
  const esNuevo = !id;

  contenedor.innerHTML = `
    <div class="card vf-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;align-items:center;">
          ${esNuevo
            ? `<button id="vr-btn-guardar" class="btn primario btn-sm">
                 <i class="fa-solid fa-hand-holding-dollar"></i> Cobrar
               </button>`
            : `<button id="vr-btn-anular" class="btn peligro btn-sm">
                 <i class="fa-solid fa-ban"></i> Anular
               </button>`}
          <button id="vr-btn-listado" class="btn btn-sm">
            <i class="fa-solid fa-list"></i> Listado
          </button>
        </div>
      </div>

      <div class="vf-fila vf-cabecera">
        <div class="vf-field" style="width:160px">
          <label>N° Recibo</label>
          <input id="vr-numero" type="text" readonly placeholder="Auto"
            style="background:#f1f5f9;font-weight:700;color:#15803d;letter-spacing:.05em">
        </div>
        <div class="vf-field" style="width:155px">
          <label>Fecha</label>
          <input id="vr-fecha" type="date" value="${hoy}"
            ${!esNuevo ? 'readonly style="background:#f8fafc"' : ''}>
        </div>
        <div class="vf-field" style="flex:1">
          <label>Observación</label>
          <input id="vr-observacion" type="text" maxlength="200"
            ${!esNuevo ? 'readonly style="background:#f8fafc"' : ''}>
        </div>
      </div>

      <div class="vf-fila vf-cliente-row">
        <div class="vf-field">
          <label>Cliente</label>
          <div class="vf-input-btn-group">
            <input id="vr-cli-codigo" type="text" maxlength="25" placeholder="Código"
              style="width:90px${!esNuevo ? ';background:#f8fafc' : ''}"
              ${!esNuevo ? 'readonly' : ''}>
            ${esNuevo ? `<button type="button" id="vr-btn-cli" class="btn secundario btn-sm" title="Buscar en ABM Clientes">
              <i class="fa-solid fa-magnifying-glass"></i>
            </button>` : ''}
          </div>
        </div>
        <div class="vf-field" style="flex:2;min-width:160px">
          <label>Razón Social</label>
          <input id="vr-cli-razon" type="text" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div style="padding:4px 16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;
             display:flex;flex-direction:column;align-items:center;min-width:150px;justify-content:center;">
          <span style="font-size:.75rem;color:#64748b;">Saldo CC</span>
          <span id="vr-saldo-lbl" style="font-size:1.1rem;font-weight:700;color:#1e40af;">$ 0,00</span>
        </div>
      </div>

      <div id="vr-panel-cc" style="margin:8px 0;">
        <div style="padding:7px 12px;background:#eff6ff;border:1px solid #bfdbfe;
             border-radius:8px 8px 0 0;display:flex;justify-content:space-between;align-items:center;">
          <span style="font-weight:700;color:#1e40af;font-size:.85rem;">
            <i class="fa-solid fa-file-invoice-dollar" style="margin-right:5px;"></i>
            Facturas en Cuenta Corriente
          </span>
          <span id="vr-sel-resumen" style="font-size:.8rem;color:#64748b;font-weight:400;"></span>
        </div>
        <div style="border:1px solid #bfdbfe;border-top:none;border-radius:0 0 8px 8px;
             max-height:240px;overflow-y:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:.83rem;">
            <thead style="background:#dbeafe;position:sticky;top:0;">
              <tr>
                ${esNuevo ? '<th style="width:36px;padding:5px 8px;text-align:center;"></th>' : ''}
                <th style="padding:5px 8px;text-align:left;width:100px;">Fecha</th>
                <th style="padding:5px 8px;text-align:left;width:115px;">Comprobante</th>
                <th style="padding:5px 8px;text-align:left;">Descripción</th>
                <th style="padding:5px 8px;text-align:right;width:120px;">Importe $</th>
              </tr>
            </thead>
            <tbody id="vr-cc-tbody">
              <tr><td colspan="${esNuevo ? 5 : 4}"
                style="text-align:center;color:#94a3b8;padding:16px;font-size:.82rem;">
                ${esNuevo ? 'Seleccione un cliente para ver sus facturas pendientes' : 'Cargando...'}
              </td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="vf-footer" style="justify-content:flex-end;">
        <div class="vf-totales">
          <div class="vf-total-row vf-total-final">
            <span>${esNuevo ? 'Importe a cobrar:' : 'Total cobrado:'}</span>
            ${esNuevo
              ? `<input id="vr-total-input" type="number" step="0.01" min="0" value="0"
                  style="width:155px;text-align:right;font-size:1rem;font-weight:700;
                         border:2px solid #15803d;border-radius:6px;padding:4px 8px;
                         color:#15803d;background:#f0fdf4;">`
              : `<span id="vr-total-val">$ 0,00</span>`}
          </div>
        </div>
      </div>

    </div>

    ${esNuevo ? `
    <div id="vr-modal-pago" class="modal-overlay" style="display:none">
      <div class="modal-box" style="width:580px">
        <div class="modal-header">
          <span>Formas de Cobro</span>
          <button class="btn-modal-close" id="vr-modal-pago-cerrar">&times;</button>
        </div>
        <div style="padding:16px 16px 8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;
               padding:12px 16px;background:#f0fdf4;border-radius:8px;border:1px solid #bbf7d0;margin-bottom:16px;">
            <span style="font-weight:600;color:#15803d;">Total a cobrar:</span>
            <span id="vr-pago-total-lbl" style="font-size:1.2rem;font-weight:700;color:#15803d;">$ 0,00</span>
          </div>
          <div id="vr-pago-rows" style="display:flex;flex-direction:column;gap:8px;min-height:34px;"></div>
          <button type="button" id="vr-pago-agregar" class="btn secundario btn-sm" style="margin-top:10px;">
            <i class="fa-solid fa-plus"></i> Agregar forma de cobro
          </button>
          <div style="margin-top:14px;padding:10px 14px;background:#f8fafc;border-radius:8px;
               border:1px solid #e2e8f0;font-size:.9rem;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span style="color:#64748b;">Total ingresado:</span>
              <span id="vr-pago-ingresado" style="font-weight:600;">$ 0,00</span>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:#64748b;">Diferencia:</span>
              <span id="vr-pago-diferencia" style="font-weight:600;">$ 0,00</span>
            </div>
          </div>
        </div>
        <div style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;
             border-top:1px solid #e2e8f0;margin-top:8px;">
          <button type="button" id="vr-pago-cancelar" class="btn btn-sm">Cancelar</button>
          <button type="button" id="vr-pago-confirmar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Confirmar y Guardar
          </button>
        </div>
      </div>
    </div>
    ` : ''}
  `;

  vr_wireFormulario(id, preState, cliRetorno);
}

// ============================================================
// WIRING
// ============================================================
function vr_wireFormulario(id, preState, cliRetorno) {
  document.getElementById('vr-btn-listado').onclick = () => vr_mostrarLista();

  if (id) {
    document.getElementById('vr-btn-anular')?.addEventListener('click', vr_anular);
    vr_cargarRecibo(id);
    return;
  }

  document.getElementById('vr-btn-guardar').onclick = vr_guardar;
  document.getElementById('vr-btn-cli').onclick = vr_irABMClientes;

  const inpCli = document.getElementById('vr-cli-codigo');
  const vr_validarCli = async relatedTarget => {
    if (relatedTarget?.id === 'vr-btn-cli') return;
    const cod = inpCli.value.trim();
    if (!cod) {
      vr_marcarCampoInvalido('vr-cli-codigo', true);
      setTimeout(() => inpCli.focus(), 0);
      return;
    }
    if (!vr_clientesCache) {
      try { const r = await fetch('api_clientes.php?action=listar'); vr_clientesCache = await r.json(); }
      catch(_) { return; }
    }
    const c = vr_clientesCache.find(x => String(x.Codigo).toLowerCase() === cod.toLowerCase());
    if (c) {
      vr_marcarCampoInvalido('vr-cli-codigo', false);
      await vr_tomarCliente(c);
    } else {
      vr_marcarCampoInvalido('vr-cli-codigo', true);
      document.getElementById('vr-cli-razon').value = '';
      document.getElementById('vr-saldo-lbl').textContent = '$ 0,00';
      vr_ccMovs = []; vr_seleccionados = new Set();
      vr_renderTablaCC(); vr_calcTotal();
      setTimeout(() => { inpCli.focus(); inpCli.select(); }, 0);
    }
  };
  inpCli.addEventListener('blur',    e => vr_validarCli(e.relatedTarget));
  inpCli.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); vr_validarCli(null); } });
  inpCli.addEventListener('input',   () => vr_marcarCampoInvalido('vr-cli-codigo', false));

  const _cerrarModal = () => {
    document.getElementById('vr-modal-pago').style.display = 'none';
    _vr_datosParaGuardar = null;
  };
  document.getElementById('vr-modal-pago-cerrar').onclick = _cerrarModal;
  document.getElementById('vr-pago-cancelar').onclick     = _cerrarModal;
  document.getElementById('vr-pago-agregar').onclick      = () => vr_agregarFilaPago();
  document.getElementById('vr-pago-confirmar').onclick    = vr_pagoConfirmar;

  document.addEventListener('keydown', function vrEsc(e) {
    if (e.key === 'Escape') {
      const mp = document.getElementById('vr-modal-pago');
      if (mp && mp.style.display !== 'none') { mp.style.display = 'none'; _vr_datosParaGuardar = null; }
    }
  });

  if (preState) {
    if (preState.numero) document.getElementById('vr-numero').value = preState.numero;
    else vr_fetchNumero();
    document.getElementById('vr-fecha').value       = preState.fecha || new Date().toISOString().slice(0,10);
    document.getElementById('vr-observacion').value = preState.obs   || '';
    if (cliRetorno) {
      vr_tomarCliente(cliRetorno).then(() => {
        // Restaurar importe manual DESPUÉS de que vr_calcTotal() lo sobreescriba con la sugerencia
        if (preState.totalManual && parseFloat(preState.totalManual) > 0) {
          const el = document.getElementById('vr-total-input');
          if (el) el.value = preState.totalManual;
        }
      });
    }
  } else {
    vr_fetchNumero();
  }
}

async function vr_fetchNumero() {
  try {
    const r = await fetch('api_facturas.php?action=siguiente_numero&tipo=B&tipo_doc=recibo');
    const d = await r.json();
    const el = document.getElementById('vr-numero');
    if (el) el.value = String(d.siguiente || 1).padStart(5,'0');
  } catch(_) {}
}

// ============================================================
// CLIENTE
// ============================================================
async function vr_tomarCliente(c) {
  document.getElementById('vr-cli-codigo').value = c.Codigo       || '';
  document.getElementById('vr-cli-razon').value  = c.Razon_Social || '';
  await vr_cargarCC(String(c.Codigo || ''));
}

async function vr_cargarCC(cliCod) {
  if (!cliCod) return;
  try {
    const r    = await fetch(`api_cc.php?tipo=clientes&action=listar&cod=${encodeURIComponent(cliCod)}`);
    const movs = await r.json();

    const ult   = movs[movs.length - 1];
    const saldo = ult ? parseFloat(ult.saldo) : 0;
    const lbl   = document.getElementById('vr-saldo-lbl');
    if (lbl) {
      lbl.textContent = '$ ' + saldo.toLocaleString('es-AR', {minimumFractionDigits:2});
      lbl.style.color = saldo < 0 ? '#dc2626' : saldo > 0 ? '#1e40af' : '#374151';
    }

    vr_ccMovs        = movs.filter(m => m.tipo === 'Factura' && parseFloat(m.debe_ars||0) > 0);
    vr_seleccionados = new Set();
    vr_renderTablaCC();
    vr_calcTotal();
  } catch(e) { console.warn('Error CC:', e); }
}

// ============================================================
// TABLA CC
// ============================================================
function vr_renderTablaCC() {
  const tbody = document.getElementById('vr-cc-tbody');
  if (!tbody) return;
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';

  if (!vr_ccMovs.length) {
    tbody.innerHTML = `<tr><td colspan="5"
      style="text-align:center;color:#94a3b8;padding:16px;font-size:.82rem;">
      Sin facturas pendientes en cuenta corriente</td></tr>`;
    return;
  }

  vr_ccMovs.forEach(m => {
    const sel = vr_seleccionados.has(m.id);
    const tr  = document.createElement('tr');
    tr.style.background = sel ? '#dcfce7' : '';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td style="padding:6px 8px;text-align:center;">
        <input type="checkbox" ${sel ? 'checked' : ''}
          style="width:16px;height:16px;cursor:pointer;">
      </td>
      <td style="padding:6px 8px;">${m.fecha||''}</td>
      <td style="padding:6px 8px;font-weight:600;">${m.comprobante||''}</td>
      <td style="padding:6px 8px;">${m.descripcion||''}</td>
      <td style="padding:6px 8px;text-align:right;font-weight:600;color:#1e40af;">$ ${fmt(m.debe_ars)}</td>
    `;
    const chk = tr.querySelector('input[type=checkbox]');
    const toggle = () => {
      if (vr_seleccionados.has(m.id)) {
        vr_seleccionados.delete(m.id);
        tr.style.background = '';
        chk.checked = false;
      } else {
        vr_seleccionados.add(m.id);
        tr.style.background = '#dcfce7';
        chk.checked = true;
      }
      vr_calcTotal();
    };
    chk.addEventListener('change', toggle);
    tr.onclick = e => { if (e.target !== chk) toggle(); };
    tbody.appendChild(tr);
  });
}

function vr_calcTotal() {
  let sugerido = 0;
  vr_ccMovs.forEach(m => {
    if (vr_seleccionados.has(m.id)) sugerido += parseFloat(m.debe_ars||0);
  });
  sugerido = parseFloat(sugerido.toFixed(2));

  // Actualiza el input editable con la sugerencia (solo si el usuario no lo modificó manualmente)
  const elInput = document.getElementById('vr-total-input');
  if (elInput) elInput.value = sugerido.toFixed(2);

  const res = document.getElementById('vr-sel-resumen');
  if (res) res.textContent = vr_seleccionados.size > 0 ? `${vr_seleccionados.size} seleccionada(s)` : '';
}

// ============================================================
// GUARDAR
// ============================================================
async function vr_guardar() {
  const cliCod   = document.getElementById('vr-cli-codigo')?.value.trim();
  const cliRazon = document.getElementById('vr-cli-razon')?.value.trim();
  const fecha    = document.getElementById('vr-fecha')?.value;

  if (!cliCod) { alert('Seleccione un cliente.'); return; }
  if (!fecha)  { alert('Ingrese la fecha.'); return; }

  const total = parseFloat(document.getElementById('vr-total-input')?.value || 0);
  if (total <= 0) { alert('Ingresá el importe a cobrar.'); return; }

  // Items = facturas seleccionadas como detalle (referencia); su suma puede diferir del total
  const items = [];
  vr_ccMovs.forEach(m => {
    if (!vr_seleccionados.has(m.id)) return;
    const monto = parseFloat(m.debe_ars||0);
    items.push({
      codigo:          '',
      descripcion:     (m.comprobante ? m.comprobante + ' — ' : '') + (m.descripcion || cliRazon),
      cantidad:        1,
      precio_unitario: monto,
      descuento_pct:   0,
      subtotal:        monto,
      impuesto_pct:    0,
    });
  });

  const datos = {
    tipo_doc:       'recibo',
    tipo:           'B',
    fecha,
    cliente_codigo: cliCod,
    cliente_razon:  cliRazon,
    cliente_cuit:   '',
    cliente_iva:    '',
    cliente_dir:    '',
    condicion_pago: '',
    neto:           total,
    iva_pct:        0,
    iva_monto:      0,
    total,
    observacion:    document.getElementById('vr-observacion')?.value.trim() || '',
    estado:         'activa',
    items,
  };

  await vr_abrirModalPago(total, datos);
}

async function vr_abrirModalPago(total, datos) {
  _vr_datosParaGuardar = datos;
  await vr_cargarCuentasBan();

  const fmt   = v => '$ ' + parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  const modal = document.getElementById('vr-modal-pago');
  modal.dataset.total = total;
  document.getElementById('vr-pago-total-lbl').textContent = fmt(total);
  document.getElementById('vr-pago-rows').innerHTML = '';
  vr_agregarFilaPago(total);
  vr_recalcPago();
  modal.style.display = 'flex';
}

async function vr_cargarCuentasBan() {
  if (vr_cuentasBanCache) return;
  try {
    const r = await fetch('api_cuentas_bancarias.php?action=listar');
    vr_cuentasBanCache = await r.json();
  } catch(_) { vr_cuentasBanCache = []; }
}

// ============================================================
// MODAL PAGO
// ============================================================
function vr_agregarFilaPago(montoSugerido) {
  const modal = document.getElementById('vr-modal-pago');
  const total = parseFloat(modal?.dataset.total || 0);

  if (montoSugerido === undefined) {
    let ingresado = 0;
    document.querySelectorAll('.vr-pago-monto').forEach(inp => ingresado += parseFloat(inp.value || 0));
    montoSugerido = Math.max(0, parseFloat((total - ingresado).toFixed(2)));
  }

  const cuentaOpts = (vr_cuentasBanCache || []).map(c =>
    `<option value="${c.Codigo}">${c.Banco}${c.Tipo ? ' - ' + c.Tipo : ''}${c.Numero_Cuenta ? ' · ' + c.Numero_Cuenta : ''}</option>`
  ).join('');

  const div = document.createElement('div');
  div.className = 'vr-pago-row';
  div.style.cssText = 'display:grid;grid-template-columns:155px 1fr 130px 32px;gap:8px;align-items:center;margin-bottom:6px;';
  div.innerHTML = `
    <select class="vr-pago-tipo"
      style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
      <option value="efectivo">Efectivo</option>
      <option value="tarjeta">Tarjeta</option>
      <option value="cuenta_bancaria">Cuenta Bancaria</option>
    </select>
    <select class="vr-pago-cuenta"
      style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;visibility:hidden;pointer-events:none;">
      <option value="">-- Seleccionar cuenta --</option>
      ${cuentaOpts}
    </select>
    <input type="number" class="vr-pago-monto" step="0.01" min="0"
      value="${parseFloat(montoSugerido).toFixed(2)}"
      style="height:34px;text-align:right;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;width:100%;">
    <button type="button" class="btn-mini vr-pago-quitar"
      style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
      <i class="fa-solid fa-xmark"></i>
    </button>
  `;
  div.querySelector('.vr-pago-monto').addEventListener('input', vr_recalcPago);
  div.querySelector('.vr-pago-tipo').addEventListener('change', () => vr_onTipoCambio(div));
  div.querySelector('.vr-pago-quitar').addEventListener('click', () => { div.remove(); vr_recalcPago(); });
  document.getElementById('vr-pago-rows').appendChild(div);
}

function vr_onTipoCambio(row) {
  const tipo = row.querySelector('.vr-pago-tipo').value;
  const sel  = row.querySelector('.vr-pago-cuenta');
  if (!sel) return;
  const needsCuenta = tipo === 'tarjeta' || tipo === 'cuenta_bancaria';
  sel.style.visibility    = needsCuenta ? 'visible' : 'hidden';
  sel.style.pointerEvents = needsCuenta ? 'auto'    : 'none';
  if (!needsCuenta) sel.value = '';
  else if (sel.options.length <= 1) {
    (vr_cuentasBanCache || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value       = c.Codigo;
      opt.textContent = `${c.Banco}${c.Tipo ? ' - ' + c.Tipo : ''}${c.Numero_Cuenta ? ' · ' + c.Numero_Cuenta : ''}`;
      sel.appendChild(opt);
    });
  }
}

function vr_recalcPago() {
  const total     = parseFloat(document.getElementById('vr-modal-pago')?.dataset.total || 0);
  let   ingresado = 0;
  document.querySelectorAll('.vr-pago-monto').forEach(inp => ingresado += parseFloat(inp.value || 0));
  ingresado = parseFloat(ingresado.toFixed(2));

  const diferencia = parseFloat((ingresado - total).toFixed(2));
  const fmt = v => '$ ' + Math.abs(v).toLocaleString('es-AR', {minimumFractionDigits:2});

  const elIng = document.getElementById('vr-pago-ingresado');
  const elDif = document.getElementById('vr-pago-diferencia');
  if (elIng) elIng.textContent = '$ ' + ingresado.toLocaleString('es-AR', {minimumFractionDigits:2});
  if (elDif) {
    elDif.textContent = (diferencia < 0 ? '- ' : '') + fmt(diferencia);
    elDif.style.color = diferencia < 0 ? '#dc2626' : diferencia > 0 ? '#16a34a' : '#374151';
  }
}

async function vr_pagoConfirmar() {
  const datos = _vr_datosParaGuardar;
  if (!datos) return;

  const pagos = [];
  const tipoLabel = { efectivo:'Efectivo', tarjeta:'Tarjeta', cuenta_bancaria:'Cuenta Bancaria' };
  document.querySelectorAll('.vr-pago-row').forEach(row => {
    const categoria  = row.querySelector('.vr-pago-tipo')?.value  || 'efectivo';
    const monto      = parseFloat(row.querySelector('.vr-pago-monto').value || 0);
    const cuenta_cod = row.querySelector('.vr-pago-cuenta')?.value || '';
    pagos.push({ forma_pago: tipoLabel[categoria] || categoria, monto, categoria, cuenta_cod });
  });

  if (!pagos.length) { alert('Ingresá al menos una forma de cobro.'); return; }

  const total     = parseFloat(datos.total || 0);
  const ingresado = pagos.reduce((s, p) => s + p.monto, 0);
  if (ingresado < total) {
    if (!confirm(`Total ingresado ($${ingresado.toLocaleString('es-AR',{minimumFractionDigits:2})}) es menor al total. ¿Guardar igual?`)) return;
  }

  datos.pagos = pagos.map(p => ({ forma_pago: p.forma_pago, monto: p.monto }));

  try {
    const r = await fetch('api_facturas.php?action=guardar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');

    document.getElementById('vr-modal-pago').style.display = 'none';
    _vr_datosParaGuardar = null;

    const rec = d.factura;
    vr_routePayments(pagos, datos, rec);

    vr_editId        = null;
    vr_ccMovs        = [];
    vr_seleccionados = new Set();
    vr_abrirFormulario(null);
    vr_mostrarConfirmacion(rec);
  } catch(e) { alert('Error: ' + e.message); }
}

function vr_mostrarConfirmacion(rec) {
  const fmt2   = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  const numStr = `Recibo ${String(rec.numero).padStart(5,'0')}`;
  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:9100;display:flex;align-items:center;justify-content:center;';
  overlay.innerHTML = `
    <div style="background:#fff;border-radius:12px;max-width:400px;width:90%;padding:24px;
         box-shadow:0 8px 32px rgba(0,0,0,.25);">
      <div style="display:flex;align-items:center;gap:10px;">
        <span style="font-size:1.5rem;">✅</span>
        <div>
          <div style="font-weight:700;font-size:1rem;color:#15803d;">${numStr} guardado</div>
          <div style="font-size:.82rem;color:#64748b;">Total: $ ${fmt2(rec.total)}</div>
        </div>
      </div>
      <div style="text-align:right;margin-top:16px;">
        <button id="vr-conf-ok" style="padding:7px 24px;background:#15803d;color:#fff;border:none;
          border-radius:7px;font-size:.88rem;cursor:pointer;font-weight:600;">Aceptar</button>
      </div>
    </div>`;
  const cerrar = () => document.body.removeChild(overlay);
  overlay.querySelector('#vr-conf-ok').addEventListener('click', cerrar);
  overlay.addEventListener('click', e => { if (e.target === overlay) cerrar(); });
  document.body.appendChild(overlay);
}

// ============================================================
// ROUTE PAYMENTS
// ============================================================
async function vr_routePayments(pagos, datos, rec) {
  const fecha    = datos.fecha;
  const ref      = `Recibo ${String(rec.numero).padStart(5,'0')}`;
  const cliCod   = datos.cliente_codigo;
  const cliRazon = datos.cliente_razon || '';
  const h        = {'Content-Type':'application/json'};

  // CC clientes: un solo haber por el total cobrado
  const totalCobrado = parseFloat(pagos.reduce((s, p) => s + (p.monto || 0), 0).toFixed(2));
  if (cliCod && totalCobrado > 0) {
    try {
      await fetch('api_cc.php?tipo=clientes&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
        cod: cliCod, fecha, tipo: 'Recibo Cobro', comprobante: ref,
        descripcion: cliRazon, moneda: '2', cotizacion: 1,
        debe: 0, haber: totalCobrado,
      })});
    } catch(e) { console.warn('Error cc clientes recibo:', e); }
  }

  const colCaja = { efectivo:'efectivo', tarjeta:'tarjetas', cuenta_bancaria:'transferencia' };

  for (const p of pagos) {
    const { forma_pago, monto, categoria, cuenta_cod } = p;
    if (!monto || monto <= 0) continue;

    // Caja: ingresamos dinero (positivo)
    try {
      const col = colCaja[categoria] || 'efectivo';
      await fetch('api_caja.php?action=guardar', {method:'POST', headers:h, body: JSON.stringify({
        fecha,
        cliente_razon:    cliRazon,
        descripcion:      ref,
        efectivo:         col === 'efectivo'      ? monto : 0,
        transferencia:    col === 'transferencia' ? monto : 0,
        tarjetas:         col === 'tarjetas'      ? monto : 0,
        cuenta_corriente: 0,
        gastos: 0, retiros: 0,
        importe_usd: 0, costo_ars: 0, cotizacion: 1,
      })});
    } catch(e) { console.warn('Error caja recibo:', e); }

    // CC bancaria
    if ((categoria === 'tarjeta' || categoria === 'cuenta_bancaria') && cuenta_cod) {
      try {
        await fetch('api_cc.php?tipo=bancario&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: cuenta_cod, fecha, tipo: 'Depósito', comprobante: ref,
          descripcion: forma_pago, debe: monto, haber: 0,
        })});
      } catch(e) { console.warn('Error cc bancario recibo:', e); }
    }
  }
}

// ============================================================
// CARGAR RECIBO EXISTENTE
// ============================================================
async function vr_cargarRecibo(id) {
  try {
    const r = await fetch(`api_facturas.php?action=obtener&id=${id}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = await r.json();

    document.getElementById('vr-numero').value      = String(f.numero).padStart(5,'0');
    document.getElementById('vr-fecha').value       = f.fecha       || '';
    document.getElementById('vr-observacion').value = f.observacion || '';
    document.getElementById('vr-cli-codigo').value  = f.cliente_codigo || '';
    document.getElementById('vr-cli-razon').value   = f.cliente_razon  || '';

    if (f.cliente_codigo) {
      try {
        const cr   = await fetch(`api_cc.php?tipo=clientes&action=listar&cod=${encodeURIComponent(f.cliente_codigo)}`);
        const movs = await cr.json();
        const ult  = movs[movs.length - 1];
        const saldo = ult ? parseFloat(ult.saldo) : 0;
        const lbl   = document.getElementById('vr-saldo-lbl');
        if (lbl) {
          lbl.textContent = '$ ' + saldo.toLocaleString('es-AR', {minimumFractionDigits:2});
          lbl.style.color = saldo < 0 ? '#dc2626' : saldo > 0 ? '#1e40af' : '#374151';
        }
      } catch(_) {}
    }

    const tbody = document.getElementById('vr-cc-tbody');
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
          <td style="padding:6px 8px;text-align:right;font-weight:600;color:#1e40af;">$ ${fmt(it.subtotal)}</td>
        `;
        tbody.appendChild(tr);
      });
    } else {
      tbody.innerHTML = `<tr><td colspan="4"
        style="text-align:center;color:#94a3b8;padding:16px;">Sin detalle</td></tr>`;
    }

    const elTotal = document.getElementById('vr-total-val');
    if (elTotal) {
      const fmt2 = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
      elTotal.textContent = '$ ' + fmt2(f.total);
    }

    if (f.estado === 'anulada') {
      const btn = document.getElementById('vr-btn-anular');
      if (btn) btn.disabled = true;
    }
  } catch(e) { alert('Error al cargar recibo: ' + e.message); }
}

// ============================================================
// ANULAR
// ============================================================
async function vr_anular() {
  if (!vr_editId) return;
  if (!confirm('¿Anular este recibo?')) return;
  try {
    const r = await fetch('api_facturas.php?action=anular', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ id: vr_editId }),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al anular');
    alert('Recibo anulado.');
    vr_mostrarLista();
  } catch(e) { alert('Error: ' + e.message); }
}

function vr_marcarCampoInvalido(id, invalido) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.borderColor = invalido ? '#ef4444' : '';
  el.style.background  = invalido ? '#fef2f2' : '';
}
