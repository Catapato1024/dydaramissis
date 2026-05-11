// compra_facturas.js
let cp_items            = [];
let cp_editId           = null;
let cp_formasPagoCache  = null;
let cp_cuentasBanCache  = null;
let cp_monedasCache     = null;
let cp_provMoneda       = 'ARS';
let cp_provCotizacion   = 1;
let _cp_datosParaGuardar = null;

// ============================================================
// PUNTO DE ENTRADA
// ============================================================
function renderCompraFacturas(contenedor) {
  // Retorno desde ABM Proveedores
  if (window.ingresoProveedorSeleccionado && window._cpEstadoGuardado) {
    const prov  = window.ingresoProveedorSeleccionado;
    const state = window._cpEstadoGuardado;
    window.ingresoProveedorSeleccionado = null;
    window._cpEstadoGuardado            = null;
    cp_editId = state.editId;
    cp_items  = state.items;
    cp_abrirFormulario(state.editId, state, null, prov);
    return;
  }
  // Retorno desde ABM Artículos
  if (window.ingresoArticuloSeleccionado && window._cpEstadoGuardado) {
    const art   = window.ingresoArticuloSeleccionado;
    const state = window._cpEstadoGuardado;
    window.ingresoArticuloSeleccionado = null;
    window._cpEstadoGuardado           = null;
    cp_editId = state.editId;
    cp_items  = state.items;
    cp_abrirFormulario(state.editId, state, art, null);
    return;
  }
  cp_abrirFormulario(null);
}

// ============================================================
// NAVEGAR A ABM Y GUARDAR ESTADO
// ============================================================
function cp_estadoActual() {
  return {
    editId:     cp_editId,
    items:      JSON.parse(JSON.stringify(cp_items)),
    tipo:       document.querySelector('.cp-tipo-btn.activo')?.dataset.tipo || 'A',
    numero:     document.getElementById('cp-numero')?.value      || '',
    fecha:      document.getElementById('cp-fecha')?.value       || '',
    nroRemito:  document.getElementById('cp-nro-remito')?.value  || '',
    sucursal:   document.getElementById('cp-sucursal')?.value    || '1',
    condpago:   document.getElementById('cp-condpago')?.value    || '',
    provCod:    document.getElementById('cp-prov-codigo')?.value || '',
    provRazon:  document.getElementById('cp-prov-razon')?.value  || '',
    provCuit:   document.getElementById('cp-prov-cuit')?.value   || '',
    provIva:    document.getElementById('cp-prov-iva')?.value    || '',
    provDir:    document.getElementById('cp-prov-dir')?.value    || '',
    obs:        document.getElementById('cp-observacion')?.value || '',
  };
}

function cp_irABMProveedores() {
  window._cpEstadoGuardado            = cp_estadoActual();
  window.modoSeleccionProveedor       = true;
  window.modoSeleccionProveedorRetorno = 'compra_facturas';
  window.cargarSeccion('abm_proveedores');
}

function cp_irABMArticulos() {
  window._cpEstadoGuardado             = cp_estadoActual();
  window.modoSeleccionArticulo         = true;
  window.modoSeleccionArticuloRetorno  = 'compra_facturas';
  window.cargarSeccion('abm_articulos');
}

// ============================================================
// LISTADO
// ============================================================
function cp_mostrarLista() {
  cp_editId = null;
  cp_items  = [];
  const contenedor = document.getElementById('contenido');
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <button id="cp-btn-nuevo" class="btn primario btn-sm">
          <i class="fa-solid fa-plus"></i> Nueva Factura
        </button>
        <input type="text" id="cp-buscar" class="abm-buscar"
          placeholder="Buscar por N°, proveedor, remito..." style="width:260px;margin:0;">
      </div>
      <div class="abm-tabla-scroll">
        <table id="cp-tabla" style="min-width:720px;">
          <thead>
            <tr>
              <th style="width:70px;">Tipo</th>
              <th style="width:70px;text-align:right;">N°</th>
              <th style="width:105px;">Fecha</th>
              <th style="width:130px;">N° Remito</th>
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
  document.getElementById('cp-btn-nuevo').onclick = () => cp_abrirFormulario(null);
  document.getElementById('cp-buscar').addEventListener('input', () => cp_filtrarTabla());
  cp_cargarLista();
}

let _cp_lista = [];
async function cp_cargarLista() {
  try {
    const r = await fetch('api_compras.php?action=listar&tipo_doc=factura');
    _cp_lista = await r.json();
    cp_filtrarTabla();
  } catch(e) { alert('Error al cargar compras: ' + e.message); }
}

function cp_filtrarTabla() {
  const tbody = document.querySelector('#cp-tabla tbody');
  if (!tbody) return;
  const q   = (document.getElementById('cp-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  tbody.innerHTML = '';
  _cp_lista.forEach(f => {
    if (q && !`${f.tipo}${f.numero} ${f.proveedor_razon||''} ${f.numero_remito||''}`.toLowerCase().includes(q)) return;
    const activa = f.estado !== 'anulada';
    const tr = document.createElement('tr');
    if (!activa) tr.style.opacity = '0.55';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td><span style="font-size:.75rem;padding:2px 8px;border-radius:10px;font-weight:600;
        background:#fef3c7;color:#b45309;">Comp.${f.tipo}</span></td>
      <td style="text-align:right;font-weight:600;">${String(f.numero).padStart(5,'0')}</td>
      <td>${f.fecha||''}</td>
      <td style="font-size:.82rem;color:#64748b;">${f.numero_remito||'—'}</td>
      <td>${f.proveedor_razon||''}</td>
      <td style="text-align:right;font-weight:600;">${fmt(f.total)}</td>
      <td style="text-align:center;">
        <span style="font-size:.7rem;padding:2px 7px;border-radius:10px;
          background:${activa?'#dcfce7':'#fee2e2'};color:${activa?'#15803d':'#dc2626'}">
          ${activa?'Activa':'Anulada'}</span>
      </td>
      <td><button class="btn-mini cp-abrir" data-id="${f.id}"><i class="fa-solid fa-folder-open"></i></button></td>
    `;
    tr.querySelector('.cp-abrir').onclick = e => { e.stopPropagation(); cp_abrirFormulario(f.id); };
    tr.ondblclick = () => cp_abrirFormulario(f.id);
    tbody.appendChild(tr);
  });
  if (!tbody.children.length)
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#94a3b8;padding:24px;">Sin comprobantes</td></tr>`;
}

// ============================================================
// FORMULARIO
// ============================================================
async function cp_abrirFormulario(id, preState = null, artRetorno = null, provRetorno = null) {
  const contenedor = document.getElementById('contenido');
  cp_editId = id;
  if (!preState) cp_items = [];

  const hoy = new Date().toISOString().slice(0,10);

  contenedor.innerHTML = `
    <div class="card vf-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;align-items:center;">
          <button id="cp-btn-guardar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Guardar
          </button>
          <button id="cp-btn-anular" class="btn peligro btn-sm" ${!id?'style="display:none"':''}>
            <i class="fa-solid fa-ban"></i> Anular
          </button>
        </div>
      </div>

      <!-- FILA 1: TIPO / N° / FECHA / N° REMITO / SUCURSAL / COND. PAGO -->
      <div class="vf-fila vf-cabecera" style="flex-wrap:wrap;gap:8px;">
        <div class="vf-tipo-group">
          <div class="vf-field-lbl">Tipo</div>
          <div class="vf-tipo-btns">
            <button type="button" class="cp-tipo-btn vf-tipo-btn activo" data-tipo="A">A</button>
            <button type="button" class="cp-tipo-btn vf-tipo-btn" data-tipo="B">B</button>
            <button type="button" class="cp-tipo-btn vf-tipo-btn" data-tipo="C">C</button>
          </div>
        </div>
        <div class="vf-field" style="width:130px">
          <label>N° Comprobante</label>
          <input id="cp-numero" type="text" readonly placeholder="Auto"
            style="background:#f1f5f9;font-weight:700;color:#1e3a8a;">
        </div>
        <div class="vf-field" style="width:150px">
          <label>Fecha</label>
          <input id="cp-fecha" type="date" value="${hoy}">
        </div>
        <div class="vf-field" style="width:160px">
          <label>N° Remito Proveedor</label>
          <input id="cp-nro-remito" type="text" maxlength="30" placeholder="0001-00001234">
        </div>
        <div class="vf-field" style="width:80px">
          <label>Sucursal</label>
          <input id="cp-sucursal" type="number" min="1" value="1">
        </div>
        <div class="vf-field" style="flex:1;min-width:120px">
          <label>Condición de Pago</label>
          <input id="cp-condpago" type="text" maxlength="30" placeholder="Contado">
        </div>
      </div>

      <!-- FILA 2: PROVEEDOR -->
      <div class="vf-fila vf-cliente-row">
        <div class="vf-field">
          <label>Proveedor</label>
          <div class="vf-input-btn-group">
            <input id="cp-prov-codigo" type="text" maxlength="25" placeholder="Código" style="width:100px">
            <button type="button" id="cp-btn-prov" class="btn secundario btn-sm" title="Ir a ABM Proveedores">
              <i class="fa-solid fa-magnifying-glass"></i>
            </button>
          </div>
        </div>
        <div class="vf-field" style="flex:2;min-width:160px">
          <label>Razón Social</label>
          <input id="cp-prov-razon" type="text" maxlength="70" readonly
            style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="width:155px">
          <label>CUIT</label>
          <input id="cp-prov-cuit" type="text" maxlength="20" readonly
            style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="width:170px">
          <label>Condición IVA</label>
          <input id="cp-prov-iva" type="text" maxlength="30" readonly
            style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="flex:2;min-width:140px">
          <label>Dirección</label>
          <input id="cp-prov-dir" type="text" maxlength="100" readonly
            style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
      </div>

      <!-- TABLA DE ARTÍCULOS -->
      <div class="vf-items-panel">
        <div class="abm-tabla-scroll" style="flex:1;min-height:0">
          <table class="vf-items-table">
            <thead>
              <tr>
                <th style="width:110px">Código</th>
                <th>Descripción</th>
                <th style="width:80px;text-align:right">Cant.</th>
                <th style="width:130px;text-align:right">Costo Unit.</th>
                <th style="width:70px;text-align:right">Desc.%</th>
                <th style="width:60px;text-align:right">IVA%</th>
                <th style="width:130px;text-align:right">Subtotal</th>
                <th style="width:36px"></th>
              </tr>
            </thead>
            <tbody id="cp-items-tbody"></tbody>
            <tfoot>
              <tr class="vf-input-row">
                <td>
                  <div class="vf-input-btn-group">
                    <input id="cp-in-cod" type="text" placeholder="Código" style="flex:1">
                    <button type="button" id="cp-btn-art" class="btn secundario btn-sm"
                      title="Ir a ABM Artículos">
                      <i class="fa-solid fa-magnifying-glass"></i>
                    </button>
                  </div>
                </td>
                <td><input id="cp-in-desc"  type="text"   placeholder="Descripción" style="width:100%"></td>
                <td><input id="cp-in-cant"  type="number" value="1"  min="0.001" step="any"  style="width:100%;text-align:right"></td>
                <td><input id="cp-in-pu"    type="number" value="0"  step="0.01"              style="width:100%;text-align:right"></td>
                <td><input id="cp-in-dsc"   type="number" value="0"  min="0" max="100" step="0.01" style="width:100%;text-align:right"></td>
                <td><input id="cp-in-iva"   type="number" value="21" min="0" max="100" step="0.01" style="width:100%;text-align:right"></td>
                <td style="text-align:right;font-weight:600;padding-right:8px" id="cp-in-sub">0,00</td>
                <td style="text-align:center">
                  <button type="button" id="cp-btn-add-item" class="btn-mini"
                    style="background:#22c55e;color:#fff;border-color:#16a34a">
                    <i class="fa-solid fa-plus"></i>
                  </button>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <!-- PIE -->
      <div class="vf-footer">
        <div style="flex:1">
          <div class="vf-field-lbl">Observación</div>
          <input id="cp-observacion" type="text" maxlength="200" style="width:100%;margin-top:3px">
        </div>
        <div class="vf-totales">
          <div class="vf-total-row"><span>Neto:</span><span id="cp-neto-val">$ 0,00</span></div>
          <div class="vf-total-row"><span>IVA:</span><span id="cp-iva-val">$ 0,00</span></div>
          <div class="vf-total-row vf-total-final"><span>Total:</span><span id="cp-total-val">$ 0,00</span></div>
        </div>
      </div>

    </div>

    <!-- MODAL FORMAS DE PAGO -->
    <div id="cp-modal-pago" class="modal-overlay" style="display:none">
      <div class="modal-box" style="width:620px">
        <div class="modal-header">
          <span>Formas de Pago</span>
          <button class="btn-modal-close" id="cp-modal-pago-cerrar">&times;</button>
        </div>
        <div style="padding:16px 16px 8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;
               padding:12px 16px;background:#eff6ff;border-radius:8px;border:1px solid #bfdbfe;margin-bottom:16px;">
            <span style="font-weight:600;color:#1e40af;">Total a pagar:</span>
            <span id="cp-pago-total-lbl" style="font-size:1.2rem;font-weight:700;color:#1e40af;">$ 0,00</span>
          </div>
          <div id="cp-pago-rows" style="display:flex;flex-direction:column;gap:8px;min-height:34px;"></div>
          <button type="button" id="cp-pago-agregar" class="btn secundario btn-sm" style="margin-top:10px;">
            <i class="fa-solid fa-plus"></i> Agregar forma de pago
          </button>
          <div style="margin-top:14px;padding:10px 14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;font-size:.9rem;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span style="color:#64748b;">Total ingresado:</span>
              <span id="cp-pago-ingresado" style="font-weight:600;">$ 0,00</span>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:#64748b;">Diferencia:</span>
              <span id="cp-pago-diferencia" style="font-weight:600;">$ 0,00</span>
            </div>
          </div>
        </div>
        <div style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid #e2e8f0;margin-top:8px;">
          <button type="button" id="cp-pago-cancelar" class="btn btn-sm">Cancelar</button>
          <button type="button" id="cp-pago-confirmar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Confirmar y Guardar
          </button>
        </div>
      </div>
    </div>
  `;

  cp_wireFormulario(id, preState, artRetorno, provRetorno);
}

// ============================================================
// WIRING
// ============================================================
function cp_wireFormulario(id, preState, artRetorno, provRetorno) {
  document.querySelectorAll('.cp-tipo-btn').forEach(btn =>
    btn.addEventListener('click', async () => {
      document.querySelectorAll('.cp-tipo-btn').forEach(b => b.classList.remove('activo'));
      btn.classList.add('activo');
      if (!id) await cp_fetchNumero(btn.dataset.tipo);
    })
  );

  ['cp-in-cant','cp-in-pu','cp-in-dsc'].forEach(fid =>
    document.getElementById(fid)?.addEventListener('input', cp_calcInputSub)
  );
  document.getElementById('cp-in-dsc').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); cp_addItem(); }
  });
  document.getElementById('cp-btn-add-item').onclick = cp_addItem;

  // Código artículo — busca en articulos, si no encuentra avisa
  const inpArt = document.getElementById('cp-in-cod');
  inpArt.addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cod = inpArt.value.trim();
    if (!cod) return;
    try {
      const r   = await fetch('api_articulos.php?action=listar');
      const arts = await r.json();
      const a   = arts.find(x => String(x.Codigo_Unico).toLowerCase() === cod.toLowerCase());
      if (a) { cp_marcarInvalido('cp-in-cod', false); cp_tomarArticulo(a); }
      else   { cp_marcarInvalido('cp-in-cod', true); }
    } catch(_) {}
  });
  inpArt.addEventListener('input', () => cp_marcarInvalido('cp-in-cod', false));

  // Código proveedor — busca en cache, si no avisa
  const inpProv = document.getElementById('cp-prov-codigo');
  inpProv.addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cod = inpProv.value.trim();
    if (!cod) return;
    try {
      const r = await fetch('api_proveedores.php?action=listar');
      const lista = await r.json();
      const p = lista.find(x => String(x.Codigo_Unico).toLowerCase() === cod.toLowerCase());
      if (p) { cp_marcarInvalido('cp-prov-codigo', false); cp_tomarProveedor(p); }
      else   { cp_marcarInvalido('cp-prov-codigo', true); }
    } catch(_) {}
  });
  inpProv.addEventListener('input', () => cp_marcarInvalido('cp-prov-codigo', false));

  // Botones de navegación a ABM
  document.getElementById('cp-btn-prov').onclick = cp_irABMProveedores;
  document.getElementById('cp-btn-art').onclick  = cp_irABMArticulos;

  document.getElementById('cp-btn-guardar').onclick = cp_guardar;
  document.getElementById('cp-btn-anular').onclick  = cp_anular;

  const _cerrarPago = () => {
    document.getElementById('cp-modal-pago').style.display = 'none';
    _cp_datosParaGuardar = null;
  };
  document.getElementById('cp-modal-pago-cerrar').onclick = _cerrarPago;
  document.getElementById('cp-pago-cancelar').onclick     = _cerrarPago;
  document.getElementById('cp-pago-agregar').onclick      = () => cp_agregarFilaPago();
  document.getElementById('cp-pago-confirmar').onclick    = cp_pagoConfirmar;
  document.addEventListener('keydown', function cpEsc(e) {
    if (e.key === 'Escape') { const m = document.getElementById('cp-modal-pago'); if (m) m.style.display = 'none'; }
  });

  if (preState) {
    cp_restaurarEstado(preState, artRetorno, provRetorno);
  } else if (id) {
    cp_cargarCompra(id);
  } else {
    cp_fetchNumero('A');
  }
}

async function cp_restaurarEstado(state, artRetorno, provRetorno) {
  document.querySelectorAll('.cp-tipo-btn').forEach(b =>
    b.classList.toggle('activo', b.dataset.tipo === state.tipo)
  );
  document.getElementById('cp-numero').value     = state.numero    || '';
  document.getElementById('cp-fecha').value      = state.fecha     || '';
  document.getElementById('cp-nro-remito').value = state.nroRemito || '';
  document.getElementById('cp-sucursal').value   = state.sucursal  || '1';
  document.getElementById('cp-condpago').value   = state.condpago  || '';
  document.getElementById('cp-observacion').value= state.obs       || '';
  document.getElementById('cp-prov-codigo').value= state.provCod   || '';
  document.getElementById('cp-prov-razon').value = state.provRazon || '';
  document.getElementById('cp-prov-cuit').value  = state.provCuit  || '';
  document.getElementById('cp-prov-iva').value   = state.provIva   || '';
  document.getElementById('cp-prov-dir').value   = state.provDir   || '';

  if (provRetorno) cp_tomarProveedor(provRetorno);
  if (artRetorno)  cp_tomarArticulo(artRetorno);

  cp_renderItems();
  cp_recalcTotales();
}

// ============================================================
// NÚMERO AUTOMÁTICO
// ============================================================
async function cp_fetchNumero(tipo) {
  try {
    const r = await fetch(`api_compras.php?action=siguiente_numero&tipo=${tipo}&tipo_doc=factura`);
    const d = await r.json();
    const el = document.getElementById('cp-numero');
    if (el) el.value = String(d.siguiente || 1).padStart(5,'0');
  } catch(_) {}
}

// ============================================================
// ITEMS
// ============================================================
function cp_calcInputSub() {
  const cant = parseFloat(document.getElementById('cp-in-cant')?.value || 0);
  const pu   = parseFloat(document.getElementById('cp-in-pu')?.value   || 0);
  const dp   = parseFloat(document.getElementById('cp-in-dsc')?.value  || 0);
  const sub  = cant * pu * (1 - dp / 100);
  const el   = document.getElementById('cp-in-sub');
  if (el) el.textContent = sub.toLocaleString('es-AR',{minimumFractionDigits:2});
}

function cp_addItem() {
  const desc = document.getElementById('cp-in-desc').value.trim();
  if (!desc) { document.getElementById('cp-in-desc').focus(); return; }
  const cant = parseFloat(document.getElementById('cp-in-cant').value || 1);
  const pu   = parseFloat(document.getElementById('cp-in-pu').value   || 0);
  const dp   = parseFloat(document.getElementById('cp-in-dsc').value  || 0);
  const iva  = parseFloat(document.getElementById('cp-in-iva').value  || 0);
  const sub  = parseFloat((cant * pu * (1 - dp/100)).toFixed(2));

  cp_items.push({ codigo: document.getElementById('cp-in-cod').value.trim(),
    descripcion: desc, cantidad: cant, precio_unitario: pu,
    descuento_pct: dp, subtotal: sub, impuesto_pct: iva });

  ['cp-in-cod','cp-in-desc'].forEach(fid => { const el = document.getElementById(fid); if(el) el.value=''; });
  document.getElementById('cp-in-cant').value = '1';
  document.getElementById('cp-in-pu').value   = '0';
  document.getElementById('cp-in-dsc').value  = '0';
  document.getElementById('cp-in-iva').value  = '21';
  document.getElementById('cp-in-sub').textContent = '0,00';
  document.getElementById('cp-in-cod').focus();
  cp_renderItems();
  cp_recalcTotales();
}

function cp_renderItems() {
  const tbody = document.getElementById('cp-items-tbody');
  if (!tbody) return;
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  tbody.innerHTML = '';
  cp_items.forEach((it, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${it.codigo||''}</td><td>${it.descripcion}</td>
      <td style="text-align:right">${fmt(it.cantidad)}</td>
      <td style="text-align:right">${fmt(it.precio_unitario)}</td>
      <td style="text-align:right">${fmt(it.descuento_pct)}</td>
      <td style="text-align:right">${parseFloat(it.impuesto_pct||0)}</td>
      <td style="text-align:right;font-weight:600">${fmt(it.subtotal)}</td>
      <td style="text-align:center">
        <button class="btn-mini cp-del" data-idx="${idx}"
          style="background:#fee2e2;color:#dc2626;border-color:#fca5a5">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </td>`;
    tr.querySelector('.cp-del').onclick = e => {
      cp_items.splice(parseInt(e.currentTarget.dataset.idx), 1);
      cp_renderItems(); cp_recalcTotales();
    };
    tbody.appendChild(tr);
  });
}

function cp_recalcTotales() {
  let neto = 0, iva = 0, total = 0;
  cp_items.forEach(it => {
    const sub    = parseFloat(it.subtotal || 0);
    const factor = 1 + (parseFloat(it.impuesto_pct || 0) / 100);
    const n      = factor > 0 ? sub / factor : sub;
    neto += n; iva += sub - n; total += sub;
  });
  const fmt = v => '$ ' + v.toLocaleString('es-AR',{minimumFractionDigits:2});
  const n = document.getElementById('cp-neto-val');  if(n) n.textContent = fmt(neto);
  const i = document.getElementById('cp-iva-val');   if(i) i.textContent = fmt(iva);
  const t = document.getElementById('cp-total-val'); if(t) t.textContent = fmt(total);
}

// ============================================================
// CARGAR COMPRA EXISTENTE
// ============================================================
async function cp_cargarCompra(id) {
  try {
    const r = await fetch(`api_compras.php?action=obtener&id=${id}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = await r.json();

    document.querySelectorAll('.cp-tipo-btn').forEach(b =>
      b.classList.toggle('activo', b.dataset.tipo === f.tipo)
    );
    document.getElementById('cp-numero').value      = String(f.numero).padStart(5,'0');
    document.getElementById('cp-fecha').value       = f.fecha || '';
    document.getElementById('cp-nro-remito').value  = f.numero_remito || '';
    document.getElementById('cp-sucursal').value    = f.sucursal || '1';
    document.getElementById('cp-condpago').value    = f.condicion_pago || '';
    document.getElementById('cp-prov-codigo').value = f.proveedor_codigo || '';
    document.getElementById('cp-prov-razon').value  = f.proveedor_razon  || '';
    document.getElementById('cp-prov-cuit').value   = f.proveedor_cuit   || '';
    document.getElementById('cp-prov-iva').value    = f.proveedor_iva    || '';
    document.getElementById('cp-prov-dir').value    = f.proveedor_dir    || '';
    document.getElementById('cp-observacion').value = f.observacion || '';

    cp_items = (f.items||[]).map(it => ({
      codigo: it.codigo||'', descripcion: it.descripcion||'',
      cantidad: parseFloat(it.cantidad), precio_unitario: parseFloat(it.precio_unitario),
      descuento_pct: parseFloat(it.descuento_pct), subtotal: parseFloat(it.subtotal),
      impuesto_pct: parseFloat(it.impuesto_pct||0),
    }));
    cp_renderItems();
    cp_recalcTotales();

    if (f.estado === 'anulada') {
      document.querySelectorAll('.vf-card input,.vf-card select,.vf-card textarea').forEach(el => el.disabled = true);
      document.getElementById('cp-btn-guardar').disabled = true;
      document.getElementById('cp-btn-anular').disabled  = true;
    }
  } catch(e) { alert('Error al cargar comprobante: ' + e.message); }
}

// ============================================================
// GUARDAR / ANULAR
// ============================================================
async function cp_guardar() {
  const tipo  = document.querySelector('.cp-tipo-btn.activo')?.dataset.tipo || 'A';
  const fecha = document.getElementById('cp-fecha').value;
  if (!fecha)              { alert('Ingrese la fecha.'); return; }
  if (cp_items.length===0) { alert('Agregue al menos un artículo.'); return; }

  let _neto = 0, _iva = 0, _total = 0;
  cp_items.forEach(it => {
    const sub = parseFloat(it.subtotal||0);
    const fac = 1 + (parseFloat(it.impuesto_pct||0)/100);
    const n   = fac > 0 ? sub/fac : sub;
    _neto += n; _iva += sub-n; _total += sub;
  });

  const datos = {
    id:               cp_editId || undefined,
    tipo_doc:         'factura', tipo, fecha,
    numero_remito:    document.getElementById('cp-nro-remito').value.trim(),
    sucursal:         parseInt(document.getElementById('cp-sucursal').value||1),
    proveedor_codigo: document.getElementById('cp-prov-codigo').value.trim(),
    proveedor_razon:  document.getElementById('cp-prov-razon').value.trim(),
    proveedor_cuit:   document.getElementById('cp-prov-cuit').value.trim(),
    proveedor_iva:    document.getElementById('cp-prov-iva').value.trim(),
    proveedor_dir:    document.getElementById('cp-prov-dir').value.trim(),
    condicion_pago:   document.getElementById('cp-condpago').value.trim(),
    neto:   parseFloat(_neto.toFixed(2)),
    iva_pct: 0,
    iva_monto: parseFloat(_iva.toFixed(2)),
    total:  parseFloat(_total.toFixed(2)),
    observacion: document.getElementById('cp-observacion').value.trim(),
    estado: 'activa', items: cp_items,
  };

  await cp_abrirModalPago(datos.total, datos);
}

async function cp_abrirModalPago(total, datos) {
  _cp_datosParaGuardar = datos;
  if (!cp_formasPagoCache) {
    try { const r = await fetch('api_tablas.php?tipo=formas_pago'); cp_formasPagoCache = await r.json(); }
    catch(_) { cp_formasPagoCache = []; }
  }
  if (!cp_cuentasBanCache) {
    try { const r = await fetch('api_cuentas_bancarias.php?action=listar'); cp_cuentasBanCache = await r.json(); }
    catch(_) { cp_cuentasBanCache = []; }
  }
  const fmt   = v => '$ ' + parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  const modal = document.getElementById('cp-modal-pago');
  modal.dataset.total = total;
  document.getElementById('cp-pago-total-lbl').textContent = fmt(total);
  document.getElementById('cp-pago-rows').innerHTML = '';
  cp_agregarFilaPago(total);
  cp_recalcPago();
  modal.style.display = 'flex';
}

function cp_agregarFilaPago(montoSugerido) {
  const modal = document.getElementById('cp-modal-pago');
  const total = parseFloat(modal?.dataset.total || 0);
  if (montoSugerido === undefined) {
    let ing = 0;
    document.querySelectorAll('.cp-pago-monto').forEach(inp => ing += parseFloat(inp.value||0));
    montoSugerido = Math.max(0, parseFloat((total - ing).toFixed(2)));
  }
  const cuentaOpts = (cp_cuentasBanCache||[]).map(c =>
    `<option value="${c.Codigo}">${c.Banco}${c.Tipo?' - '+c.Tipo:''}${c.Numero_Cuenta?' · '+c.Numero_Cuenta:''}</option>`
  ).join('');

  const div = document.createElement('div');
  div.style.cssText = 'display:grid;grid-template-columns:155px 1fr 130px 32px;gap:8px;align-items:center;margin-bottom:6px;';
  div.innerHTML = `
    <select class="cp-pago-tipo" style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
      <option value="efectivo">Efectivo</option>
      <option value="cuenta_corriente">Cuenta Corriente</option>
      <option value="tarjeta">Tarjeta</option>
      <option value="cuenta_bancaria">Cuenta Bancaria</option>
    </select>
    <select class="cp-pago-cuenta" style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;visibility:hidden;pointer-events:none;">
      <option value="">-- Cuenta --</option>${cuentaOpts}
    </select>
    <input type="number" class="cp-pago-monto" step="0.01" min="0" value="${parseFloat(montoSugerido).toFixed(2)}"
      style="height:34px;text-align:right;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;width:100%;">
    <button type="button" class="btn-mini cp-pago-quitar" style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
      <i class="fa-solid fa-xmark"></i>
    </button>`;
  div.querySelector('.cp-pago-monto').addEventListener('input', cp_recalcPago);
  div.querySelector('.cp-pago-tipo').addEventListener('change', () => {
    const tipo  = div.querySelector('.cp-pago-tipo').value;
    const sel   = div.querySelector('.cp-pago-cuenta');
    const needs = tipo === 'tarjeta' || tipo === 'cuenta_bancaria';
    sel.style.visibility   = needs ? 'visible' : 'hidden';
    sel.style.pointerEvents= needs ? 'auto' : 'none';
    if (!needs) sel.value = '';
  });
  div.querySelector('.cp-pago-quitar').addEventListener('click', () => { div.remove(); cp_recalcPago(); });
  document.getElementById('cp-pago-rows').appendChild(div);
}

function cp_recalcPago() {
  const total = parseFloat(document.getElementById('cp-modal-pago')?.dataset.total || 0);
  let ing = 0;
  document.querySelectorAll('.cp-pago-monto').forEach(inp => ing += parseFloat(inp.value||0));
  ing = parseFloat(ing.toFixed(2));
  const dif = parseFloat((ing - total).toFixed(2));
  const fmt = v => '$ ' + Math.abs(v).toLocaleString('es-AR',{minimumFractionDigits:2});
  const elI = document.getElementById('cp-pago-ingresado');
  const elD = document.getElementById('cp-pago-diferencia');
  if (elI) elI.textContent = '$ ' + ing.toLocaleString('es-AR',{minimumFractionDigits:2});
  if (elD) { elD.textContent = (dif<0?'- ':'')+fmt(dif); elD.style.color = dif<0?'#dc2626':dif>0?'#16a34a':'#374151'; }
}

async function cp_pagoConfirmar() {
  const datos = _cp_datosParaGuardar;
  if (!datos) return;
  const tLabel = { efectivo:'Efectivo', cuenta_corriente:'Cuenta Corriente', tarjeta:'Tarjeta', cuenta_bancaria:'Cuenta Bancaria' };
  const pagos  = [];
  document.querySelectorAll('#cp-pago-rows > div').forEach(row => {
    const cat   = row.querySelector('.cp-pago-tipo')?.value || 'efectivo';
    const monto = parseFloat(row.querySelector('.cp-pago-monto')?.value || 0);
    const cuenta= row.querySelector('.cp-pago-cuenta')?.value || '';
    pagos.push({ forma_pago: tLabel[cat]||cat, monto, categoria: cat, cuenta_cod: cuenta });
  });
  if (!pagos.length) { alert('Ingresá al menos una forma de pago.'); return; }
  datos.pagos = pagos.map(p => ({ forma_pago: p.forma_pago, monto: p.monto }));

  try {
    const r = await fetch('api_compras.php?action=guardar', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');

    document.getElementById('cp-modal-pago').style.display = 'none';
    _cp_datosParaGuardar = null;

    cp_routePayments(pagos, datos, d.compra);

    cp_editId = null; cp_items = [];
    cp_abrirFormulario(null);

    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:9100;display:flex;align-items:center;justify-content:center;';
    const comp = d.compra;
    overlay.innerHTML = `
      <div style="background:#fff;border-radius:12px;max-width:420px;width:90%;padding:24px;box-shadow:0 8px 32px rgba(0,0,0,.25);">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:1.5rem;">✅</span>
          <div>
            <div style="font-weight:700;font-size:1rem;color:#15803d;">
              Comprobante ${comp.tipo} ${String(comp.numero).padStart(5,'0')} guardado
            </div>
            <div style="font-size:.82rem;color:#64748b;">
              Total: $${parseFloat(comp.total||0).toLocaleString('es-AR',{minimumFractionDigits:2})}
            </div>
          </div>
        </div>
        <div style="text-align:right;margin-top:16px;">
          <button id="cp-conf-ok" style="padding:7px 24px;background:#1e40af;color:#fff;border:none;border-radius:7px;font-size:.88rem;cursor:pointer;font-weight:600;">Aceptar</button>
        </div>
      </div>`;
    const cerrar = () => document.body.removeChild(overlay);
    overlay.querySelector('#cp-conf-ok').addEventListener('click', cerrar);
    overlay.addEventListener('click', e => { if (e.target === overlay) cerrar(); });
    document.body.appendChild(overlay);
  } catch(e) { alert('Error: ' + e.message); }
}

async function cp_routePayments(pagos, datos, comp) {
  const fecha  = datos.fecha;
  const ref    = `Comp.${datos.tipo}${String(comp?.numero||'').padStart(5,'0')}`;
  const provCod= datos.proveedor_codigo;
  const h      = {'Content-Type':'application/json'};
  const col    = { efectivo:'efectivo', cuenta_corriente:'cuenta_corriente', tarjeta:'tarjetas', cuenta_bancaria:'transferencia' };

  for (const p of pagos) {
    if (!p.monto || p.monto <= 0) continue;

    // 1. Caja
    try {
      const c = col[p.categoria] || 'efectivo';
      await fetch('api_caja.php?action=guardar', {method:'POST', headers:h, body: JSON.stringify({
        fecha, cliente_razon: datos.proveedor_razon||'',
        descripcion: ref,
        efectivo:         c==='efectivo'         ? -p.monto : 0,
        transferencia:    c==='transferencia'    ? -p.monto : 0,
        tarjetas:         c==='tarjetas'         ? -p.monto : 0,
        cuenta_corriente: c==='cuenta_corriente' ? -p.monto : 0,
        gastos:0, retiros:0, importe_usd:0, costo_ars:0, cotizacion:1
      })});
    } catch(e) { console.warn('Error caja compra:', e); }

    // 2. Cuenta corriente proveedor
    if (p.categoria === 'cuenta_corriente' && provCod) {
      try {
        await fetch('api_cc.php?tipo=proveedores&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: provCod, fecha, tipo:'Factura', comprobante: ref,
          descripcion: datos.proveedor_razon||'', moneda: cp_provMoneda, cotizacion: cp_provCotizacion,
          debe:0, haber: p.monto
        })});
      } catch(e) { console.warn('Error cc proveedores:', e); }
    }

    // 3. Cuenta bancaria
    if ((p.categoria==='tarjeta'||p.categoria==='cuenta_bancaria') && p.cuenta_cod) {
      try {
        await fetch('api_cc.php?tipo=bancario&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: p.cuenta_cod, fecha, tipo:'Débito', comprobante: ref,
          descripcion: p.forma_pago, debe:0, haber: p.monto
        })});
      } catch(e) { console.warn('Error cc bancario compra:', e); }
    }
  }
}

async function cp_anular() {
  if (!cp_editId) return;
  if (!confirm('¿Anular este comprobante?')) return;
  try {
    const r = await fetch('api_compras.php?action=anular', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id: cp_editId}),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message||'Error');
    alert('Comprobante anulado.');
    cp_mostrarLista();
  } catch(e) { alert('Error: ' + e.message); }
}

// ============================================================
// TOMAR PROVEEDOR / ARTÍCULO
// ============================================================
async function cp_tomarProveedor(p) {
  document.getElementById('cp-prov-codigo').value = p.Codigo_Unico    || p.Codigo     || '';
  document.getElementById('cp-prov-razon').value  = p.Razon_Social    || '';
  document.getElementById('cp-prov-cuit').value   = p.Numero_de_Cuit  || '';
  document.getElementById('cp-prov-iva').value    = p.Condicion_de_Iva|| '';
  document.getElementById('cp-prov-dir').value    = p.Domicilio       || '';
  cp_marcarInvalido('cp-prov-codigo', false);

  cp_provMoneda = p.Moneda || 'ARS';
  if (!cp_monedasCache) {
    try {
      const rm = await fetch('api_monedas.php?action=listar');
      cp_monedasCache = await rm.json();
    } catch(_) { cp_monedasCache = []; }
  }
  const monInfo = cp_monedasCache.find(m => m.Moneda === cp_provMoneda);
  cp_provCotizacion = monInfo ? parseFloat(monInfo.Cotizacion) || 1 : 1;
}

function cp_tomarArticulo(a) {
  document.getElementById('cp-in-cod').value  = a.Codigo_Unico || '';
  document.getElementById('cp-in-desc').value = a.Descripcion  || '';
  document.getElementById('cp-in-pu').value   = parseFloat(a.Costo || 0).toFixed(2);
  document.getElementById('cp-in-cant').value = '1';
  document.getElementById('cp-in-dsc').value  = '0';
  document.getElementById('cp-in-iva').value  = parseFloat(a.Impuesto || 0).toFixed(2);
  cp_calcInputSub();
  cp_marcarInvalido('cp-in-cod', false);
  document.getElementById('cp-in-cant').focus();
  document.getElementById('cp-in-cant').select();
}

function cp_marcarInvalido(id, invalido) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.borderColor = invalido ? '#ef4444' : '';
  el.style.background  = invalido ? '#fef2f2' : '';
}
