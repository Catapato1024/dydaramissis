// venta_facturas.js
let vf_facturas          = [];
let vf_items             = [];
let vf_editId            = null;
let vf_artCache          = null;
let vf_clientesCache     = null;
let vf_condIvaCache      = null;
let vf_formasPagoCache   = null;
let vf_cuentasBanCache   = null;
let _vf_datosParaGuardar = null;
let vf_filtroTipoDoc     = '';

// ============================================================
// PUNTO DE ENTRADA
// ============================================================
function renderVentaFacturas(contenedor) {
  // Apertura de factura existente desde el Listado externo
  if (window._vfAbrirId !== undefined) {
    const id = window._vfAbrirId;
    window._vfAbrirId = undefined;
    vf_editId = id;
    vf_items  = [];
    vf_abrirFormulario(id);
    return;
  }
  // Retorno desde ABM Clientes
  if (window.ingresoClienteSeleccionado && window._vfEstadoGuardado !== undefined) {
    const cli   = window.ingresoClienteSeleccionado;
    const state = window._vfEstadoGuardado;
    window.ingresoClienteSeleccionado = null;
    window._vfEstadoGuardado = undefined;
    vf_editId = state.editId;
    vf_items  = state.items;
    vf_abrirFormulario(state.editId, state, cli);
    return;
  }
  vf_abrirFormulario(null);
}

// Navega al ABM Clientes guardando el estado del formulario
function vf_irABMClientes() {
  window._vfEstadoGuardado = {
    editId:   vf_editId,
    items:    JSON.parse(JSON.stringify(vf_items)),
    tipo:     document.querySelector('.vf-tipo-btn.activo')?.dataset.tipo || 'B',
    numero:   document.getElementById('vf-numero')?.value  || '',
    fecha:    document.getElementById('vf-fecha')?.value   || '',
    condpago: document.getElementById('vf-condpago')?.value || '',
    cliCod:   document.getElementById('vf-cli-codigo')?.value || '',
    cliRazon: document.getElementById('vf-cli-razon')?.value  || '',
    cliCuit:  document.getElementById('vf-cli-cuit')?.value   || '',
    cliIva:   document.getElementById('vf-cli-iva')?.value    || '',
    cliDir:   document.getElementById('vf-cli-dir')?.value    || '',
    obs:      document.getElementById('vf-observacion')?.value || '',
  };
  window.modoSeleccionCliente         = true;
  window.modoSeleccionClienteRetorno  = 'venta_facturas';
  window.cargarSeccion('abm_clientes');
}

// ============================================================
// VISTA LISTA
// ============================================================
function vf_mostrarLista(contenedor) {
  contenedor = contenedor || document.getElementById('contenido');
  vf_editId = null;
  vf_items  = [];
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <button id="vf-btn-nuevo" class="btn primario btn-sm">
          <i class="fa-solid fa-plus"></i> Nueva Factura
        </button>
        <input type="text" id="vf-buscar" class="abm-buscar" placeholder="Buscar por N°, cliente..." style="width:240px;margin:0;">
      </div>
      <div class="abm-tabla-scroll">
        <table id="vf-tabla" style="min-width:720px;">
          <thead>
            <tr>
              <th style="width:80px;">Tipo</th>
              <th style="width:70px;text-align:right;">N°</th>
              <th style="width:105px;">Fecha</th>
              <th>Cliente</th>
              <th style="width:120px;text-align:right;">Neto $</th>
              <th style="width:110px;text-align:right;">IVA $</th>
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
  document.getElementById('vf-btn-nuevo').onclick = () => vf_abrirFormulario(null);
  document.getElementById('vf-buscar').addEventListener('input', vf_renderTabla);
  vf_filtroTipoDoc = 'factura';
  vf_cargarLista();
}

// Determina tipo de factura según condición de IVA del cliente
function vf_tipoSegunCliente(condIva) {
  const c = (condIva || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (c.includes('inscript') || c.includes('responsable i')) return 'A';
  if (c.includes('exento') || c.includes('no responsable')) return 'C';
  return 'B'; // consumidor final, monotributista, etc.
}

async function vf_cargarLista() {
  try {
    const qs = vf_filtroTipoDoc ? `&tipo_doc=${encodeURIComponent(vf_filtroTipoDoc)}` : '';
    const r  = await fetch('api_facturas.php?action=listar' + qs);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    vf_facturas = await r.json();
    vf_renderTabla();
  } catch(e) { alert('Error al cargar comprobantes: ' + e.message); }
}

function vf_renderTabla() {
  const tbody = document.querySelector('#vf-tabla tbody');
  if (!tbody) return;
  const q   = (document.getElementById('vf-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});

  const tdCfg = {
    factura:  { label: 'Fact.',     bg: '#dbeafe', color: '#1e40af' },
    ncredito: { label: 'N. Créd.',  bg: '#fef3c7', color: '#b45309' },
    recibo:   { label: 'Recibo',    bg: '#dcfce7', color: '#15803d' },
  };

  tbody.innerHTML = '';
  vf_facturas.forEach(f => {
    const str = `${f.tipo}${f.numero} ${f.cliente_razon||''} ${f.tipo_doc||''}`.toLowerCase();
    if (q && !str.includes(q)) return;
    const activa = f.estado !== 'anulada';
    const td     = f.tipo_doc || 'factura';
    const cfg    = tdCfg[td] || tdCfg.factura;
    const label  = td === 'factura' ? `${cfg.label} ${f.tipo}` : cfg.label;

    const tr = document.createElement('tr');
    if (!activa) tr.style.opacity = '0.55';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td>
        <span style="font-size:.75rem;padding:2px 8px;border-radius:10px;font-weight:600;
          background:${cfg.bg};color:${cfg.color};">${label}</span>
      </td>
      <td style="text-align:right;font-weight:600;">${String(f.numero).padStart(5,'0')}</td>
      <td>${f.fecha||''}</td>
      <td>${f.cliente_razon||''}</td>
      <td style="text-align:right;">${fmt(f.neto)}</td>
      <td style="text-align:right;">${fmt(f.iva_monto)}</td>
      <td style="text-align:right;font-weight:600;">${fmt(f.total)}</td>
      <td style="text-align:center;">
        <span style="font-size:.7rem;padding:2px 7px;border-radius:10px;
          background:${activa?'#dcfce7':'#fee2e2'};color:${activa?'#15803d':'#dc2626'}">
          ${activa?'Activa':'Anulada'}
        </span>
      </td>
      <td>
        <button class="btn-mini vf-abrir" data-id="${f.id}" title="Abrir">
          <i class="fa-solid fa-folder-open"></i>
        </button>
      </td>
    `;
    tr.querySelector('.vf-abrir').onclick = e => { e.stopPropagation(); vf_abrirFormulario(f.id); };
    tr.ondblclick = () => vf_abrirFormulario(f.id);
    tbody.appendChild(tr);
  });

  if (!tbody.children.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:24px;">
      Sin comprobantes</td></tr>`;
  }
}

// ============================================================
// FORMULARIO FACTURA
// ============================================================
async function vf_abrirFormulario(id, preState = null, cliRetorno = null) {
  const contenedor = document.getElementById('contenido');
  vf_editId = id;
  if (!preState) vf_items = [];

  const hoy = new Date().toISOString().slice(0,10);

  contenedor.innerHTML = `
    <div class="card vf-card">

      <!-- ENCABEZADO -->
      <div class="abm-header">
        <div style="display:flex;gap:6px;align-items:center;">
          <button id="vf-btn-guardar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Guardar
          </button>
          <button id="vf-btn-anular" class="btn peligro btn-sm" ${!id?'style="display:none"':''}>
            <i class="fa-solid fa-ban"></i> Anular
          </button>
          <button id="vf-btn-listado" class="btn btn-sm">
            <i class="fa-solid fa-list"></i> Listado
          </button>
        </div>
      </div>

      <!-- FILA 1: TIPO / NÚMERO / FECHA / COND. PAGO -->
      <div class="vf-fila vf-cabecera">
        <div class="vf-tipo-group">
          <div class="vf-field-lbl">Tipo</div>
          <div class="vf-tipo-btns">
            <button type="button" class="vf-tipo-btn" data-tipo="A">A</button>
            <button type="button" class="vf-tipo-btn activo" data-tipo="B">B</button>
            <button type="button" class="vf-tipo-btn" data-tipo="C">C</button>
          </div>
        </div>
        <div class="vf-field" style="width:140px">
          <label>N° Factura</label>
          <input id="vf-numero" type="text" readonly placeholder="Auto"
            style="background:#f1f5f9;font-weight:700;color:#1e3a8a;letter-spacing:.05em">
        </div>
        <div class="vf-field" style="width:155px">
          <label>Fecha</label>
          <input id="vf-fecha" type="date" value="${hoy}">
        </div>
        <div class="vf-field" style="flex:1">
          <label>Condición de Pago</label>
          <input id="vf-condpago" type="text" maxlength="30" placeholder="Contado">
        </div>
      </div>

      <!-- FILA 2: CLIENTE -->
      <div class="vf-fila vf-cliente-row">
        <div class="vf-field">
          <label>Cliente</label>
          <div class="vf-input-btn-group">
            <input id="vf-cli-codigo" type="text" maxlength="10" placeholder="Código" style="width:90px">
            <button type="button" id="vf-btn-cli" class="btn secundario btn-sm" title="Buscar en ABM Clientes">
              <i class="fa-solid fa-magnifying-glass"></i>
            </button>
          </div>
        </div>
        <div class="vf-field" style="flex:2;min-width:160px">
          <label>Razón Social</label>
          <input id="vf-cli-razon" type="text" maxlength="70" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="width:155px">
          <label>CUIT</label>
          <input id="vf-cli-cuit" type="text" maxlength="20" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="width:170px">
          <label>Condición IVA</label>
          <input id="vf-cli-iva" type="text" maxlength="30" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="flex:2;min-width:140px">
          <label>Dirección</label>
          <input id="vf-cli-dir" type="text" maxlength="100" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
      </div>

      <!-- TRABAJOS TERMINADOS DEL CLIENTE -->
      <div id="vf-panel-trabajos" style="display:none;margin:0 0 10px 0;"></div>

      <!-- TABLA DE ARTÍCULOS -->
      <div class="vf-items-panel">
        <div class="abm-tabla-scroll" style="flex:1;min-height:0">
          <table class="vf-items-table">
            <thead>
              <tr>
                <th style="width:110px">Código</th>
                <th>Descripción</th>
                <th style="width:80px;text-align:right">Cant.</th>
                <th style="width:130px;text-align:right">P. Unitario</th>
                <th style="width:70px;text-align:right">Desc.%</th>
                <th style="width:60px;text-align:right">IVA%</th>
                <th style="width:130px;text-align:right">Subtotal</th>
                <th style="width:36px"></th>
              </tr>
            </thead>
            <tbody id="vf-items-tbody"></tbody>
            <tfoot>
              <tr class="vf-input-row">
                <td>
                  <div class="vf-input-btn-group">
                    <input id="vf-in-cod" type="text" placeholder="Código" style="flex:1">
                    <button type="button" id="vf-btn-art" class="btn secundario btn-sm" title="Buscar artículo">
                      <i class="fa-solid fa-magnifying-glass"></i>
                    </button>
                  </div>
                </td>
                <td><input id="vf-in-desc" type="text" placeholder="Descripción" style="width:100%"></td>
                <td><input id="vf-in-cant" type="number" value="1" min="0.001" step="any" style="width:100%;text-align:right"></td>
                <td><input id="vf-in-pu" type="number" value="0" step="0.01" style="width:100%;text-align:right"></td>
                <td><input id="vf-in-dsc" type="number" value="0" min="0" max="100" step="0.01" style="width:100%;text-align:right"></td>
                <td><input id="vf-in-iva" type="number" value="21" min="0" max="100" step="0.01" style="width:100%;text-align:right" title="IVA % del artículo"></td>
                <td style="text-align:right;font-weight:600;padding-right:8px" id="vf-in-sub">0,00</td>
                <td style="text-align:center">
                  <button type="button" id="vf-btn-add-item" class="btn-mini"
                    style="background:#22c55e;color:#fff;border-color:#16a34a" title="Agregar línea">
                    <i class="fa-solid fa-plus"></i>
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- PIE: OBSERVACIÓN + TOTALES -->
      <div class="vf-footer">
        <div style="flex:1">
          <div class="vf-field-lbl">Observación</div>
          <input id="vf-observacion" type="text" maxlength="200" style="width:100%;margin-top:3px">
        </div>
        <div class="vf-totales">
          <div class="vf-total-row">
            <span>Neto:</span>
            <span id="vf-neto-val">$ 0,00</span>
          </div>
          <div class="vf-total-row">
            <span>IVA:</span>
            <span id="vf-iva-val">$ 0,00</span>
          </div>
          <div class="vf-total-row vf-total-final">
            <span>Total:</span>
            <span id="vf-total-val">$ 0,00</span>
          </div>
        </div>
      </div>

    </div>

    <!-- MODAL FORMAS DE PAGO -->
    <div id="vf-modal-pago" class="modal-overlay" style="display:none">
      <div class="modal-box" style="width:620px">
        <div class="modal-header">
          <span>Formas de Pago</span>
          <button class="btn-modal-close" id="vf-modal-pago-cerrar">&times;</button>
        </div>
        <div style="padding:16px 16px 8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;
               padding:12px 16px;background:#eff6ff;border-radius:8px;border:1px solid #bfdbfe;margin-bottom:16px;">
            <span style="font-weight:600;color:#1e40af;">Total a pagar:</span>
            <span id="vf-pago-total-lbl" style="font-size:1.2rem;font-weight:700;color:#1e40af;">$ 0,00</span>
          </div>
          <div id="vf-pago-rows" style="display:flex;flex-direction:column;gap:8px;min-height:34px;"></div>
          <button type="button" id="vf-pago-agregar" class="btn secundario btn-sm" style="margin-top:10px;">
            <i class="fa-solid fa-plus"></i> Agregar forma de pago
          </button>
          <div style="margin-top:14px;padding:10px 14px;background:#f8fafc;border-radius:8px;
               border:1px solid #e2e8f0;font-size:.9rem;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span style="color:#64748b;">Total ingresado:</span>
              <span id="vf-pago-ingresado" style="font-weight:600;">$ 0,00</span>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:#64748b;">Diferencia:</span>
              <span id="vf-pago-diferencia" style="font-weight:600;">$ 0,00</span>
            </div>
          </div>
        </div>
        <div style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;
             border-top:1px solid #e2e8f0;margin-top:8px;">
          <button type="button" id="vf-pago-cancelar" class="btn btn-sm">Cancelar</button>
          <button type="button" id="vf-pago-confirmar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Confirmar y Guardar
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL ARTÍCULOS -->
    <div id="vf-modal-art" class="modal-overlay" style="display:none">
      <div class="modal-box" style="width:720px">
        <div class="modal-header">
          <span>Seleccionar Artículo</span>
          <button class="btn-modal-close" id="vf-modal-art-cerrar">&times;</button>
        </div>
        <input type="text" id="vf-modal-art-buscar" class="abm-buscar" placeholder="Buscar...">
        <div class="modal-tabla-wrap">
          <table style="width:100%;border-collapse:collapse;font-size:.82rem">
            <thead style="background:#e5e7eb;position:sticky;top:0">
              <tr>
                <th style="padding:5px 8px;text-align:left;width:110px">Código</th>
                <th style="padding:5px 8px;text-align:left">Descripción</th>
                <th style="padding:5px 8px;text-align:right;width:110px">Precio $</th>
                <th style="padding:5px 8px;text-align:right;width:80px">Stock</th>
              </tr>
            </thead>
            <tbody id="vf-modal-art-tbody"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  vf_wireFormulario(id, preState, cliRetorno);
}

// ============================================================
// WIRING
// ============================================================
function vf_wireFormulario(id, preState, cliRetorno) {
  // Botones tipo
  document.querySelectorAll('.vf-tipo-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      document.querySelectorAll('.vf-tipo-btn').forEach(b => b.classList.remove('activo'));
      btn.classList.add('activo');
      if (!id) await vf_fetchNumero(btn.dataset.tipo);
    });
  });

  // Input row — recalc en vivo
  ['vf-in-cant','vf-in-pu','vf-in-dsc'].forEach(fid => {
    document.getElementById(fid)?.addEventListener('input', vf_calcInputSub);
  });
  // Enter en campo desc-pct agrega línea
  document.getElementById('vf-in-dsc').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); vf_addItem(); }
  });
  document.getElementById('vf-btn-add-item').onclick = vf_addItem;

  // ── ARTÍCULO: código con trampa de foco ──
  const inpArt = document.getElementById('vf-in-cod');
  const _artEscapable = ['vf-btn-guardar','vf-btn-anular','vf-btn-listado','vf-btn-art'];
  const vf_validarArt = async (relatedTarget) => {
    const cod = inpArt.value.trim();
    if (!cod) {
      if (relatedTarget && _artEscapable.includes(relatedTarget.id)) return;
      vf_marcarCampoInvalido('vf-in-cod', true);
      setTimeout(() => { inpArt.focus(); }, 0);
      return;
    }
    if (!vf_artCache) {
      try { const r = await fetch('api_articulos.php?action=listar'); vf_artCache = await r.json(); }
      catch(_) { return; }
    }
    const a = vf_artCache.find(x => String(x.Codigo_Unico).toLowerCase() === cod.toLowerCase());
    if (a) {
      vf_marcarCampoInvalido('vf-in-cod', false);
      document.getElementById('vf-in-desc').value = a.Descripcion || '';
      document.getElementById('vf-in-pu').value   = parseFloat(a.Precio_Final || 0).toFixed(2);
      document.getElementById('vf-in-iva').value  = parseFloat(a.Impuesto || 0).toFixed(2);
      vf_calcInputSub();
      document.getElementById('vf-in-cant').focus();
      document.getElementById('vf-in-cant').select();
    } else {
      vf_marcarCampoInvalido('vf-in-cod', true);
      document.getElementById('vf-in-desc').value = '';
      document.getElementById('vf-in-pu').value   = '0';
      document.getElementById('vf-in-iva').value  = '21';
      vf_calcInputSub();
      setTimeout(() => { inpArt.focus(); inpArt.select(); }, 0);
    }
  };
  inpArt.addEventListener('blur',    e  => vf_validarArt(e.relatedTarget));
  inpArt.addEventListener('keydown', e  => { if (e.key === 'Enter') { e.preventDefault(); vf_validarArt(null); } });
  inpArt.addEventListener('input',   () => vf_marcarCampoInvalido('vf-in-cod', false));

  // ── CLIENTE: código con trampa de foco ──
  document.getElementById('vf-btn-cli').onclick = vf_irABMClientes;
  const inpCli = document.getElementById('vf-cli-codigo');
  const vf_validarCli = async (relatedTarget) => {
    if (relatedTarget && relatedTarget.id === 'vf-btn-cli') return;
    const cod = inpCli.value.trim();
    if (!cod) { vf_marcarCampoInvalido('vf-cli-codigo', true); setTimeout(() => { inpCli.focus(); }, 0); return; }
    if (!vf_clientesCache) {
      try { const r = await fetch('api_clientes.php?action=listar'); vf_clientesCache = await r.json(); }
      catch(_) { return; }
    }
    const c = vf_clientesCache.find(x => String(x.Codigo).toLowerCase() === cod.toLowerCase());
    if (c) {
      vf_marcarCampoInvalido('vf-cli-codigo', false);
      await vf_tomarCliente(c);
    } else {
      vf_marcarCampoInvalido('vf-cli-codigo', true);
      ['vf-cli-razon','vf-cli-cuit','vf-cli-iva','vf-cli-dir'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
      });
      const pan = document.getElementById('vf-panel-trabajos');
      if (pan) pan.style.display = 'none';
      setTimeout(() => { inpCli.focus(); inpCli.select(); }, 0);
    }
  };
  inpCli.addEventListener('blur',    e => vf_validarCli(e.relatedTarget));
  inpCli.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); vf_validarCli(null); } });
  inpCli.addEventListener('input',   () => vf_marcarCampoInvalido('vf-cli-codigo', false));

  // Artículo
  document.getElementById('vf-btn-art').onclick = vf_abrirModalArticulos;

  // Acciones
  document.getElementById('vf-btn-guardar').onclick  = vf_guardar;
  document.getElementById('vf-btn-listado').onclick  = () => vf_mostrarLista();
  document.getElementById('vf-btn-anular').onclick   = vf_anular;

  // Modal artículos
  document.getElementById('vf-modal-art-cerrar').onclick = () => document.getElementById('vf-modal-art').style.display = 'none';
  document.getElementById('vf-modal-art-buscar').addEventListener('input', vf_filtrarModalArticulos);

  // Modal formas de pago
  const _cerrarModalPago = () => {
    document.getElementById('vf-modal-pago').style.display = 'none';
    _vf_datosParaGuardar = null;
  };
  document.getElementById('vf-modal-pago-cerrar').onclick = _cerrarModalPago;
  document.getElementById('vf-pago-cancelar').onclick     = _cerrarModalPago;
  document.getElementById('vf-pago-agregar').onclick      = () => vf_agregarFilaPago();
  document.getElementById('vf-pago-confirmar').onclick    = vf_pagoConfirmar;

  document.addEventListener('keydown', function vfEsc(e) {
    if (e.key === 'Escape') {
      const ma = document.getElementById('vf-modal-art');  if (ma) ma.style.display = 'none';
      const mp = document.getElementById('vf-modal-pago'); if (mp) mp.style.display = 'none';
    }
  });

  // Cargar datos
  if (preState) {
    vf_restaurarEstado(preState, cliRetorno);
  } else if (id) {
    vf_cargarFactura(id);
  } else {
    vf_fetchNumero('B');
  }
}

// Restaura el formulario tras volver del ABM Clientes
async function vf_restaurarEstado(state, cli) {
  document.querySelectorAll('.vf-tipo-btn').forEach(b =>
    b.classList.toggle('activo', b.dataset.tipo === state.tipo)
  );
  document.getElementById('vf-numero').value    = state.numero    || '';
  document.getElementById('vf-fecha').value     = state.fecha     || '';
  document.getElementById('vf-condpago').value  = state.condpago  || '';
  document.getElementById('vf-observacion').value = state.obs     || '';

  if (cli) {
    // Cliente recién seleccionado — usa sus datos y ajusta tipo
    await vf_tomarCliente(cli);
  } else {
    // Restaurar datos de cliente guardados
    document.getElementById('vf-cli-codigo').value = state.cliCod   || '';
    document.getElementById('vf-cli-razon').value  = state.cliRazon || '';
    document.getElementById('vf-cli-cuit').value   = state.cliCuit  || '';
    document.getElementById('vf-cli-iva').value    = state.cliIva   || '';
    document.getElementById('vf-cli-dir').value    = state.cliDir   || '';
  }

  vf_renderItems();
  vf_recalcTotales();
}

// ============================================================
// NÚMERO AUTOMÁTICO
// ============================================================
async function vf_fetchNumero(tipo) {
  try {
    const r = await fetch(`api_facturas.php?action=siguiente_numero&tipo=${tipo}&tipo_doc=factura`);
    const d = await r.json();
    const el = document.getElementById('vf-numero');
    if (el) el.value = String(d.siguiente || 1).padStart(5,'0');
  } catch(_) {}
}

// ============================================================
// ITEMS
// ============================================================
function vf_calcInputSub() {
  const cant = parseFloat(document.getElementById('vf-in-cant')?.value || 0);
  const pu   = parseFloat(document.getElementById('vf-in-pu')?.value   || 0);
  const dp   = parseFloat(document.getElementById('vf-in-dsc')?.value  || 0);
  const sub  = cant * pu * (1 - dp / 100);
  const el   = document.getElementById('vf-in-sub');
  if (el) el.textContent = sub.toLocaleString('es-AR',{minimumFractionDigits:2});
}

function vf_addItem() {
  const desc = document.getElementById('vf-in-desc').value.trim();
  if (!desc) { document.getElementById('vf-in-desc').focus(); return; }
  const cant = parseFloat(document.getElementById('vf-in-cant').value || 1);
  const pu   = parseFloat(document.getElementById('vf-in-pu').value   || 0);
  const dp   = parseFloat(document.getElementById('vf-in-dsc').value  || 0);
  const sub  = parseFloat((cant * pu * (1 - dp/100)).toFixed(2));

  vf_items.push({
    codigo:          document.getElementById('vf-in-cod').value.trim(),
    descripcion:     desc,
    cantidad:        cant,
    precio_unitario: pu,
    descuento_pct:   dp,
    subtotal:        sub,
    impuesto_pct:    parseFloat(document.getElementById('vf-in-iva').value || 0),
  });

  document.getElementById('vf-in-cod').value  = '';
  document.getElementById('vf-in-desc').value = '';
  document.getElementById('vf-in-cant').value = '1';
  document.getElementById('vf-in-pu').value   = '0';
  document.getElementById('vf-in-dsc').value  = '0';
  document.getElementById('vf-in-iva').value  = '21';
  document.getElementById('vf-in-sub').textContent = '0,00';
  document.getElementById('vf-in-cod').focus();

  vf_renderItems();
  vf_recalcTotales();
}

function vf_renderItems() {
  const tbody = document.getElementById('vf-items-tbody');
  if (!tbody) return;
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  tbody.innerHTML = '';
  vf_items.forEach((it, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${it.codigo||''}</td>
      <td>${it.descripcion}</td>
      <td style="text-align:right">${fmt(it.cantidad)}</td>
      <td style="text-align:right">${fmt(it.precio_unitario)}</td>
      <td style="text-align:right">${fmt(it.descuento_pct)}</td>
      <td style="text-align:right">${parseFloat(it.impuesto_pct||0)}</td>
      <td style="text-align:right;font-weight:600">${fmt(it.subtotal)}</td>
      <td style="text-align:center">
        <button class="btn-mini vf-del" data-idx="${idx}" title="Quitar"
          style="background:#fee2e2;color:#dc2626;border-color:#fca5a5">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </td>
    `;
    tr.querySelector('.vf-del').onclick = async e => {
      const idx  = parseInt(e.currentTarget.dataset.idx);
      const cnt  = vf_items[idx]?.contador_ingreso;
      if (cnt) {
        // Quitar todos los ítems del mismo remito
        vf_items = vf_items.filter(it => it.contador_ingreso !== cnt);
      } else {
        vf_items.splice(idx, 1);
      }
      vf_renderItems();
      vf_recalcTotales();
      if (cnt) {
        try {
          await fetch('api_ingreso.php?action=revertir_cobro', {
            method: 'POST', headers: {'Content-Type':'application/json'},
            body: JSON.stringify({ contadores: [cnt] }),
          });
        } catch(_) {}
        // Desmarcar el checkbox del panel
        const chk = document.querySelector(`.vf-trab-chk[data-sync="${cnt}"]`);
        if (chk) { chk.checked = false; chk.closest('tr').style.background = ''; }
        else {
          const cliCod = document.getElementById('vf-cli-codigo')?.value.trim();
          if (cliCod) vf_cargarTrabajosTerminados(cliCod);
        }
      }
    };
    tbody.appendChild(tr);
  });
}

function vf_recalcTotales() {
  let neto = 0, iva = 0, total = 0;
  vf_items.forEach(it => {
    const sub    = parseFloat(it.subtotal || 0);
    const factor = 1 + (parseFloat(it.impuesto_pct || 0) / 100);
    const n      = factor > 0 ? sub / factor : sub;
    neto  += n;
    iva   += sub - n;
    total += sub;
  });
  const fmt = v => '$ ' + v.toLocaleString('es-AR',{minimumFractionDigits:2});
  const n = document.getElementById('vf-neto-val');  if (n) n.textContent = fmt(neto);
  const i = document.getElementById('vf-iva-val');   if (i) i.textContent = fmt(iva);
  const t = document.getElementById('vf-total-val'); if (t) t.textContent = fmt(total);
}

// ============================================================
// CARGAR FACTURA EXISTENTE
// ============================================================
async function vf_cargarFactura(id) {
  try {
    const r = await fetch(`api_facturas.php?action=obtener&id=${id}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = await r.json();

    document.querySelectorAll('.vf-tipo-btn').forEach(b =>
      b.classList.toggle('activo', b.dataset.tipo === f.tipo)
    );
    document.getElementById('vf-numero').value   = String(f.numero).padStart(5,'0');
    document.getElementById('vf-fecha').value    = f.fecha || '';
    document.getElementById('vf-condpago').value = f.condicion_pago || '';

    document.getElementById('vf-cli-codigo').value = f.cliente_codigo || '';
    document.getElementById('vf-cli-razon').value  = f.cliente_razon  || '';
    document.getElementById('vf-cli-cuit').value   = f.cliente_cuit   || '';
    document.getElementById('vf-cli-iva').value    = f.cliente_iva    || '';
    document.getElementById('vf-cli-dir').value    = f.cliente_dir    || '';

    document.getElementById('vf-observacion').value = f.observacion || '';

    vf_items = (f.items||[]).map(it => ({
      codigo:          it.codigo          || '',
      descripcion:     it.descripcion     || '',
      cantidad:        parseFloat(it.cantidad),
      precio_unitario: parseFloat(it.precio_unitario),
      descuento_pct:   parseFloat(it.descuento_pct),
      subtotal:        parseFloat(it.subtotal),
      impuesto_pct:    parseFloat(it.impuesto_pct || 0),
    }));
    vf_renderItems();
    vf_recalcTotales();

    if (f.estado === 'anulada') {
      document.querySelectorAll('.vf-card input, .vf-card select, .vf-card textarea').forEach(el => el.disabled = true);
      document.getElementById('vf-btn-guardar').disabled = true;
      document.getElementById('vf-btn-anular').disabled  = true;
    }
  } catch(e) { alert('Error al cargar factura: ' + e.message); }
}

// ============================================================
// GUARDAR / ANULAR
// ============================================================
async function vf_guardar() {
  const tipo  = document.querySelector('.vf-tipo-btn.activo')?.dataset.tipo || 'B';
  const fecha = document.getElementById('vf-fecha').value;
  if (!fecha)              { alert('Ingrese la fecha.'); return; }
  if (vf_items.length===0) { alert('Agregue al menos un artículo.'); return; }

  let _neto = 0, _iva = 0, _total = 0;
  vf_items.forEach(it => {
    const sub    = parseFloat(it.subtotal || 0);
    const factor = 1 + (parseFloat(it.impuesto_pct || 0) / 100);
    const n      = factor > 0 ? sub / factor : sub;
    _neto  += n;
    _iva   += sub - n;
    _total += sub;
  });
  const neto  = parseFloat(_neto.toFixed(2));
  const iva   = parseFloat(_iva.toFixed(2));
  const total = parseFloat(_total.toFixed(2));

  const datos = {
    id:             vf_editId || undefined,
    tipo_doc:       'factura',
    tipo,
    fecha,
    cliente_codigo: document.getElementById('vf-cli-codigo').value.trim(),
    cliente_razon:  document.getElementById('vf-cli-razon').value.trim(),
    cliente_cuit:   document.getElementById('vf-cli-cuit').value.trim(),
    cliente_iva:    document.getElementById('vf-cli-iva').value.trim(),
    cliente_dir:    document.getElementById('vf-cli-dir').value.trim(),
    condicion_pago: document.getElementById('vf-condpago').value.trim(),
    neto,
    iva_pct:        0,
    iva_monto:      iva,
    total,
    observacion:    document.getElementById('vf-observacion').value.trim(),
    estado:         'activa',
    items:          vf_items,
    contadores_ingreso: [...new Set(
      vf_items.map(it => it.contador_ingreso).filter(Boolean)
    )],
  };

  await vf_abrirModalPago(total, datos);
}

async function vf_abrirModalPago(total, datos) {
  _vf_datosParaGuardar = datos;

  if (!vf_formasPagoCache) {
    try {
      const r = await fetch('api_tablas.php?tipo=formas_pago');
      vf_formasPagoCache = await r.json();
    } catch(_) { vf_formasPagoCache = []; }
  }

  await vf_cargarCuentasBan();

  const fmt = v => '$ ' + parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  const modal = document.getElementById('vf-modal-pago');
  modal.dataset.total = total;
  document.getElementById('vf-pago-total-lbl').textContent = fmt(total);
  document.getElementById('vf-pago-rows').innerHTML = '';
  vf_agregarFilaPago(total);
  vf_recalcPago();
  modal.style.display = 'flex';
}

async function vf_cargarCuentasBan() {
  if (vf_cuentasBanCache) return;
  try {
    const r = await fetch('api_cuentas_bancarias.php?action=listar');
    vf_cuentasBanCache = await r.json();
  } catch(_) { vf_cuentasBanCache = []; }
}

function vf_onTipoChange(row) {
  const tipo = row.querySelector('.vf-pago-tipo').value;
  const sel  = row.querySelector('.vf-pago-cuenta');
  if (!sel) return;
  const needsCuenta = tipo === 'tarjeta' || tipo === 'cuenta_bancaria';
  sel.style.visibility   = needsCuenta ? 'visible' : 'hidden';
  sel.style.pointerEvents = needsCuenta ? 'auto'    : 'none';
  if (!needsCuenta) { sel.value = ''; return; }
  if (sel.options.length <= 1) {
    (vf_cuentasBanCache || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.Codigo;
      opt.textContent = `${c.Banco}${c.Tipo ? ' - ' + c.Tipo : ''}${c.Numero_Cuenta ? ' · ' + c.Numero_Cuenta : ''}`;
      sel.appendChild(opt);
    });
  }
}

function vf_agregarFilaPago(montoSugerido) {
  const modal = document.getElementById('vf-modal-pago');
  const total = parseFloat(modal?.dataset.total || 0);

  if (montoSugerido === undefined) {
    let ingresado = 0;
    document.querySelectorAll('.vf-pago-monto').forEach(inp => ingresado += parseFloat(inp.value || 0));
    montoSugerido = Math.max(0, parseFloat((total - ingresado).toFixed(2)));
  }

  const formas = vf_formasPagoCache || [];
  const opts   = formas.map(f => `<option value="${f.Descripcion}">${f.Descripcion}</option>`).join('');

  const cuentaOpts = (vf_cuentasBanCache || []).map(c =>
    `<option value="${c.Codigo}">${c.Banco}${c.Tipo ? ' - ' + c.Tipo : ''}${c.Numero_Cuenta ? ' · ' + c.Numero_Cuenta : ''}</option>`
  ).join('');

  const div = document.createElement('div');
  div.className = 'vf-pago-row';
  div.style.cssText = 'display:grid;grid-template-columns:155px 1fr 130px 32px;gap:8px;align-items:center;margin-bottom:6px;';
  div.innerHTML = `
    <select class="vf-pago-tipo"
      style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
      <option value="efectivo">Efectivo</option>
      <option value="cuenta_corriente">Cuenta Corriente</option>
      <option value="tarjeta">Tarjeta</option>
      <option value="cuenta_bancaria">Cuenta Bancaria</option>
    </select>
    <select class="vf-pago-cuenta"
      style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;
             visibility:hidden;pointer-events:none;">
      <option value="">-- Seleccionar cuenta --</option>
      ${cuentaOpts}
    </select>
    <input type="number" class="vf-pago-monto" step="0.01" min="0"
      value="${parseFloat(montoSugerido).toFixed(2)}"
      style="height:34px;text-align:right;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;width:100%;">
    <button type="button" class="btn-mini vf-pago-quitar"
      style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
      <i class="fa-solid fa-xmark"></i>
    </button>
  `;
  div.querySelector('.vf-pago-monto').addEventListener('input', vf_recalcPago);
  div.querySelector('.vf-pago-tipo').addEventListener('change', () => vf_onTipoChange(div));
  div.querySelector('.vf-pago-quitar').addEventListener('click', () => { div.remove(); vf_recalcPago(); });
  document.getElementById('vf-pago-rows').appendChild(div);
}

function vf_recalcPago() {
  const total     = parseFloat(document.getElementById('vf-modal-pago')?.dataset.total || 0);
  let   ingresado = 0;
  document.querySelectorAll('.vf-pago-monto').forEach(inp => ingresado += parseFloat(inp.value || 0));
  ingresado = parseFloat(ingresado.toFixed(2));

  const diferencia = parseFloat((ingresado - total).toFixed(2));
  const fmt = v => '$ ' + Math.abs(v).toLocaleString('es-AR', {minimumFractionDigits:2});

  const elIng = document.getElementById('vf-pago-ingresado');
  const elDif = document.getElementById('vf-pago-diferencia');
  if (elIng) elIng.textContent = '$ ' + ingresado.toLocaleString('es-AR', {minimumFractionDigits:2});
  if (elDif) {
    elDif.textContent  = (diferencia < 0 ? '- ' : '') + fmt(diferencia);
    elDif.style.color  = diferencia < 0 ? '#dc2626' : diferencia > 0 ? '#16a34a' : '#374151';
  }
}

async function vf_pagoConfirmar() {
  const datos = _vf_datosParaGuardar;
  if (!datos) return;

  const pagos = [];
  const tipoLabel = { efectivo:'Efectivo', cuenta_corriente:'Cuenta Corriente', tarjeta:'Tarjeta', cuenta_bancaria:'Cuenta Bancaria' };
  document.querySelectorAll('.vf-pago-row').forEach(row => {
    const categoria  = row.querySelector('.vf-pago-tipo')?.value || 'efectivo';
    const monto      = parseFloat(row.querySelector('.vf-pago-monto').value || 0);
    const cuenta_cod = row.querySelector('.vf-pago-cuenta')?.value || '';
    const forma_pago = tipoLabel[categoria] || categoria;
    pagos.push({ forma_pago, monto, categoria, cuenta_cod });
  });

  if (pagos.length===0){ alert('Ingresá al menos una forma de pago.'); return; }

  const total     = parseFloat(datos.total || 0);
  const ingresado = pagos.reduce((s,p) => s + p.monto, 0);
  if (ingresado < total) {
    if (!confirm(`El total ingresado ($${ingresado.toLocaleString('es-AR',{minimumFractionDigits:2})}) es menor al total de la factura. ¿Guardar igual?`)) return;
  }

  datos.pagos = pagos.map(p => ({ forma_pago: p.forma_pago, monto: p.monto }));

  try {
    const r = await fetch('api_facturas.php?action=guardar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');

    document.getElementById('vf-modal-pago').style.display = 'none';
    _vf_datosParaGuardar = null;

    const fac = d.factura;

    // Registrar asientos según forma de pago (fire & forget)
    vf_routePayments(pagos, datos, fac, d.costo_ars || 0, d.costo_usd || 0);

    // Limpiar y quedar listo para nueva factura
    vf_editId = null;
    vf_items  = [];
    vf_abrirFormulario(null);

    // Mostrar confirmación + alertas de stock
    vf_mostrarConfirmacionGuardado(fac, d.alertas_stock || []);
  } catch(e) { alert('Error: ' + e.message); }
}

function vf_mostrarConfirmacionGuardado(fac, alertas) {
  const fmt2 = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  const numStr = `Factura ${fac.tipo} ${String(fac.numero).padStart(5,'0')}`;

  let stockHtml = '';
  if (alertas.length > 0) {
    const filas = alertas.map(a => {
      const ico  = a.tipo === 'negativo' ? '🔴' : '🟡';
      const txt  = a.tipo === 'negativo'
        ? `Stock negativo: <strong>${fmt2(a.stock)}</strong>`
        : `Bajo mínimo: <strong>${fmt2(a.stock)}</strong> (mín. ${fmt2(a.stock_minimo)})`;
      return `<tr>
        <td style="padding:4px 8px;font-size:.82rem;">${ico} ${a.codigo}</td>
        <td style="padding:4px 8px;font-size:.82rem;">${a.descripcion}</td>
        <td style="padding:4px 8px;font-size:.82rem;color:#dc2626;">${txt}</td>
      </tr>`;
    }).join('');
    stockHtml = `
      <div style="margin-top:12px;padding:10px 12px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;">
        <div style="font-size:.8rem;font-weight:700;color:#c2410c;margin-bottom:6px;">
          ⚠️ Advertencia de Stock
        </div>
        <table style="width:100%;border-collapse:collapse;">${filas}</table>
      </div>`;
  }

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:9100;display:flex;align-items:center;justify-content:center;';
  overlay.innerHTML = `
    <div style="background:#fff;border-radius:12px;max-width:520px;width:90%;padding:24px;box-shadow:0 8px 32px rgba(0,0,0,.25);">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:${alertas.length?'8':'0'}px;">
        <span style="font-size:1.5rem;">✅</span>
        <div>
          <div style="font-weight:700;font-size:1rem;color:#15803d;">${numStr} guardada</div>
          <div style="font-size:.82rem;color:#64748b;">Total: $${fmt2(fac.total)}</div>
        </div>
      </div>
      ${stockHtml}
      <div style="text-align:right;margin-top:16px;">
        <button id="vf-conf-ok" style="padding:7px 24px;background:#1e40af;color:#fff;border:none;border-radius:7px;font-size:.88rem;cursor:pointer;font-weight:600;">Aceptar</button>
      </div>
    </div>`;

  const cerrar = () => document.body.removeChild(overlay);
  overlay.querySelector('#vf-conf-ok').addEventListener('click', cerrar);
  overlay.addEventListener('click', e => { if (e.target === overlay) cerrar(); });
  document.body.appendChild(overlay);
}

async function vf_routePayments(pagos, datos, fac, costo_ars = 0, costo_usd = 0) {
  const fecha    = datos.fecha;
  const ref      = `Fact. ${fac.tipo}${String(fac.numero).padStart(5,'0')}`;
  const cliCod   = datos.cliente_codigo;
  const cliRazon = datos.cliente_razon || '';
  const h        = {'Content-Type':'application/json'};

  // Obtener cotización USD real para convertir costo_usd a pesos
  let cotizUsd = 1;
  if (costo_usd > 0) {
    try {
      const rm = await fetch('api_monedas.php?action=listar');
      const monedas = await rm.json();
      const usdM = monedas.find(m => String(m.Moneda).toUpperCase() === 'USD');
      if (usdM) cotizUsd = parseFloat(usdM.Cotizacion) || 1;
    } catch(_) {}
  }

  // Mapeo categoria → columna de caja
  const colCaja = {
    efectivo:        'efectivo',
    cuenta_corriente:'cuenta_corriente',
    tarjeta:         'tarjetas',
    cuenta_bancaria: 'transferencia',
  };

  let esPrimerPago = true;

  for (const p of pagos) {
    const { forma_pago, monto, categoria, cuenta_cod } = p;
    if (!monto || monto <= 0) continue;

    // 1. Caja
    try {
      const col = colCaja[categoria] || 'efectivo';
      await fetch('api_caja.php?action=guardar', {method:'POST', headers:h, body: JSON.stringify({
        fecha,
        cliente_razon: cliRazon,
        descripcion:   ref,
        efectivo:         col === 'efectivo'         ? monto : 0,
        transferencia:    col === 'transferencia'    ? monto : 0,
        tarjetas:         col === 'tarjetas'         ? monto : 0,
        cuenta_corriente: col === 'cuenta_corriente' ? monto : 0,
        gastos:0, retiros:0,
        importe_usd: esPrimerPago ? costo_usd : 0,
        costo_ars:   esPrimerPago ? costo_ars : 0,
        cotizacion:  esPrimerPago ? cotizUsd  : 1
      })});
      esPrimerPago = false;
    } catch(e) { console.warn('Error caja venta:', e); }

    // 2. Cuenta corriente cliente
    if (categoria === 'cuenta_corriente' && cliCod) {
      try {
        await fetch('api_cc.php?tipo=clientes&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: cliCod, fecha, tipo: 'Factura', comprobante: ref,
          descripcion: cliRazon, moneda: '2', cotizacion: 1,
          debe: monto, haber: 0
        })});
      } catch(e) { console.warn('Error cc clientes:', e); }
    }

    // 3. Cuenta bancaria
    if ((categoria === 'tarjeta' || categoria === 'cuenta_bancaria') && cuenta_cod) {
      try {
        await fetch('api_cc.php?tipo=bancario&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: cuenta_cod, fecha, tipo: 'Depósito', comprobante: ref,
          descripcion: forma_pago, debe: monto, haber: 0
        })});
      } catch(e) { console.warn('Error cc bancario:', e); }
    }
  }
}

async function vf_anular() {
  if (!vf_editId) return;
  if (!confirm('¿Anular esta factura? Esta acción no se puede deshacer.')) return;
  try {
    const r = await fetch('api_facturas.php?action=anular', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ id: vf_editId }),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al anular');
    alert('Factura anulada.');
    renderVentaFacturas(document.getElementById('contenido'));
  } catch(e) { alert('Error: ' + e.message); }
}

// ============================================================
// TOMAR CLIENTE (desde ABM o búsqueda por código)
// ============================================================
async function vf_tomarCliente(c) {
  if (!vf_condIvaCache) {
    try {
      const r = await fetch('api_condiciones.php?action=listar');
      vf_condIvaCache = await r.json();
    } catch(_) {}
  }
  const condItem = vf_condIvaCache?.find(x => String(x.Codigo) === String(c.Condicion_de_Iva));
  const condDesc = condItem?.Descripcion || c.Condicion_de_Iva || '';

  document.getElementById('vf-cli-codigo').value = c.Codigo         || '';
  document.getElementById('vf-cli-razon').value  = c.Razon_Social   || '';
  document.getElementById('vf-cli-cuit').value   = c.Numero_de_Cuit || '';
  document.getElementById('vf-cli-iva').value    = condDesc;
  document.getElementById('vf-cli-dir').value    = c.Direccion      || '';
  const modal = document.getElementById('vf-modal-cli');
  if (modal) modal.style.display = 'none';

  // Setear tipo A/B/C según condición de IVA del cliente
  if (!vf_editId) {
    const tipo = vf_tipoSegunCliente(condDesc);
    document.querySelectorAll('.vf-tipo-btn').forEach(b =>
      b.classList.toggle('activo', b.dataset.tipo === tipo)
    );
    vf_fetchNumero(tipo);
  }

  // Consultar trabajos terminados de este cliente
  vf_cargarTrabajosTerminados(c.Codigo || '');
}

// ============================================================
// PANEL DE TRABAJOS TERMINADOS
// ============================================================
async function vf_cargarTrabajosTerminados(clienteCod) {
  const panel = document.getElementById('vf-panel-trabajos');
  if (!panel) return;
  if (!clienteCod) { panel.style.display = 'none'; return; }

  try {
    const r = await fetch(`api_ingreso.php?action=listar_terminados_cliente&cliente=${encodeURIComponent(clienteCod)}`);
    const lista = await r.json();
    if (!lista.length) { panel.style.display = 'none'; return; }

    const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
    const fmtFecha = f => f ? f.split('-').reverse().join('/') : '';

    panel.innerHTML = `
      <div id="vf-trab-header" style="display:flex;align-items:center;justify-content:space-between;
           padding:7px 12px;background:#eff6ff;border-radius:8px 8px 0 0;border:1px solid #bfdbfe;
           cursor:pointer;user-select:none;">
        <span style="font-weight:700;color:#1e40af;font-size:.85rem;">
          <i class="fa-solid fa-wrench" style="margin-right:5px;"></i>
          Trabajos terminados — marcá para incluir en la factura
        </span>
        <i id="vf-trab-chevron" class="fa-solid fa-chevron-up" style="color:#1e40af;font-size:.75rem;transition:transform .2s;"></i>
      </div>
      <div id="vf-trab-body" style="border:1px solid #bfdbfe;border-top:none;border-radius:0 0 8px 8px;
           overflow:auto;max-height:190px;">
        <table style="width:100%;border-collapse:collapse;font-size:.82rem;">
          <thead style="background:#dbeafe;position:sticky;top:0;">
            <tr>
              <th style="padding:5px 8px;width:36px;"></th>
              <th style="padding:5px 8px;text-align:left;">Remito</th>
              <th style="padding:5px 8px;text-align:left;">Fecha</th>
              <th style="padding:5px 8px;text-align:left;">Equipo</th>
              <th style="padding:5px 8px;text-align:left;">Falla</th>
              <th style="padding:5px 8px;text-align:right;">Presupuesto</th>
            </tr>
          </thead>
          <tbody id="vf-trab-tbody"></tbody>
        </table>
      </div>
    `;

    // Toggle colapsar/expandir
    document.getElementById('vf-trab-header').onclick = () => {
      const body    = document.getElementById('vf-trab-body');
      const chevron = document.getElementById('vf-trab-chevron');
      const cerrado = body.style.display === 'none';
      body.style.display    = cerrado ? '' : 'none';
      chevron.style.transform = cerrado ? '' : 'rotate(180deg)';
    };

    const tbody = panel.querySelector('#vf-trab-tbody');
    lista.forEach(t => {
      const suc     = String(t.Sucursal || 1).padStart(2,'0');
      const aci     = String(t.Aciento  || 0).padStart(5,'0');
      const equipo  = [t.TipoNombre, t.MarcaNombre, t.Modelo].filter(Boolean).join(' ');
      const presup  = parseFloat(t.Presupuesto || 0);
      const desc    = equipo + (t.Falla_Reportada ? ' - ' + t.Falla_Reportada : '');

      const tr = document.createElement('tr');
      tr.style.cursor = 'pointer';
      tr.innerHTML = `
        <td style="padding:6px 8px;text-align:center;">
          <input type="checkbox" class="vf-trab-chk" data-sync="${t.Contador}" style="width:16px;height:16px;cursor:pointer;">
        </td>
        <td style="padding:6px 8px;font-weight:600;white-space:nowrap;">${suc}-${aci}</td>
        <td style="padding:6px 8px;white-space:nowrap;">${fmtFecha(t.Fecha)}</td>
        <td style="padding:6px 8px;">${vf_esc(equipo)}</td>
        <td style="padding:6px 8px;font-size:.8rem;color:#6b7280;max-width:200px;
            white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
            title="${vf_escAttr(t.Falla_Reportada||'')}">${vf_esc((t.Falla_Reportada||'').substring(0,60))}</td>
        <td style="padding:6px 8px;text-align:right;font-weight:600;color:#1e40af;">
          ${presup > 0 ? '$ ' + fmt(presup) : '<span style="color:#94a3b8">—</span>'}
        </td>
      `;

      const chk = tr.querySelector('.vf-trab-chk');
      if (vf_items.some(it => it.contador_ingreso === t.Contador)) {
        chk.checked = true;
        tr.style.background = '#dcfce7';
      }
      tr.onclick = e => { if (e.target !== chk) chk.click(); };

      chk.addEventListener('change', async () => {
        if (chk.checked) {
          tr.style.background = '#dcfce7';
          chk.disabled = true;

          // Traer repuestos del remito
          let reps = [];
          try {
            const rr = await fetch(`api_ingreso.php?action=listar_repuestos&contador=${t.Contador}`);
            reps = await rr.json();
          } catch(_) {}

          // Calcular total de repuestos (precio venta × cantidad)
          let totalReps = 0;
          reps.forEach(r => {
            totalReps += parseFloat(r.precio_venta || 0) * parseFloat(r.cantidad || 1);
          });
          totalReps = parseFloat(totalReps.toFixed(2));

          // Ítem de servicio = presupuesto - total repuestos (mínimo 0)
          const precioServicio = parseFloat(Math.max(0, presup - totalReps).toFixed(2));

          // Agregar ítem de mano de obra/servicio
          vf_items.push({
            codigo: '', descripcion: 'Serv. Tec. - ' + desc,
            cantidad: 1, precio_unitario: precioServicio,
            descuento_pct: 0, subtotal: precioServicio,
            impuesto_pct: 21, contador_ingreso: t.Contador,
          });

          // Agregar un ítem por cada repuesto
          reps.forEach(r => {
            const pu  = parseFloat(r.precio_venta || 0);
            const qty = parseFloat(r.cantidad || 1);
            const sub = parseFloat((pu * qty).toFixed(2));
            vf_items.push({
              codigo: r.articulo_codigo || '', descripcion: r.descripcion || '',
              cantidad: qty, precio_unitario: pu,
              descuento_pct: 0, subtotal: sub,
              impuesto_pct: parseFloat(r.impuesto_pct || 21),
              contador_ingreso: t.Contador,
            });
          });

          chk.disabled = false;

          try {
            await fetch('api_ingreso.php?action=registrar_cobro', {
              method: 'POST', headers: {'Content-Type':'application/json'},
              body: JSON.stringify({ contadores: [t.Contador] }),
            });
          } catch(_) {}
        } else {
          // Quitar TODOS los ítems de este remito
          vf_items = vf_items.filter(it => it.contador_ingreso !== t.Contador);
          tr.style.background = '';
          try {
            await fetch('api_ingreso.php?action=revertir_cobro', {
              method: 'POST', headers: {'Content-Type':'application/json'},
              body: JSON.stringify({ contadores: [t.Contador] }),
            });
          } catch(_) {}
        }
        vf_renderItems();
        vf_recalcTotales();
      });

      tbody.appendChild(tr);
    });

    panel.style.display = 'block';
  } catch(e) {
    panel.style.display = 'none';
  }
}

function vf_escAttr(s) {
  return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function vf_esc(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function vf_marcarCampoInvalido(id, invalido) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.borderColor = invalido ? '#ef4444' : '';
  el.style.background  = invalido ? '#fef2f2' : '';
}

async function vf_buscarClientePorCodigo(cod) {
  if (!vf_clientesCache) {
    try {
      const r = await fetch('api_clientes.php?action=listar');
      vf_clientesCache = await r.json();
    } catch(_) { return; }
  }
  const c = vf_clientesCache.find(x => String(x.Codigo).toLowerCase() === cod.toLowerCase());
  if (c) { vf_marcarCampoInvalido('vf-cli-codigo', false); await vf_tomarCliente(c); }
}

// ============================================================
// MODAL ARTÍCULOS
// ============================================================
async function vf_abrirModalArticulos() {
  if (!vf_artCache) {
    try {
      const r = await fetch('api_articulos.php?action=listar');
      vf_artCache = await r.json();
    } catch(e) { alert('Error cargando artículos'); return; }
  }
  document.getElementById('vf-modal-art').style.display = 'flex';
  document.getElementById('vf-modal-art-buscar').value  = '';
  vf_filtrarModalArticulos();
  document.getElementById('vf-modal-art-buscar').focus();
}

function vf_filtrarModalArticulos() {
  const q     = document.getElementById('vf-modal-art-buscar').value.toLowerCase();
  const tbody = document.getElementById('vf-modal-art-tbody');
  if (!tbody || !vf_artCache) return;
  tbody.innerHTML = '';
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  vf_artCache.forEach(a => {
    const str = `${a.Codigo_Unico} ${a.Descripcion}`.toLowerCase();
    if (q && !str.includes(q)) return;
    const tr = document.createElement('tr');
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td style="padding:5px 8px">${a.Codigo_Unico||''}</td>
      <td style="padding:5px 8px">${a.Descripcion||''}</td>
      <td style="padding:5px 8px;text-align:right">${fmt(a.Precio_Final)}</td>
      <td style="padding:5px 8px;text-align:right">${fmt(a.Stock)}</td>
    `;
    tr.addEventListener('mouseenter', () => tr.style.background = '#eff6ff');
    tr.addEventListener('mouseleave', () => tr.style.background = '');
    tr.onclick = () => vf_tomarArticulo(a);
    tbody.appendChild(tr);
  });
}

function vf_tomarArticulo(a) {
  document.getElementById('vf-in-cod').value  = a.Codigo_Unico || '';
  document.getElementById('vf-in-desc').value = a.Descripcion  || '';
  document.getElementById('vf-in-pu').value   = parseFloat(a.Precio_Final || 0).toFixed(2);
  document.getElementById('vf-in-cant').value = '1';
  document.getElementById('vf-in-dsc').value  = '0';
  document.getElementById('vf-in-iva').value  = parseFloat(a.Impuesto || 0).toFixed(2);
  vf_calcInputSub();
  document.getElementById('vf-modal-art').style.display = 'none';
  document.getElementById('vf-in-cant').focus();
  document.getElementById('vf-in-cant').select();
}

async function vf_buscarArticuloPorCodigo(cod) {
  if (!vf_artCache) {
    try {
      const r = await fetch('api_articulos.php?action=listar');
      vf_artCache = await r.json();
    } catch(_) { return; }
  }
  const a = vf_artCache.find(x => String(x.Codigo_Unico).toLowerCase() === cod.toLowerCase());
  if (a) {
    vf_marcarCampoInvalido('vf-in-cod', false);
    document.getElementById('vf-in-desc').value = a.Descripcion || '';
    document.getElementById('vf-in-pu').value   = parseFloat(a.Precio_Final || 0).toFixed(2);
    document.getElementById('vf-in-iva').value  = parseFloat(a.Impuesto || 0).toFixed(2);
    vf_calcInputSub();
  }
}
