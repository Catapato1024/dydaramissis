// compra_ncredito.js
let cnc_items             = [];
let cnc_editId            = null;
let cnc_formasPagoCache   = null;
let cnc_cuentasBanCache   = null;
let _cnc_datosParaGuardar = null;

function renderCompraNCredito(contenedor) {
  if (window.ingresoProveedorSeleccionado && window._cncEstadoGuardado !== undefined) {
    const prov  = window.ingresoProveedorSeleccionado;
    const state = window._cncEstadoGuardado;
    window.ingresoProveedorSeleccionado = null;
    window._cncEstadoGuardado = undefined;
    cnc_editId = state.editId;
    cnc_items  = state.items;
    cnc_abrirFormulario(state.editId, state, null, prov);
    return;
  }
  if (window.ingresoArticuloSeleccionado && window._cncEstadoGuardado !== undefined) {
    const art   = window.ingresoArticuloSeleccionado;
    const state = window._cncEstadoGuardado;
    window.ingresoArticuloSeleccionado = null;
    window._cncEstadoGuardado = undefined;
    cnc_editId = state.editId;
    cnc_items  = state.items;
    cnc_abrirFormulario(state.editId, state, art, null);
    return;
  }
  cnc_abrirFormulario(null);
}

function cnc_estadoActual() {
  return {
    editId:     cnc_editId,
    items:      JSON.parse(JSON.stringify(cnc_items)),
    tipo:       document.querySelector('.cnc-tipo-btn.activo')?.dataset.tipo || 'A',
    numero:     document.getElementById('cnc-numero')?.value      || '',
    fecha:      document.getElementById('cnc-fecha')?.value       || '',
    condpago:   document.getElementById('cnc-condpago')?.value    || '',
    provCod:    document.getElementById('cnc-prov-codigo')?.value || '',
    provRazon:  document.getElementById('cnc-prov-razon')?.value  || '',
    provCuit:   document.getElementById('cnc-prov-cuit')?.value   || '',
    provIva:    document.getElementById('cnc-prov-iva')?.value    || '',
    provDir:    document.getElementById('cnc-prov-dir')?.value    || '',
    obs:        document.getElementById('cnc-observacion')?.value || '',
  };
}

function cnc_irABMProveedores() {
  window._cncEstadoGuardado            = cnc_estadoActual();
  window.modoSeleccionProveedor        = true;
  window.modoSeleccionProveedorRetorno = 'compra_ncredito';
  window.cargarSeccion('abm_proveedores');
}

function cnc_irABMArticulos() {
  window._cncEstadoGuardado            = cnc_estadoActual();
  window.modoSeleccionArticulo         = true;
  window.modoSeleccionArticuloRetorno  = 'compra_ncredito';
  window.cargarSeccion('abm_articulos');
}

// ============================================================
// LISTADO
// ============================================================
function cnc_mostrarLista(contenedor) {
  contenedor = contenedor || document.getElementById('contenido');
  cnc_editId = null;
  cnc_items  = [];
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <button id="cnc-btn-nuevo" class="btn primario btn-sm">
          <i class="fa-solid fa-plus"></i> Nueva N. Crédito
        </button>
        <input type="text" id="cnc-buscar" class="abm-buscar" placeholder="Buscar por N°, proveedor..." style="width:260px;margin:0;">
      </div>
      <div class="abm-tabla-scroll">
        <table id="cnc-tabla" style="min-width:720px;">
          <thead>
            <tr>
              <th style="width:90px;">Tipo</th>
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
  document.getElementById('cnc-btn-nuevo').onclick = () => cnc_abrirFormulario(null);
  document.getElementById('cnc-buscar').addEventListener('input', cnc_filtrarTabla);
  cnc_cargarLista();
}

let _cnc_lista = [];
async function cnc_cargarLista() {
  try {
    const r = await fetch('api_compras.php?action=listar&tipo_doc=ncredito');
    _cnc_lista = await r.json();
    cnc_filtrarTabla();
  } catch(e) { alert('Error al cargar N. Crédito: ' + e.message); }
}

function cnc_filtrarTabla() {
  const tbody = document.querySelector('#cnc-tabla tbody');
  if (!tbody) return;
  const q   = (document.getElementById('cnc-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  tbody.innerHTML = '';
  _cnc_lista.forEach(f => {
    if (q && !`${f.tipo}${f.numero} ${f.proveedor_razon||''}`.toLowerCase().includes(q)) return;
    const activa = f.estado !== 'anulada';
    const tr = document.createElement('tr');
    if (!activa) tr.style.opacity = '0.55';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td><span style="font-size:.75rem;padding:2px 8px;border-radius:10px;font-weight:600;
        background:#fef3c7;color:#b45309;">N.Créd. ${f.tipo}</span></td>
      <td style="text-align:right;font-weight:600;">${String(f.numero).padStart(5,'0')}</td>
      <td>${f.fecha||''}</td>
      <td>${f.proveedor_razon||''}</td>
      <td style="text-align:right;font-weight:600;">${fmt(f.total)}</td>
      <td style="text-align:center;">
        <span style="font-size:.7rem;padding:2px 7px;border-radius:10px;
          background:${activa?'#dcfce7':'#fee2e2'};color:${activa?'#15803d':'#dc2626'}">
          ${activa?'Activa':'Anulada'}</span>
      </td>
      <td><button class="btn-mini cnc-abrir" data-id="${f.id}"><i class="fa-solid fa-folder-open"></i></button></td>
    `;
    tr.querySelector('.cnc-abrir').onclick = e => { e.stopPropagation(); cnc_abrirFormulario(f.id); };
    tr.ondblclick = () => cnc_abrirFormulario(f.id);
    tbody.appendChild(tr);
  });
  if (!tbody.children.length)
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:24px;">Sin comprobantes</td></tr>`;
}

// ============================================================
// FORMULARIO
// ============================================================
async function cnc_abrirFormulario(id, preState = null, artRetorno = null, provRetorno = null) {
  const contenedor = document.getElementById('contenido');
  cnc_editId = id;
  if (!preState) cnc_items = [];

  const hoy = new Date().toISOString().slice(0,10);

  contenedor.innerHTML = `
    <div class="card vf-card">
      <div class="abm-header">
        <div style="display:flex;gap:6px;align-items:center;">
          <button id="cnc-btn-guardar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Guardar
          </button>
          <button id="cnc-btn-anular" class="btn peligro btn-sm" ${!id?'style="display:none"':''}>
            <i class="fa-solid fa-ban"></i> Anular
          </button>
          <button id="cnc-btn-listado" class="btn btn-sm">
            <i class="fa-solid fa-list"></i> Listado
          </button>
        </div>
      </div>

      <div class="vf-fila vf-cabecera" style="flex-wrap:wrap;gap:8px;">
        <div class="vf-tipo-group">
          <div class="vf-field-lbl">Tipo</div>
          <div class="vf-tipo-btns">
            <button type="button" class="cnc-tipo-btn vf-tipo-btn activo" data-tipo="A">A</button>
            <button type="button" class="cnc-tipo-btn vf-tipo-btn" data-tipo="B">B</button>
            <button type="button" class="cnc-tipo-btn vf-tipo-btn" data-tipo="C">C</button>
          </div>
        </div>
        <div class="vf-field" style="width:145px">
          <label>N° N. Crédito</label>
          <input id="cnc-numero" type="text" readonly placeholder="Auto"
            style="background:#f1f5f9;font-weight:700;color:#b45309;">
        </div>
        <div class="vf-field" style="width:150px">
          <label>Fecha</label>
          <input id="cnc-fecha" type="date" value="${hoy}">
        </div>
        <div class="vf-field" style="flex:1;min-width:120px">
          <label>Condición de Pago</label>
          <input id="cnc-condpago" type="text" maxlength="30" placeholder="Contado">
        </div>
      </div>

      <div class="vf-fila vf-cliente-row">
        <div class="vf-field">
          <label>Proveedor</label>
          <div class="vf-input-btn-group">
            <input id="cnc-prov-codigo" type="text" maxlength="25" placeholder="Código" style="width:100px">
            <button type="button" id="cnc-btn-prov" class="btn secundario btn-sm">
              <i class="fa-solid fa-magnifying-glass"></i>
            </button>
          </div>
        </div>
        <div class="vf-field" style="flex:2;min-width:160px">
          <label>Razón Social</label>
          <input id="cnc-prov-razon" type="text" maxlength="70" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="width:155px">
          <label>CUIT</label>
          <input id="cnc-prov-cuit" type="text" maxlength="20" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="width:170px">
          <label>Condición IVA</label>
          <input id="cnc-prov-iva" type="text" maxlength="30" readonly style="background:#f8fafc;color:#374151;cursor:default;">
        </div>
        <div class="vf-field" style="flex:2;min-width:140px">
          <label>Dirección</label>
          <input id="cnc-prov-dir" type="text" maxlength="100" readonly style="background:#f8fafc;color:#374151;cursor:default;">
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
                <th style="width:130px;text-align:right">Costo Unit.</th>
                <th style="width:70px;text-align:right">Desc.%</th>
                <th style="width:60px;text-align:right">IVA%</th>
                <th style="width:130px;text-align:right">Subtotal</th>
                <th style="width:36px"></th>
              </tr>
            </thead>
            <tbody id="cnc-items-tbody"></tbody>
            <tfoot>
              <tr class="vf-input-row">
                <td>
                  <div class="vf-input-btn-group">
                    <input id="cnc-in-cod" type="text" placeholder="Código" style="flex:1">
                    <button type="button" id="cnc-btn-art" class="btn secundario btn-sm">
                      <i class="fa-solid fa-magnifying-glass"></i>
                    </button>
                  </div>
                </td>
                <td><input id="cnc-in-desc" type="text" placeholder="Descripción" style="width:100%"></td>
                <td><input id="cnc-in-cant" type="number" value="1" min="0.001" step="any" style="width:100%;text-align:right"></td>
                <td><input id="cnc-in-pu"   type="number" value="0" step="0.01" style="width:100%;text-align:right"></td>
                <td><input id="cnc-in-dsc"  type="number" value="0" min="0" max="100" step="0.01" style="width:100%;text-align:right"></td>
                <td><input id="cnc-in-iva"  type="number" value="21" min="0" max="100" step="0.01" style="width:100%;text-align:right"></td>
                <td style="text-align:right;font-weight:600;padding-right:8px" id="cnc-in-sub">0,00</td>
                <td style="text-align:center">
                  <button type="button" id="cnc-btn-add-item" class="btn-mini"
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
          <input id="cnc-observacion" type="text" maxlength="200" style="width:100%;margin-top:3px">
        </div>
        <div class="vf-totales">
          <div class="vf-total-row"><span>Neto:</span><span id="cnc-neto-val">$ 0,00</span></div>
          <div class="vf-total-row"><span>IVA:</span><span id="cnc-iva-val">$ 0,00</span></div>
          <div class="vf-total-row vf-total-final"><span>Total:</span><span id="cnc-total-val">$ 0,00</span></div>
        </div>
      </div>
    </div>

    <!-- MODAL FORMAS DE DEVOLUCIÓN -->
    <div id="cnc-modal-pago" class="modal-overlay" style="display:none">
      <div class="modal-box" style="width:620px">
        <div class="modal-header">
          <span>Formas de Devolución</span>
          <button class="btn-modal-close" id="cnc-modal-pago-cerrar">&times;</button>
        </div>
        <div style="padding:16px 16px 8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;
               padding:12px 16px;background:#fef3c7;border-radius:8px;border:1px solid #fde68a;margin-bottom:16px;">
            <span style="font-weight:600;color:#b45309;">Total a acreditar:</span>
            <span id="cnc-pago-total-lbl" style="font-size:1.2rem;font-weight:700;color:#b45309;">$ 0,00</span>
          </div>
          <div id="cnc-pago-rows" style="display:flex;flex-direction:column;gap:8px;min-height:34px;"></div>
          <button type="button" id="cnc-pago-agregar" class="btn secundario btn-sm" style="margin-top:10px;">
            <i class="fa-solid fa-plus"></i> Agregar forma
          </button>
          <div style="margin-top:14px;padding:10px 14px;background:#f8fafc;border-radius:8px;border:1px solid #e2e8f0;font-size:.9rem;">
            <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
              <span style="color:#64748b;">Total ingresado:</span>
              <span id="cnc-pago-ingresado" style="font-weight:600;">$ 0,00</span>
            </div>
            <div style="display:flex;justify-content:space-between;">
              <span style="color:#64748b;">Diferencia:</span>
              <span id="cnc-pago-diferencia" style="font-weight:600;">$ 0,00</span>
            </div>
          </div>
        </div>
        <div style="padding:12px 16px;display:flex;gap:8px;justify-content:flex-end;border-top:1px solid #e2e8f0;margin-top:8px;">
          <button type="button" id="cnc-pago-cancelar" class="btn btn-sm">Cancelar</button>
          <button type="button" id="cnc-pago-confirmar" class="btn primario btn-sm">
            <i class="fa-solid fa-floppy-disk"></i> Confirmar y Guardar
          </button>
        </div>
      </div>
    </div>
  `;

  cnc_wireFormulario(id, preState, artRetorno, provRetorno);
}

// ============================================================
// WIRING
// ============================================================
function cnc_wireFormulario(id, preState, artRetorno, provRetorno) {
  document.querySelectorAll('.cnc-tipo-btn').forEach(btn =>
    btn.addEventListener('click', async () => {
      document.querySelectorAll('.cnc-tipo-btn').forEach(b => b.classList.remove('activo'));
      btn.classList.add('activo');
      if (!id) await cnc_fetchNumero(btn.dataset.tipo);
    })
  );

  ['cnc-in-cant','cnc-in-pu','cnc-in-dsc'].forEach(fid =>
    document.getElementById(fid)?.addEventListener('input', cnc_calcInputSub)
  );
  document.getElementById('cnc-in-dsc').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); cnc_addItem(); }
  });
  document.getElementById('cnc-btn-add-item').onclick = cnc_addItem;

  const inpArt = document.getElementById('cnc-in-cod');
  inpArt.addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cod = inpArt.value.trim();
    if (!cod) return;
    try {
      const r   = await fetch('api_articulos.php?action=listar');
      const arts = await r.json();
      const a   = arts.find(x => String(x.Codigo_Unico).toLowerCase() === cod.toLowerCase());
      if (a) { cnc_marcarInvalido('cnc-in-cod', false); cnc_tomarArticulo(a); }
      else   { cnc_marcarInvalido('cnc-in-cod', true); }
    } catch(_) {}
  });
  inpArt.addEventListener('input', () => cnc_marcarInvalido('cnc-in-cod', false));

  const inpProv = document.getElementById('cnc-prov-codigo');
  inpProv.addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const cod = inpProv.value.trim();
    if (!cod) return;
    try {
      const r    = await fetch('api_proveedores.php?action=listar');
      const lista = await r.json();
      const p    = lista.find(x => String(x.Codigo_Unico).toLowerCase() === cod.toLowerCase());
      if (p) { cnc_marcarInvalido('cnc-prov-codigo', false); cnc_tomarProveedor(p); }
      else   { cnc_marcarInvalido('cnc-prov-codigo', true); }
    } catch(_) {}
  });
  inpProv.addEventListener('input', () => cnc_marcarInvalido('cnc-prov-codigo', false));

  document.getElementById('cnc-btn-prov').onclick = cnc_irABMProveedores;
  document.getElementById('cnc-btn-art').onclick  = cnc_irABMArticulos;
  document.getElementById('cnc-btn-guardar').onclick = cnc_guardar;
  document.getElementById('cnc-btn-listado').onclick  = () => cnc_mostrarLista();
  document.getElementById('cnc-btn-anular').onclick   = cnc_anular;

  const _cerrar = () => {
    document.getElementById('cnc-modal-pago').style.display = 'none';
    _cnc_datosParaGuardar = null;
  };
  document.getElementById('cnc-modal-pago-cerrar').onclick = _cerrar;
  document.getElementById('cnc-pago-cancelar').onclick     = _cerrar;
  document.getElementById('cnc-pago-agregar').onclick      = () => cnc_agregarFilaPago();
  document.getElementById('cnc-pago-confirmar').onclick    = cnc_pagoConfirmar;
  document.addEventListener('keydown', function cncEsc(e) {
    if (e.key === 'Escape') { const m = document.getElementById('cnc-modal-pago'); if (m) m.style.display = 'none'; }
  });

  if (preState) {
    cnc_restaurarEstado(preState, artRetorno, provRetorno);
  } else if (id) {
    cnc_cargarComprobante(id);
  } else {
    cnc_fetchNumero('A');
  }
}

async function cnc_restaurarEstado(state, artRetorno, provRetorno) {
  document.querySelectorAll('.cnc-tipo-btn').forEach(b =>
    b.classList.toggle('activo', b.dataset.tipo === state.tipo)
  );
  document.getElementById('cnc-numero').value      = state.numero   || '';
  document.getElementById('cnc-fecha').value       = state.fecha    || '';
  document.getElementById('cnc-condpago').value    = state.condpago || '';
  document.getElementById('cnc-observacion').value = state.obs      || '';
  document.getElementById('cnc-prov-codigo').value = state.provCod  || '';
  document.getElementById('cnc-prov-razon').value  = state.provRazon|| '';
  document.getElementById('cnc-prov-cuit').value   = state.provCuit || '';
  document.getElementById('cnc-prov-iva').value    = state.provIva  || '';
  document.getElementById('cnc-prov-dir').value    = state.provDir  || '';
  if (provRetorno) cnc_tomarProveedor(provRetorno);
  if (artRetorno)  cnc_tomarArticulo(artRetorno);
  cnc_renderItems();
  cnc_recalcTotales();
}

// ============================================================
// NÚMERO / ITEMS / TOTALES
// ============================================================
async function cnc_fetchNumero(tipo) {
  try {
    const r = await fetch(`api_compras.php?action=siguiente_numero&tipo=${tipo}&tipo_doc=ncredito`);
    const d = await r.json();
    const el = document.getElementById('cnc-numero');
    if (el) el.value = String(d.siguiente || 1).padStart(5,'0');
  } catch(_) {}
}

function cnc_calcInputSub() {
  const cant = parseFloat(document.getElementById('cnc-in-cant')?.value || 0);
  const pu   = parseFloat(document.getElementById('cnc-in-pu')?.value   || 0);
  const dp   = parseFloat(document.getElementById('cnc-in-dsc')?.value  || 0);
  const el   = document.getElementById('cnc-in-sub');
  if (el) el.textContent = (cant * pu * (1 - dp / 100)).toLocaleString('es-AR',{minimumFractionDigits:2});
}

function cnc_addItem() {
  const desc = document.getElementById('cnc-in-desc').value.trim();
  if (!desc) { document.getElementById('cnc-in-desc').focus(); return; }
  const cant = parseFloat(document.getElementById('cnc-in-cant').value || 1);
  const pu   = parseFloat(document.getElementById('cnc-in-pu').value   || 0);
  const dp   = parseFloat(document.getElementById('cnc-in-dsc').value  || 0);
  cnc_items.push({
    codigo: document.getElementById('cnc-in-cod').value.trim(),
    descripcion: desc, cantidad: cant, precio_unitario: pu,
    descuento_pct: dp, subtotal: parseFloat((cant * pu * (1 - dp/100)).toFixed(2)),
    impuesto_pct: parseFloat(document.getElementById('cnc-in-iva').value || 0),
  });
  ['cnc-in-cod','cnc-in-desc'].forEach(fid => { const el = document.getElementById(fid); if(el) el.value=''; });
  document.getElementById('cnc-in-cant').value = '1';
  document.getElementById('cnc-in-pu').value   = '0';
  document.getElementById('cnc-in-dsc').value  = '0';
  document.getElementById('cnc-in-iva').value  = '21';
  document.getElementById('cnc-in-sub').textContent = '0,00';
  document.getElementById('cnc-in-cod').focus();
  cnc_renderItems();
  cnc_recalcTotales();
}

function cnc_renderItems() {
  const tbody = document.getElementById('cnc-items-tbody');
  if (!tbody) return;
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  tbody.innerHTML = '';
  cnc_items.forEach((it, idx) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${it.codigo||''}</td><td>${it.descripcion}</td>
      <td style="text-align:right">${fmt(it.cantidad)}</td>
      <td style="text-align:right">${fmt(it.precio_unitario)}</td>
      <td style="text-align:right">${fmt(it.descuento_pct)}</td>
      <td style="text-align:right">${parseFloat(it.impuesto_pct||0)}</td>
      <td style="text-align:right;font-weight:600">${fmt(it.subtotal)}</td>
      <td style="text-align:center">
        <button class="btn-mini cnc-del" data-idx="${idx}"
          style="background:#fee2e2;color:#dc2626;border-color:#fca5a5">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </td>`;
    tr.querySelector('.cnc-del').onclick = e => {
      cnc_items.splice(parseInt(e.currentTarget.dataset.idx), 1);
      cnc_renderItems(); cnc_recalcTotales();
    };
    tbody.appendChild(tr);
  });
}

function cnc_recalcTotales() {
  let neto = 0, iva = 0, total = 0;
  cnc_items.forEach(it => {
    const sub = parseFloat(it.subtotal || 0);
    const fac = 1 + (parseFloat(it.impuesto_pct || 0) / 100);
    const n   = fac > 0 ? sub / fac : sub;
    neto += n; iva += sub - n; total += sub;
  });
  const fmt = v => '$ ' + v.toLocaleString('es-AR',{minimumFractionDigits:2});
  const n = document.getElementById('cnc-neto-val');  if(n) n.textContent = fmt(neto);
  const i = document.getElementById('cnc-iva-val');   if(i) i.textContent = fmt(iva);
  const t = document.getElementById('cnc-total-val'); if(t) t.textContent = fmt(total);
}

// ============================================================
// CARGAR EXISTENTE
// ============================================================
async function cnc_cargarComprobante(id) {
  try {
    const r = await fetch(`api_compras.php?action=obtener&id=${id}`);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const f = await r.json();
    document.querySelectorAll('.cnc-tipo-btn').forEach(b =>
      b.classList.toggle('activo', b.dataset.tipo === f.tipo)
    );
    document.getElementById('cnc-numero').value      = String(f.numero).padStart(5,'0');
    document.getElementById('cnc-fecha').value       = f.fecha || '';
    document.getElementById('cnc-condpago').value    = f.condicion_pago || '';
    document.getElementById('cnc-prov-codigo').value = f.proveedor_codigo || '';
    document.getElementById('cnc-prov-razon').value  = f.proveedor_razon  || '';
    document.getElementById('cnc-prov-cuit').value   = f.proveedor_cuit   || '';
    document.getElementById('cnc-prov-iva').value    = f.proveedor_iva    || '';
    document.getElementById('cnc-prov-dir').value    = f.proveedor_dir    || '';
    document.getElementById('cnc-observacion').value = f.observacion || '';
    cnc_items = (f.items||[]).map(it => ({
      codigo: it.codigo||'', descripcion: it.descripcion||'',
      cantidad: parseFloat(it.cantidad), precio_unitario: parseFloat(it.precio_unitario),
      descuento_pct: parseFloat(it.descuento_pct), subtotal: parseFloat(it.subtotal),
      impuesto_pct: parseFloat(it.impuesto_pct||0),
    }));
    cnc_renderItems();
    cnc_recalcTotales();
    if (f.estado === 'anulada') {
      document.querySelectorAll('.vf-card input,.vf-card select,.vf-card textarea').forEach(el => el.disabled = true);
      document.getElementById('cnc-btn-guardar').disabled = true;
      document.getElementById('cnc-btn-anular').disabled  = true;
    }
  } catch(e) { alert('Error al cargar comprobante: ' + e.message); }
}

// ============================================================
// GUARDAR
// ============================================================
async function cnc_guardar() {
  const tipo  = document.querySelector('.cnc-tipo-btn.activo')?.dataset.tipo || 'A';
  const fecha = document.getElementById('cnc-fecha').value;
  if (!fecha)               { alert('Ingrese la fecha.'); return; }
  if (cnc_items.length===0) { alert('Agregue al menos un artículo.'); return; }

  let _neto = 0, _iva = 0, _total = 0;
  cnc_items.forEach(it => {
    const sub = parseFloat(it.subtotal||0);
    const fac = 1 + (parseFloat(it.impuesto_pct||0)/100);
    const n   = fac > 0 ? sub/fac : sub;
    _neto += n; _iva += sub-n; _total += sub;
  });

  const datos = {
    id:               cnc_editId || undefined,
    tipo_doc:         'ncredito', tipo, fecha,
    proveedor_codigo: document.getElementById('cnc-prov-codigo').value.trim(),
    proveedor_razon:  document.getElementById('cnc-prov-razon').value.trim(),
    proveedor_cuit:   document.getElementById('cnc-prov-cuit').value.trim(),
    proveedor_iva:    document.getElementById('cnc-prov-iva').value.trim(),
    proveedor_dir:    document.getElementById('cnc-prov-dir').value.trim(),
    condicion_pago:   document.getElementById('cnc-condpago').value.trim(),
    neto: parseFloat(_neto.toFixed(2)),
    iva_pct: 0, iva_monto: parseFloat(_iva.toFixed(2)),
    total: parseFloat(_total.toFixed(2)),
    observacion: document.getElementById('cnc-observacion').value.trim(),
    estado: 'activa', items: cnc_items,
  };

  await cnc_abrirModalPago(datos.total, datos);
}

async function cnc_abrirModalPago(total, datos) {
  _cnc_datosParaGuardar = datos;
  if (!cnc_formasPagoCache) {
    try { const r = await fetch('api_tablas.php?tipo=formas_pago'); cnc_formasPagoCache = await r.json(); }
    catch(_) { cnc_formasPagoCache = []; }
  }
  if (!cnc_cuentasBanCache) {
    try { const r = await fetch('api_cuentas_bancarias.php?action=listar'); cnc_cuentasBanCache = await r.json(); }
    catch(_) { cnc_cuentasBanCache = []; }
  }
  const modal = document.getElementById('cnc-modal-pago');
  modal.dataset.total = total;
  document.getElementById('cnc-pago-total-lbl').textContent =
    '$ ' + parseFloat(total||0).toLocaleString('es-AR',{minimumFractionDigits:2});
  document.getElementById('cnc-pago-rows').innerHTML = '';
  cnc_agregarFilaPago(total);
  cnc_recalcPago();
  modal.style.display = 'flex';
}

function cnc_agregarFilaPago(montoSugerido) {
  const modal = document.getElementById('cnc-modal-pago');
  const total = parseFloat(modal?.dataset.total || 0);
  if (montoSugerido === undefined) {
    let ing = 0;
    document.querySelectorAll('.cnc-pago-monto').forEach(inp => ing += parseFloat(inp.value||0));
    montoSugerido = Math.max(0, parseFloat((total - ing).toFixed(2)));
  }
  const cuentaOpts = (cnc_cuentasBanCache||[]).map(c =>
    `<option value="${c.Codigo}">${c.Banco}${c.Tipo?' - '+c.Tipo:''}${c.Numero_Cuenta?' · '+c.Numero_Cuenta:''}</option>`
  ).join('');
  const div = document.createElement('div');
  div.style.cssText = 'display:grid;grid-template-columns:155px 1fr 130px 32px;gap:8px;align-items:center;margin-bottom:6px;';
  div.innerHTML = `
    <select class="cnc-pago-tipo" style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
      <option value="efectivo">Efectivo</option>
      <option value="cuenta_corriente">Cuenta Corriente</option>
      <option value="tarjeta">Tarjeta</option>
      <option value="cuenta_bancaria">Cuenta Bancaria</option>
    </select>
    <select class="cnc-pago-cuenta" style="height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;visibility:hidden;pointer-events:none;">
      <option value="">-- Cuenta --</option>${cuentaOpts}
    </select>
    <input type="number" class="cnc-pago-monto" step="0.01" min="0" value="${parseFloat(montoSugerido).toFixed(2)}"
      style="height:34px;text-align:right;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;width:100%;">
    <button type="button" class="btn-mini cnc-pago-quitar" style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
      <i class="fa-solid fa-xmark"></i>
    </button>`;
  div.querySelector('.cnc-pago-monto').addEventListener('input', cnc_recalcPago);
  div.querySelector('.cnc-pago-tipo').addEventListener('change', () => {
    const tipo  = div.querySelector('.cnc-pago-tipo').value;
    const sel   = div.querySelector('.cnc-pago-cuenta');
    const needs = tipo === 'tarjeta' || tipo === 'cuenta_bancaria';
    sel.style.visibility    = needs ? 'visible' : 'hidden';
    sel.style.pointerEvents = needs ? 'auto'    : 'none';
    if (!needs) sel.value = '';
  });
  div.querySelector('.cnc-pago-quitar').addEventListener('click', () => { div.remove(); cnc_recalcPago(); });
  document.getElementById('cnc-pago-rows').appendChild(div);
}

function cnc_recalcPago() {
  const total = parseFloat(document.getElementById('cnc-modal-pago')?.dataset.total || 0);
  let ing = 0;
  document.querySelectorAll('.cnc-pago-monto').forEach(inp => ing += parseFloat(inp.value||0));
  ing = parseFloat(ing.toFixed(2));
  const dif = parseFloat((ing - total).toFixed(2));
  const fmt = v => '$ ' + Math.abs(v).toLocaleString('es-AR',{minimumFractionDigits:2});
  const elI = document.getElementById('cnc-pago-ingresado');
  const elD = document.getElementById('cnc-pago-diferencia');
  if (elI) elI.textContent = '$ ' + ing.toLocaleString('es-AR',{minimumFractionDigits:2});
  if (elD) { elD.textContent = (dif<0?'- ':'')+fmt(dif); elD.style.color = dif<0?'#dc2626':dif>0?'#16a34a':'#374151'; }
}

async function cnc_pagoConfirmar() {
  const datos = _cnc_datosParaGuardar;
  if (!datos) return;
  const tLabel = { efectivo:'Efectivo', cuenta_corriente:'Cuenta Corriente', tarjeta:'Tarjeta', cuenta_bancaria:'Cuenta Bancaria' };
  const pagos  = [];
  document.querySelectorAll('#cnc-pago-rows > div').forEach(row => {
    const cat    = row.querySelector('.cnc-pago-tipo')?.value || 'efectivo';
    const monto  = parseFloat(row.querySelector('.cnc-pago-monto')?.value || 0);
    const cuenta = row.querySelector('.cnc-pago-cuenta')?.value || '';
    pagos.push({ forma_pago: tLabel[cat]||cat, monto, categoria: cat, cuenta_cod: cuenta });
  });
  if (!pagos.length) { alert('Ingresá al menos una forma de devolución.'); return; }
  datos.pagos = pagos.map(p => ({ forma_pago: p.forma_pago, monto: p.monto }));

  try {
    const r = await fetch('api_compras.php?action=guardar', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');

    document.getElementById('cnc-modal-pago').style.display = 'none';
    _cnc_datosParaGuardar = null;

    cnc_routePayments(pagos, datos, d.compra);

    cnc_editId = null; cnc_items = [];
    cnc_abrirFormulario(null);

    const comp = d.compra;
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
          <button id="cnc-conf-ok" style="padding:7px 24px;background:#b45309;color:#fff;border:none;border-radius:7px;font-size:.88rem;cursor:pointer;font-weight:600;">Aceptar</button>
        </div>
      </div>`;
    const cerrar = () => document.body.removeChild(overlay);
    overlay.querySelector('#cnc-conf-ok').addEventListener('click', cerrar);
    overlay.addEventListener('click', e => { if (e.target === overlay) cerrar(); });
    document.body.appendChild(overlay);
  } catch(e) { alert('Error: ' + e.message); }
}

// ============================================================
// ROUTE PAYMENTS — inverso a compra_facturas
// caja: positivo (el proveedor nos devuelve dinero)
// CC proveedor: debe (reduce lo que le debemos)
// ============================================================
async function cnc_routePayments(pagos, datos, comp) {
  const fecha   = datos.fecha;
  const ref     = `N.Créd. ${datos.tipo}${String(comp?.numero||'').padStart(5,'0')}`;
  const provCod = datos.proveedor_codigo;
  const h       = {'Content-Type':'application/json'};
  const col     = { efectivo:'efectivo', cuenta_corriente:'cuenta_corriente', tarjeta:'tarjetas', cuenta_bancaria:'transferencia' };

  for (const p of pagos) {
    if (!p.monto || p.monto <= 0) continue;

    // 1. Caja — positivo (recuperamos dinero del proveedor)
    try {
      const c = col[p.categoria] || 'efectivo';
      await fetch('api_caja.php?action=guardar', {method:'POST', headers:h, body: JSON.stringify({
        fecha, cliente_razon: datos.proveedor_razon||'',
        descripcion: ref,
        efectivo:         c==='efectivo'         ? p.monto : 0,
        transferencia:    c==='transferencia'    ? p.monto : 0,
        tarjetas:         c==='tarjetas'         ? p.monto : 0,
        cuenta_corriente: c==='cuenta_corriente' ? p.monto : 0,
        gastos:0, retiros:0, importe_usd:0, costo_ars:0, cotizacion:1
      })});
    } catch(e) { console.warn('Error caja NC compra:', e); }

    // 2. CC proveedor — debe (reduce lo que le debemos)
    if (p.categoria === 'cuenta_corriente' && provCod) {
      try {
        await fetch('api_cc.php?tipo=proveedores&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: provCod, fecha, tipo: 'N. Crédito', comprobante: ref,
          descripcion: datos.proveedor_razon||'', moneda:'2', cotizacion:1,
          debe: p.monto, haber: 0
        })});
      } catch(e) { console.warn('Error cc proveedores NC:', e); }
    }

    // 3. Cuenta bancaria — debe
    if ((p.categoria==='tarjeta'||p.categoria==='cuenta_bancaria') && p.cuenta_cod) {
      try {
        await fetch('api_cc.php?tipo=bancario&action=agregar', {method:'POST', headers:h, body: JSON.stringify({
          cod: p.cuenta_cod, fecha, tipo: 'Crédito', comprobante: ref,
          descripcion: p.forma_pago, debe: p.monto, haber: 0
        })});
      } catch(e) { console.warn('Error cc bancario NC compra:', e); }
    }
  }
}

async function cnc_anular() {
  if (!cnc_editId) return;
  if (!confirm('¿Anular esta N. Crédito? Esta acción no se puede deshacer.')) return;
  try {
    const r = await fetch('api_compras.php?action=anular', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({id: cnc_editId}),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message||'Error');
    alert('N. Crédito anulada.');
    renderCompraNCredito(document.getElementById('contenido'));
  } catch(e) { alert('Error: ' + e.message); }
}

function cnc_tomarProveedor(p) {
  document.getElementById('cnc-prov-codigo').value = p.Codigo_Unico    || p.Codigo     || '';
  document.getElementById('cnc-prov-razon').value  = p.Razon_Social    || '';
  document.getElementById('cnc-prov-cuit').value   = p.Numero_de_Cuit  || '';
  document.getElementById('cnc-prov-iva').value    = p.Condicion_de_Iva|| '';
  document.getElementById('cnc-prov-dir').value    = p.Domicilio       || '';
  cnc_marcarInvalido('cnc-prov-codigo', false);
}

function cnc_tomarArticulo(a) {
  document.getElementById('cnc-in-cod').value  = a.Codigo_Unico || '';
  document.getElementById('cnc-in-desc').value = a.Descripcion  || '';
  document.getElementById('cnc-in-pu').value   = parseFloat(a.Costo || 0).toFixed(2);
  document.getElementById('cnc-in-cant').value = '1';
  document.getElementById('cnc-in-dsc').value  = '0';
  document.getElementById('cnc-in-iva').value  = parseFloat(a.Impuesto || 0).toFixed(2);
  cnc_calcInputSub();
  cnc_marcarInvalido('cnc-in-cod', false);
  document.getElementById('cnc-in-cant').focus();
  document.getElementById('cnc-in-cant').select();
}

function cnc_marcarInvalido(id, invalido) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.borderColor = invalido ? '#ef4444' : '';
  el.style.background  = invalido ? '#fef2f2' : '';
}
