// venta_ncredito.js
let vnc_items             = [];
let vnc_editId            = null;
let vnc_artCache          = null;
let vnc_clientesCache     = null;
let vnc_formasPagoCache   = null;
let vnc_cuentasBanCache   = null;
let _vnc_datosParaGuardar = null;

function renderVentaNCredito(contenedor) {
  if (window.ingresoClienteSeleccionado && window._vncEstadoGuardado !== undefined) {
    const cli   = window.ingresoClienteSeleccionado;
    const state = window._vncEstadoGuardado;
    window.ingresoClienteSeleccionado = null;
    window._vncEstadoGuardado = undefined;
    vnc_editId = state.editId;
    vnc_items  = state.items;
    vnc_abrirFormulario(state.editId, state, cli);
    return;
  }
  vnc_abrirFormulario(null);
}

function vnc_irABMClientes() {
  window._vncEstadoGuardado = {
    editId:   vnc_editId,
    items:    JSON.parse(JSON.stringify(vnc_items)),
    tipo:     document.querySelector('.vnc-tipo-btn.activo')?.dataset.tipo || 'B',
    numero:   document.getElementById('vnc-numero')?.value   || '',
    fecha:    document.getElementById('vnc-fecha')?.value    || '',
    condpago: document.getElementById('vnc-condpago')?.value || '',
    cliCod:   document.getElementById('vnc-cli-codigo')?.value || '',
    cliRazon: document.getElementById('vnc-cli-razon')?.value  || '',
    cliCuit:  document.getElementById('vnc-cli-cuit')?.value   || '',
    cliIva:   document.getElementById('vnc-cli-iva')?.value    || '',
    cliDir:   document.getElementById('vnc-cli-dir')?.value    || '',
    obs:      document.getElementById('vnc-observacion')?.value || '',
  };
  window.modoSeleccionCliente        = true;
  window.modoSeleccionClienteRetorno = 'venta_ncredito';
  window.cargarSeccion('abm_clientes');
}

// ============================================================
// LISTADO
// ============================================================
function vnc_mostrarLista(contenedor) {
  contenedor = contenedor || document.getElementById('contenido');
  vnc_editId = null;
  vnc_items  = [];
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <button id="vnc-btn-nuevo" class="btn primario btn-sm">
          <i class="fa-solid fa-plus"></i> Nueva N. Crédito
        </button>
        <input type="text" id="vnc-buscar" class="abm-buscar" placeholder="Buscar por N°, cliente..." style="width:240px;margin:0;">
      </div>
      <div class="abm-tabla-scroll">
        <table id="vnc-tabla" style="min-width:720px;">
          <thead>
            <tr>
              <th style="width:90px;">Tipo</th>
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
  document.getElementById('vnc-btn-nuevo').onclick = () => vnc_abrirFormulario(null);
  document.getElementById('vnc-buscar').addEventListener('input', vnc_renderTabla);
  vnc_cargarLista();
}

let _vnc_lista = [];
async function vnc_cargarLista() {
  try {
    const r = await fetch('api_facturas.php?action=listar&tipo_doc=ncredito');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    _vnc_lista = await r.json();
    vnc_renderTabla();
  } catch(e) { alert('Error al cargar N. Crédito: ' + e.message); }
}

function vnc_renderTabla() {
  const tbody = document.querySelector('#vnc-tabla tbody');
  if (!tbody) return;
  const q   = (document.getElementById('vnc-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  tbody.innerHTML = '';
  _vnc_lista.forEach(f => {
    if (q && !`${f.tipo}${f.numero} ${f.cliente_razon||''}`.toLowerCase().includes(q)) return;
    const activa = f.estado !== 'anulada';
    const tr = document.createElement('tr');
    if (!activa) tr.style.opacity = '0.55';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td><span style="font-size:.75rem;padding:2px 8px;border-radius:10px;font-weight:600;
        background:#fef3c7;color:#b45309;">N.Créd. ${f.tipo}</span></td>
      <td style="text-align:right;font-weight:600;">${String(f.numero).padStart(5,'0')}</td>
      <td>${f.fecha||''}</td>
      <td>${f.cliente_razon||''}</td>
      <td style="text-align:right;">${fmt(f.neto)}</td>
      <td style="text-align:right;">${fmt(f.iva_monto)}</td>
      <td style="text-align:right;font-weight:600;">${fmt(f.total)}</td>
      <td style="text-align:center;">
        <span style="font-size:.7rem;padding:2px 7px;border-radius:10px;
          background:${activa?'#dcfce7':'#fee2e2'};color:${activa?'#15803d':'#dc2626'}">
          ${activa?'Activa':'Anulada'}</span>
      </td>
      <td><button class="btn-mini vnc-abrir" data-id="${f.id}"><i class="fa-solid fa-folder-open"></i></button></td>
    `;
    tr.querySelector('.vnc-abrir').onclick = e => { e.stopPropagation(); vnc_abrirFormulario(f.id); };
    tr.ondblclick = () => vnc_abrirFormulario(f.id);
    tbody.appendChild(tr);
  });
  if (!tbody.children.length)
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:24px;">Sin comprobantes</td></tr>`;
}

// ============================================================
// FORMULARIO
// ============================================================
async function vnc_abrirFormulario(id, preState = null, cliRetorno = null) {
  const contenedor = document.getElementById('contenido');
  vnc_editId = id;
  if (!preState) vnc_items = [];

  const hoy = new Date().toISOString().slice(0,10);

  contenedor.innerHTML = `
    <div class="card vf-card">
      <div class="abm-header">
        <div style="display:flex;gap:6px;align-items:center;">
          <button id="vnc-btn-guardar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Guardar
          </button>
          <button id="vnc-btn-anular" class="btn peligro btn-sm" ${!id?'style="display:none"':''}>
            <i class="fa-solid fa-ban"></i> Anular
          </button>
          <button id="vnc-btn-listado" class="btn btn-sm">
            <i class="fa-solid fa-list"></i> Listado
          </button>
        </div>
      </div>

      <div class="vf-fila vf-cabecera">
        <div class="vf-tipo-group">
          <div class="vf-field-lbl">Tipo</div>
          <div class="vf-tipo-btns">
            <button type="button" class="vnc-tipo-btn vf-tipo-btn" data-tipo="A">A</button>
            <button type="button" class="vnc-tipo-btn vf-tipo-btn activo" data-tipo="B">B</button>
            <button type="button" class="vnc-tipo-btn vf-tipo-btn" data-tipo="C">C</button>
          </div>
        </div>
        <div class="vf-field" style="width:145px">
          <label>N° N. Crédito</label>
          <input id="vnc-numero" type="text" readonly placeholder="Auto"
            style="background:#f1f5f9;font-weight:700;color:#b45309;letter-spacing:.05em">
        </div>
        <div class="vf-field" style="width:155px">
          <label>Fecha</label>
          <input id="vnc-fecha" type="date" value="${hoy}">
        </div>
        <div class="vf-field" style="flex:1">
          <label>Condición de Pago</label>
          <input id="vnc-condpago" type="text" maxlength="30" placeholder="Contado">
        </div>
      </div>

      <div class="vf-fila vf-cliente-row">
        <div class="vf-field">
          <label>Cliente</label>
          <div class="vf-input-btn-group">
            <input id="vnc-cli-codigo" type="text" maxlength="25" placeholder="Código" style="width:90px">
            <button type="button" id="vnc-btn-cli" class="btn secundario btn-sm">
              <i class="fa-solid fa-magnifying-glass"></i>
            </button>
          </div>
        </div>
        <div class="vf-field" style="flex:2;min-width:160px">
          <label>Razón Social</label>
          <input id="vnc-cli-razon" type="text" maxlength="70" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="width:155px">
          <label>CUIT</label>
          <input id="vnc-cli-cuit" type="text" maxlength="20" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="width:170px">
          <label>Condición IVA</label>
          <input id="vnc-cli-iva" type="text" maxlength="30" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="flex:2;min-width:140px">
          <label>Dirección</label>
          <input id="vnc-cli-dir" type="text" maxlength="100" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
      </div>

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
            <tbody id="vnc-items-tbody"></tbody>
            <tfoot>
              <tr class="vf-input-row">
                <td>
                  <div class="vf-input-btn-group">
                    <input id="vnc-in-cod" type="text" placeholder="Código" style="flex:1">
                    <button type="button" id="vnc-btn-art" class="btn secundario btn-sm">
                      <i class="fa-solid fa-magnifying-glass"></i>
                    </button>
                  </div>
                </td>
                <td><input id="vnc-in-desc" type="text" placeholder="Descripción" style="width:100%"></td>
                <td><input id="vnc-in-cant" type="number" value="1" min="0.001" step="any" style="width:100%;text-align:right"></td>
                <td><input id="vnc-in-pu"   type="number" value="0" step="0.01" style="width:100%;text-align:right"></td>
                <td><input id="vnc-in-dsc"  type="number" value="0" min="0" max="100" step="0.01" style="width:100%;text-align:right"></td>
                <td><input id="vnc-in-iva"  type="number" value="21" min="0" max="100" step="0.01" style="width:100%;text-align:right"></td>
                <td style="text-align:right;font-weight:600;padding-right:8px" id="vnc-in-sub">0,00</td>
                <td style="text-align:center">
                  <button type="button" id="vnc-btn-add-item" class="btn-mini"
                    style="background:#22c55e;color:#fff;border-color:#16a34a">
                    <i class="fa-solid fa-plus"></i>
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div class="vf-footer">
        <div style="flex:1">
          <div class="vf-field-lbl">Observación</div>
          <input id="vnc-observacion" type="text" maxlength="200" style="width:100%;margin-top:3px">
        </div>
        <div class="vf-totales">
          <div class="vf-total-row"><span>Neto:</span><span id="vnc-neto-val">$ 0,00</span></div>
          <div class="vf-total-row"><span>IVA:</span><span id="vnc-iva-val">$ 0,00</span></div>
          <div class="vf-total-row vf-total-final"><span>Total:</span><span id="vnc-total-val">$ 0,00</span></div>
        </div>
      </div>
    </div>

    <!-- MODAL FORMAS DE DEVOLUCIÓN -->
    <div id="vnc-modal-pago" class="modal-overlay" style="display:none">
      <div class="modal-box" style="width:620px">
        <div class="modal-header">
          <span>Formas de Devolución</span>
          <button class="btn-modal-close" id="vnc-modal-pago-cerrar">&times;</button>
        </div>
        <div style="padding:16px 16px 8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;
               padding:12px 16px;background:#fef3c7;border-radius:8px;border:1px solid #fde68a;margin-bottom:16px;">
            <span style="font-weight:600;color:#b45309;">Total a devolver:</span>
            <span id="vnc-pago-total-lbl" style="font-size:1.2rem;font-weight:700;color:#b45309;">$ 0,00</span>
          </div>
          <div id="vnc-pago-rows" style="display:flex;flex-direction:column;gap:8px;min-height:34px;"></div>
          <button type="button" id="vnc-pago-agregar" class="btn secundario btn-sm" style="margin-top:10px;">
            <i class="fa-solid fa-plus"></i> Agregar forma
          </button>
          <div style="margin-top:14px;padding:10px 14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;font-size:.9rem;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span style="color:#64748b;">Total ingresado:</span>
              <span id="vnc-pago-ingresado" style="font-weight:600;">$ 0,00</span>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:#64748b;">Diferencia:</span>
              <span id="vnc-pago-diferencia" style="font-weight:600;">$ 0,00</span>
            </div>
          </div>
        </div>
        <div style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid #e2e8f0;margin-top:8px;">
          <button type="button" id="vnc-pago-cancelar" class="btn btn-sm">Cancelar</button>
          <button type="button" id="vnc-pago-confirmar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Confirmar y Guardar
          </button>
        </div>
      </div>
    </div>

    <!-- MODAL ARTÍCULOS -->
    <div id="vnc-modal-art" class="modal-overlay" style="display:none">
      <div class="modal-box" style="width:720px">
        <div class="modal-header">
          <span>Seleccionar Artículo</span>
          <button class="btn-modal-close" id="vnc-modal-art-cerrar">&times;</button>
        </div>
        <input type="text" id="vnc-modal-art-buscar" class="abm-buscar" placeholder="Buscar...">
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
            <tbody id="vnc-modal-art-tbody"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  vnc_wireFormulario(id, preState, cliRetorno);
}

// ============================================================
// WIRING
// ============================================================
function vnc_wireFormulario(id, preState, cliRetorno) {
  document.querySelectorAll('.vnc-tipo-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      document.querySelectorAll('.vnc-tipo-btn').forEach(b => b.classList.remove('activo'));
      btn.classList.add('activo');
      if (!id) await vnc_fetchNumero(btn.dataset.tipo);
    });
  });

  ['vnc-in-cant','vnc-in-pu','vnc-in-dsc'].forEach(fid =>
    document.getElementById(fid)?.addEventListener('input', vnc_calcInputSub)
  );
  document.getElementById('vnc-in-dsc').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); vnc_addItem(); }
  });
  document.getElementById('vnc-btn-add-item').onclick = vnc_addItem;

  const inpArt = document.getElementById('vnc-in-cod');
  inpArt.addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cod = inpArt.value.trim();
    if (!cod) return;
    if (!vnc_artCache) {
      try { const r = await fetch('api_articulos.php?action=listar'); vnc_artCache = await r.json(); }
      catch(_) { return; }
    }
    const a = vnc_artCache.find(x => String(x.Codigo_Unico).toLowerCase() === cod.toLowerCase());
    if (a) { vnc_marcarInvalido('vnc-in-cod', false); vnc_tomarArticulo(a); }
    else   { vnc_marcarInvalido('vnc-in-cod', true); }
  });
  inpArt.addEventListener('input', () => vnc_marcarInvalido('vnc-in-cod', false));

  document.getElementById('vnc-btn-cli').onclick = vnc_irABMClientes;
  const inpCli = document.getElementById('vnc-cli-codigo');
  inpCli.addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cod = inpCli.value.trim();
    if (!cod) return;
    if (!vnc_clientesCache) {
      try { const r = await fetch('api_clientes.php?action=listar'); vnc_clientesCache = await r.json(); }
      catch(_) { return; }
    }
    const c = vnc_clientesCache.find(x => String(x.Codigo).toLowerCase() === cod.toLowerCase());
    if (c) { vnc_marcarInvalido('vnc-cli-codigo', false); vnc_tomarCliente(c); }
    else   { vnc_marcarInvalido('vnc-cli-codigo', true); }
  });
  inpCli.addEventListener('input', () => vnc_marcarInvalido('vnc-cli-codigo', false));

  document.getElementById('vnc-btn-art').onclick = vnc_abrirModalArticulos;
  document.getElementById('vnc-btn-guardar').onclick = vnc_guardar;
  document.getElementById('vnc-btn-listado').onclick  = () => vnc_mostrarLista();
  document.getElementById('vnc-btn-anular').onclick   = vnc_anular;

  document.getElementById('vnc-modal-art-cerrar').onclick = () =>
    document.getElementById('vnc-modal-art').style.display = 'none';
  document.getElementById('vnc-modal-art-buscar').addEventListener('input', vnc_filtrarModalArticulos);

  const _cerrar = () => {
    document.getElementById('vnc-modal-pago').style.display = 'none';
    _vnc_datosParaGuardar = null;
  };
  document.getElementById('vnc-modal-pago-cerrar').onclick = _cerrar;
  document.getElementById('vnc-pago-cancelar').onclick     = _cerrar;
  document.getElementById('vnc-pago-agregar').onclick      = () => vnc_agregarFilaPago();
  document.getElementById('vnc-pago-confirmar').onclick    = vnc_pagoConfirmar;
  document.addEventListener('keydown', function vncEsc(e) {
    if (e.key === 'Escape') {
      const ma = document.getElementById('vnc-modal-art');  if (ma) ma.style.display = 'none';
      const mp = document.getElementById('vnc-modal-pago'); if (mp) mp.style.display = 'none';
    }
  });

  if (preState) {
    vnc_restaurarEstado(preState, cliRetorno);
  } else if (id) {
    vnc_cargarComprobante(id);
  } else {
    vnc_fetchNumero('B');
  }
}

async function vnc_restaurarEstado(state, cli) {
  document.querySelectorAll('.vnc-tipo-btn').forEach(b =>
    b.classList.toggle('activo', b.dataset.tipo === state.tipo)
  );
  document.getElementById('vnc-numero').value      = state.numero    || '';
  document.getElementById('vnc-fecha').value       = state.fecha     || '';
  document.getElementById('vnc-condpago').value    = state.condpago  || '';
  document.getElementById('vnc-observacion').value = state.obs       || '';
  if (cli) {
    vnc_tomarCliente(cli);
  } else {
    document.getElementById('vnc-cli-codigo').value = state.cliCod   || '';
    document.getElementById('vnc-cli-razon').value  = state.cliRazon || '';
    document.getElementById('vnc-cli-cuit').value   = state.cliCuit  || '';
    document.getElementById('vnc-cli-iva').value    = state.cliIva   || '';
    document.getElementById('vnc-cli-dir').value    = state.cliDir   || '';
  }
  vnc_renderItems();
  vnc_recalcTotales();
}

// ============================================================
// NÚMERO / ITEMS / TOTALES
// ============================================================
async function vnc_fetchNumero(tipo) {
  try {
    const r = await fetch(`api_facturas.php?action=siguiente_numero&tipo=${tipo}&tipo_doc=ncredito`);
    const d = await r.json();
    const el = document.getElementById('vnc-numero');
    if (el) el.value = String(d.siguiente || 1).padStart(5,'0');
  } catch(_) {}
}

function vnc_calcInputSub() {
  const cant = parseFloat(document.getElementById('vnc-in-cant')?.value || 0);
  const pu   = parseFloat(document.getElementById('vnc-in-pu')?.value   || 0);
  const dp   = parseFloat(document.getElementById('vnc-in-dsc')?.value  || 0);
  const el   = document.getElementById('vnc-in-sub');
  if (el) el.textContent = (cant * pu * (1 - dp / 100)).toLocaleString('es-AR',{minimumFractionDigits:2});
}

function vnc_addItem() {
  const desc = document.getElementById('vnc-in-desc').value.trim();
  if (!desc) { document.getElementById('vnc-in-desc').focus(); return; }
  const cant = parseFloat(document.getElementById('vnc-in-cant').value || 1);
  const pu   = parseFloat(document.getElementById('vnc-in-pu').value   || 0);
  const dp   = parseFloat(document.getElementById('vnc-in-dsc').value  || 0);
  vnc_items.push({
    codigo: document.getElementById('vnc-in-cod').value.trim(),
    descripcion: desc, cantidad: cant, precio_unitario: pu,
    descuento_pct: dp, subtotal: parseFloat((cant * pu * (1 - dp/100)).toFixed(2)),
    impuesto_pct: parseFloat(document.getElementById('vnc-in-iva').value || 0),
  });
  ['vnc-in-cod','vnc-in-desc'].forEach(fid => { const el = document.getElementById(fid); if(el) el.value=''; });
  document.getElementById('vnc-in-cant').value = '1';
  document.getElementById('vnc-in-pu').value   = '0';
  document.getElementById('vnc-in-dsc').value  = '0';
  document.getElementById('vnc-in-iva').value  = '21';
  document.getElementById('vnc-in-sub').textContent = '0,00';
  document.getElementById('vnc-in-cod').focus();
  vnc_renderItems();
  vnc_recalcTotales();
}

function vnc_renderItems() {
  const tbody = document.getElementById('vnc-items-tbody');
  if (!tbody) return;
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  tbody.innerHTML = '';
  vnc_items.forEach((it, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${it.codigo||''}</td><td>${it.descripcion}</td>
      <td style="text-align:right">${fmt(it.cantidad)}</td>
      <td style="text-align:right">${fmt(it.precio_unitario)}</td>
      <td style="text-align:right">${fmt(it.descuento_pct)}</td>
      <td style="text-align:right">${parseFloat(it.impuesto_pct||0)}</td>
      <td style="text-align:right;font-weight:600">${fmt(it.subtotal)}</td>
      <td style="text-align:center">
        <button class="btn-mini vnc-del" data-idx="${idx}"
          style="background:#fee2e2;color:#dc2626;border-color:#fca5a5">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </td>`;
    tr.querySelector('.vnc-del').onclick = e => {
      vnc_items.splice(parseInt(e.currentTarget.dataset.idx), 1);
      vnc_renderItems(); vnc_recalcTotales();
    };
    tbody.appendChild(tr);
  });
}

function vnc_recalcTotales() {
  let neto = 0, iva = 0, total = 0;
  vnc_items.forEach(it => {
    const sub = parseFloat(it.subtotal || 0);
    const fac = 1 + (parseFloat(it.impuesto_pct || 0) / 100);
    const n   = fac > 0 ? sub / fac : sub;
    neto += n; iva += sub - n; total += sub;
  });
  const fmt = v => '$ ' + v.toLocaleString('es-AR',{minimumFractionDigits:2});
  const n = document.getElementById('vnc-neto-val');  if(n) n.textContent = fmt(neto);
  const i = document.getElementById('vnc-iva-val');   if(i) i.textContent = fmt(iva);
  const t = document.getElementById('vnc-total-val'); if(t) t.textContent = fmt(total);
}

// ============================================================
// CARGAR EXISTENTE
// ============================================================
async function vnc_cargarComprobante(id) {
  try {
    const r = await fetch(`api_facturas.php?action=obtener&id=${id}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = await r.json();
    document.querySelectorAll('.vnc-tipo-btn').forEach(b =>
      b.classList.toggle('activo', b.dataset.tipo === f.tipo)
    );
    document.getElementById('vnc-numero').value      = String(f.numero).padStart(5,'0');
    document.getElementById('vnc-fecha').value       = f.fecha || '';
    document.getElementById('vnc-condpago').value    = f.condicion_pago || '';
    document.getElementById('vnc-cli-codigo').value  = f.cliente_codigo || '';
    document.getElementById('vnc-cli-razon').value   = f.cliente_razon  || '';
    document.getElementById('vnc-cli-cuit').value    = f.cliente_cuit   || '';
    document.getElementById('vnc-cli-iva').value     = f.cliente_iva    || '';
    document.getElementById('vnc-cli-dir').value     = f.cliente_dir    || '';
    document.getElementById('vnc-observacion').value = f.observacion    || '';
    vnc_items = (f.items||[]).map(it => ({
      codigo: it.codigo||'', descripcion: it.descripcion||'',
      cantidad: parseFloat(it.cantidad), precio_unitario: parseFloat(it.precio_unitario),
      descuento_pct: parseFloat(it.descuento_pct), subtotal: parseFloat(it.subtotal),
      impuesto_pct: parseFloat(it.impuesto_pct||0),
    }));
    vnc_renderItems();
    vnc_recalcTotales();
    if (f.estado === 'anulada') {
      document.querySelectorAll('.vf-card input,.vf-card select,.vf-card textarea').forEach(el => el.disabled = true);
      document.getElementById('vnc-btn-guardar').disabled = true;
      document.getElementById('vnc-btn-anular').disabled  = true;
    }
  } catch(e) { alert('Error al cargar comprobante: ' + e.message); }
}

// ============================================================
// GUARDAR
// ============================================================
async function vnc_guardar() {
  const tipo  = document.querySelector('.vnc-tipo-btn.activo')?.dataset.tipo || 'B';
  const fecha = document.getElementById('vnc-fecha').value;
  if (!fecha)               { alert('Ingrese la fecha.'); return; }
  if (vnc_items.length===0) { alert('Agregue al menos un artículo.'); return; }

  let _neto = 0, _iva = 0, _total = 0;
  vnc_items.forEach(it => {
    const sub = parseFloat(it.subtotal||0);
    const fac = 1 + (parseFloat(it.impuesto_pct||0)/100);
    const n   = fac > 0 ? sub/fac : sub;
    _neto += n; _iva += sub-n; _total += sub;
  });

  const datos = {
    id:             vnc_editId || undefined,
    tipo_doc:       'ncredito', tipo, fecha,
    cliente_codigo: document.getElementById('vnc-cli-codigo').value.trim(),
    cliente_razon:  document.getElementById('vnc-cli-razon').value.trim(),
    cliente_cuit:   document.getElementById('vnc-cli-cuit').value.trim(),
    cliente_iva:    document.getElementById('vnc-cli-iva').value.trim(),
    cliente_dir:    document.getElementById('vnc-cli-dir').value.trim(),
    condicion_pago: document.getElementById('vnc-condpago').value.trim(),
    neto: parseFloat(_neto.toFixed(2)),
    iva_pct: 0, iva_monto: parseFloat(_iva.toFixed(2)),
    total: parseFloat(_total.toFixed(2)),
    observacion: document.getElementById('vnc-observacion').value.trim(),
    estado: 'activa', items: vnc_items,
  };

  await vnc_abrirModalPago(datos.total, datos);
}

async function vnc_abrirModalPago(total, datos) {
  _vnc_datosParaGuardar = datos;
  if (!vnc_formasPagoCache) {
    try { const r = await fetch('api_tablas.php?tipo=formas_pago'); vnc_formasPagoCache = await r.json(); }
    catch(_) { vnc_formasPagoCache = []; }
  }
  if (!vnc_cuentasBanCache) {
    try { const r = await fetch('api_cuentas_bancarias.php?action=listar'); vnc_cuentasBanCache = await r.json(); }
    catch(_) { vnc_cuentasBanCache = []; }
  }
  const modal = document.getElementById('vnc-modal-pago');
  modal.dataset.total = total;
  document.getElementById('vnc-pago-total-lbl').textContent =
    '$ ' + parseFloat(total||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  document.getElementById('vnc-pago-rows').innerHTML = '';
  vnc_agregarFilaPago(total);
  vnc_recalcPago();
  modal.style.display = 'flex';
}

function vnc_agregarFilaPago(montoSugerido) {
  const modal = document.getElementById('vnc-modal-pago');
  const total = parseFloat(modal?.dataset.total || 0);
  if (montoSugerido === undefined) {
    let ing = 0;
    document.querySelectorAll('.vnc-pago-monto').forEach(inp => ing += parseFloat(inp.value||0));
    montoSugerido = Math.max(0, parseFloat((total - ing).toFixed(2)));
  }
  const cuentaOpts = (vnc_cuentasBanCache||[]).map(c =>
    `<option value="${c.Codigo}">${c.Banco}${c.Tipo?' - '+c.Tipo:''}${c.Numero_Cuenta?' · '+c.Numero_Cuenta:''}</option>`
  ).join('');
  const div = document.createElement('div');
  div.style.cssText = 'display:grid;grid-template-columns:155px 1fr 130px 32px;gap:8px;align-items:center;margin-bottom:6px;';
  div.innerHTML = `
    <select class="vnc-pago-tipo" style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
      <option value="efectivo">Efectivo</option>
      <option value="cuenta_corriente">Cuenta Corriente</option>
      <option value="tarjeta">Tarjeta</option>
      <option value="cuenta_bancaria">Cuenta Bancaria</option>
    </select>
    <select class="vnc-pago-cuenta" style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;visibility:hidden;pointer-events:none;">
      <option value="">-- Cuenta --</option>${cuentaOpts}
    </select>
    <input type="number" class="vnc-pago-monto" step="0.01" min="0" value="${parseFloat(montoSugerido).toFixed(2)}"
      style="height:34px;text-align:right;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;width:100%;">
    <button type="button" class="btn-mini vnc-pago-quitar" style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
      <i class="fa-solid fa-xmark"></i>
    </button>`;
  div.querySelector('.vnc-pago-monto').addEventListener('input', vnc_recalcPago);
  div.querySelector('.vnc-pago-tipo').addEventListener('change', () => {
    const tipo  = div.querySelector('.vnc-pago-tipo').value;
    const sel   = div.querySelector('.vnc-pago-cuenta');
    const needs = tipo === 'tarjeta' || tipo === 'cuenta_bancaria';
    sel.style.visibility    = needs ? 'visible' : 'hidden';
    sel.style.pointerEvents = needs ? 'auto'    : 'none';
    if (!needs) sel.value = '';
  });
  div.querySelector('.vnc-pago-quitar').addEventListener('click', () => { div.remove(); vnc_recalcPago(); });
  document.getElementById('vnc-pago-rows').appendChild(div);
}

function vnc_recalcPago() {
  const total = parseFloat(document.getElementById('vnc-modal-pago')?.dataset.total || 0);
  let ing = 0;
  document.querySelectorAll('.vnc-pago-monto').forEach(inp => ing += parseFloat(inp.value||0));
  ing = parseFloat(ing.toFixed(2));
  const dif = parseFloat((ing - total).toFixed(2));
  const fmt = v => '$ ' + Math.abs(v).toLocaleString('es-AR',{minimumFractionDigits:2});
  const elI = document.getElementById('vnc-pago-ingresado');
  const elD = document.getElementById('vnc-pago-diferencia');
  if (elI) elI.textContent = '$ ' + ing.toLocaleString('es-AR',{minimumFractionDigits:2});
  if (elD) { elD.textContent = (dif<0?'- ':'')+fmt(dif); elD.style.color = dif<0?'#dc2626':dif>0?'#16a34a':'#374151'; }
}

async function vnc_pagoConfirmar() {
  const datos = _vnc_datosParaGuardar;
  if (!datos) return;
  const tLabel = { efectivo:'Efectivo', cuenta_corriente:'Cuenta Corriente', tarjeta:'Tarjeta', cuenta_bancaria:'Cuenta Bancaria' };
  const pagos  = [];
  document.querySelectorAll('#vnc-pago-rows > div').forEach(row => {
    const cat    = row.querySelector('.vnc-pago-tipo')?.value || 'efectivo';
    const monto  = parseFloat(row.querySelector('.vnc-pago-monto')?.value || 0);
    const cuenta = row.querySelector('.vnc-pago-cuenta')?.value || '';
    pagos.push({ forma_pago: tLabel[cat]||cat, monto, categoria: cat, cuenta_cod: cuenta });
  });
  if (!pagos.length) { alert('Ingresá al menos una forma de devolución.'); return; }
  datos.pagos = pagos.map(p => ({ forma_pago: p.forma_pago, monto: p.monto }));

  try {
    const r = await fetch('api_facturas.php?action=guardar', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');

    document.getElementById('vnc-modal-pago').style.display = 'none';
    _vnc_datosParaGuardar = null;

    vnc_routePayments(pagos, datos, d.factura);

    vnc_editId = null; vnc_items = [];
    vnc_abrirFormulario(null);

    const comp = d.factura;
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:9100;display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:12px;max-width:420px;width:90%;padding:24px;box-shadow:0 8px 32px rgba(0,0,0,.25);">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:1.5rem;">✅</span>
          <div>
            <div style="font-weight:700;font-size:1rem;color:#15803d;">
              N. Crédito ${comp.tipo} ${String(comp.numero).padStart(5,'0')} guardada
            </div>
            <div style="font-size:.82rem;color:#64748b;">
              Total: $${parseFloat(comp.total||0).toLocaleString('es-AR',{minimumFractionDigits:2})}
            </div>
          </div>
        </div>
        <div style="text-align:right;margin-top:16px;">
          <button id="vnc-conf-ok" style="padding:7px 24px;background:#b45309;color:#fff;border:none;border-radius:7px;font-size:.88rem;cursor:pointer;font-weight:600;">Aceptar</button>
        </div>
      </div>`;
    const cerrar = () => document.body.removeChild(overlay);
    overlay.querySelector('#vnc-conf-ok').addEventListener('click', cerrar);
    overlay.addEventListener('click', e => { if (e.target === overlay) cerrar(); });
    document.body.appendChild(overlay);
  } catch(e) { alert('Error: ' + e.message); }
}

// ============================================================
// ROUTE PAYMENTS — inverso a venta_facturas
// caja: negativo (devolvemos dinero al cliente)
// CC clientes: haber (reduce la deuda del cliente)
// ============================================================
async function vnc_routePayments(pagos, datos, comp) {
  const fecha    = datos.fecha;
  const ref      = `N.Créd. ${comp.tipo}${String(comp?.numero||'').padStart(5,'0')}`;
  const cliCod   = datos.cliente_codigo;
  const cliRazon = datos.cliente_razon || '';
  const h        = {'Content-Type':'application/json'};
  const colCaja  = { efectivo:'efectivo', cuenta_corriente:'cuenta_corriente', tarjeta:'tarjetas', cuenta_bancaria:'transferencia' };

  for (const p of pagos) {
    const { forma_pago, monto, categoria, cuenta_cod } = p;
    if (!monto || monto <= 0) continue;

    // 1. Caja — negativo (devolvemos)
    try {
      const col = colCaja[categoria] || 'efectivo';
      await fetch('api_caja.php?action=guardar', {method:'POST', headers:h, body: JSON.stringify({
        fecha, cliente_razon: cliRazon,
        descripcion: ref,
        efectivo:         col === 'efectivo'         ? -monto : 0,
        transferencia:    col === 'transferencia'    ? -monto : 0,
        tarjetas:         col === 'tarjetas'         ? -monto : 0,
        cuenta_corriente: col === 'cuenta_corriente' ? -monto : 0,
        gastos:0, retiros:0, importe_usd:0, costo_ars:0, cotizacion:1
      })});
    } catch(e) { console.warn('Error caja NC venta:', e); }

    // 2. CC cliente — haber (reduce deuda)
    if (categoria === 'cuenta_corriente' && cliCod) {
      try {
        await fetch('api_cc.php?tipo=clientes&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: cliCod, fecha, tipo: 'N. Crédito', comprobante: ref,
          descripcion: cliRazon, moneda: '2', cotizacion: 1,
          debe: 0, haber: monto
        })});
      } catch(e) { console.warn('Error cc clientes NC:', e); }
    }

    // 3. Cuenta bancaria — haber
    if ((categoria === 'tarjeta' || categoria === 'cuenta_bancaria') && cuenta_cod) {
      try {
        await fetch('api_cc.php?tipo=bancario&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: cuenta_cod, fecha, tipo: 'Crédito', comprobante: ref,
          descripcion: forma_pago, debe: 0, haber: monto
        })});
      } catch(e) { console.warn('Error cc bancario NC:', e); }
    }
  }
}

async function vnc_anular() {
  if (!vnc_editId) return;
  if (!confirm('¿Anular esta N. Crédito? Esta acción no se puede deshacer.')) return;
  try {
    const r = await fetch('api_facturas.php?action=anular', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id: vnc_editId}),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message||'Error');
    alert('N. Crédito anulada.');
    renderVentaNCredito(document.getElementById('contenido'));
  } catch(e) { alert('Error: ' + e.message); }
}

function vnc_tomarCliente(c) {
  document.getElementById('vnc-cli-codigo').value = c.Codigo            || '';
  document.getElementById('vnc-cli-razon').value  = c.Razon_Social      || '';
  document.getElementById('vnc-cli-cuit').value   = c.Numero_de_Cuit    || '';
  document.getElementById('vnc-cli-iva').value    = c.Condicion_de_Iva  || '';
  document.getElementById('vnc-cli-dir').value    = c.Direccion         || '';
  vnc_marcarInvalido('vnc-cli-codigo', false);
}

function vnc_marcarInvalido(id, invalido) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.borderColor = invalido ? '#ef4444' : '';
  el.style.background  = invalido ? '#fef2f2' : '';
}

async function vnc_abrirModalArticulos() {
  if (!vnc_artCache) {
    try { const r = await fetch('api_articulos.php?action=listar'); vnc_artCache = await r.json(); }
    catch(e) { alert('Error cargando artículos'); return; }
  }
  document.getElementById('vnc-modal-art').style.display = 'flex';
  document.getElementById('vnc-modal-art-buscar').value  = '';
  vnc_filtrarModalArticulos();
  document.getElementById('vnc-modal-art-buscar').focus();
}

function vnc_filtrarModalArticulos() {
  const q     = document.getElementById('vnc-modal-art-buscar').value.toLowerCase();
  const tbody = document.getElementById('vnc-modal-art-tbody');
  if (!tbody || !vnc_artCache) return;
  tbody.innerHTML = '';
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  vnc_artCache.forEach(a => {
    if (q && !`${a.Codigo_Unico} ${a.Descripcion}`.toLowerCase().includes(q)) return;
    const tr = document.createElement('tr');
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td style="padding:5px 8px">${a.Codigo_Unico||''}</td>
      <td style="padding:5px 8px">${a.Descripcion||''}</td>
      <td style="padding:5px 8px;text-align:right">${fmt(a.Precio_Final)}</td>
      <td style="padding:5px 8px;text-align:right">${fmt(a.Stock)}</td>`;
    tr.addEventListener('mouseenter', () => tr.style.background = '#eff6ff');
    tr.addEventListener('mouseleave', () => tr.style.background = '');
    tr.onclick = () => { document.getElementById('vnc-modal-art').style.display='none'; vnc_tomarArticulo(a); };
    tbody.appendChild(tr);
  });
}

function vnc_tomarArticulo(a) {
  document.getElementById('vnc-in-cod').value  = a.Codigo_Unico || '';
  document.getElementById('vnc-in-desc').value = a.Descripcion  || '';
  document.getElementById('vnc-in-pu').value   = parseFloat(a.Precio_Final || 0).toFixed(2);
  document.getElementById('vnc-in-cant').value = '1';
  document.getElementById('vnc-in-dsc').value  = '0';
  document.getElementById('vnc-in-iva').value  = parseFloat(a.Impuesto || 0).toFixed(2);
  vnc_calcInputSub();
  document.getElementById('vnc-in-cant').focus();
  document.getElementById('vnc-in-cant').select();
}
