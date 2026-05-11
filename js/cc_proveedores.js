// cc_proveedores.js
let ccProv_movimientos     = [];
let ccProv_codActual       = '';
let ccProv_cache           = null;
let ccProv_monedas         = [];   // [{moneda, cotizacion, descripcion}]
let ccProv_monedaProveedor = 'ARS';

const ccProv_tipos = ['Factura Compra','N. Crédito Compra','Pago','Ajuste Débito','Ajuste Crédito','Apertura'];

function renderCCProveedores(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">

      <!-- SELECTOR DE PROVEEDOR -->
      <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px;">
        <div class="vf-field" style="width:130px;">
          <label style="font-size:.8rem;color:#64748b;">Código Proveedor</label>
          <div class="vf-input-btn-group">
            <input type="text" id="ccProv-cod" maxlength="10" style="width:80px;">
            <button type="button" id="ccProv-btn-buscar" class="btn secundario btn-sm" title="Buscar proveedor">
              <i class="fa-solid fa-magnifying-glass"></i>
            </button>
          </div>
        </div>
        <div class="vf-field" style="flex:1;min-width:200px;">
          <label style="font-size:.8rem;color:#64748b;">Razón Social</label>
          <input type="text" id="ccProv-razon" readonly style="background:#f8fafc;color:#374151;cursor:default;width:100%;">
        </div>
        <div style="padding:4px 16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;
             display:flex;flex-direction:column;align-items:center;min-width:150px;">
          <span id="ccProv-saldo-moneda-lbl" style="font-size:.75rem;color:#64748b;">Saldo</span>
          <span id="ccProv-saldo-lbl" style="font-size:1.15rem;font-weight:700;color:#1e40af;">0,00</span>
        </div>
      </div>

      <!-- BOTONES -->
      <div class="abm-header" style="margin-bottom:0;">
        <div style="display:flex;gap:6px;">
          <button type="button" id="ccProv-btn-nuevo" class="btn secundario btn-sm" disabled>
            <i class="fa-solid fa-plus"></i> Nuevo Movimiento
          </button>
        </div>
        <input type="text" id="ccProv-buscar" class="abm-buscar" placeholder="Buscar..." style="width:220px;margin:0;">
      </div>

      <!-- FORMULARIO DE MOVIMIENTO (oculto) -->
      <div id="ccProv-form-panel" style="display:none;background:#f8fafc;border:1px solid #e2e8f0;
           border-radius:8px;padding:14px;margin:10px 0;">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
          <div class="ing-field" style="width:145px;">
            <label>Fecha</label>
            <input type="date" id="ccProv-fecha">
          </div>
          <div class="ing-field" style="width:180px;">
            <label>Tipo</label>
            <select id="ccProv-tipo" style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
              ${ccProv_tipos.map(t => `<option value="${t}">${t}</option>`).join('')}
            </select>
          </div>
          <div class="ing-field" style="width:150px;">
            <label>Moneda</label>
            <select id="ccProv-moneda" style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;"></select>
          </div>
          <div class="ing-field" style="width:130px;">
            <label>Cotización ARS</label>
            <input type="number" id="ccProv-cotizacion" step="0.000001" min="0" value="1"
              style="text-align:right;" title="Valor congelado al momento de la operación">
          </div>
          <div class="ing-field" style="width:120px;">
            <label>Debe</label>
            <input type="number" id="ccProv-debe" step="0.01" min="0" value="0" style="text-align:right;">
          </div>
          <div class="ing-field" style="width:120px;">
            <label>Haber</label>
            <input type="number" id="ccProv-haber" step="0.01" min="0" value="0" style="text-align:right;">
          </div>
          <div class="ing-field" style="width:130px;">
            <label>Comprobante</label>
            <input type="text" id="ccProv-comprobante" maxlength="30">
          </div>
          <div class="ing-field" style="flex:1;min-width:160px;">
            <label>Descripción</label>
            <input type="text" id="ccProv-descripcion" maxlength="100">
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" id="ccProv-btn-guardar-mov" class="btn primario btn-sm">
              <i class="fa-solid fa-floppy-disk"></i> Guardar
            </button>
            <button type="button" id="ccProv-btn-cancelar-mov" class="btn btn-sm">Cancelar</button>
          </div>
        </div>
        <!-- Preview ARS -->
        <div id="ccProv-preview-ars" style="margin-top:8px;font-size:.82rem;color:#64748b;display:none;">
          Equivalente ARS → Debe: <strong id="ccProv-prev-debe-ars">0,00</strong>
          &nbsp;|&nbsp; Haber: <strong id="ccProv-prev-haber-ars">0,00</strong>
        </div>
      </div>

      <!-- TABLA -->
      <div class="abm-tabla-scroll">
        <table id="tabla-ccProv" style="min-width:900px;font-size:.83rem;">
          <thead>
            <tr>
              <th style="width:100px;">Fecha</th>
              <th style="width:130px;">Tipo</th>
              <th style="width:95px;">Comprobante</th>
              <th>Descripción</th>
              <th style="width:70px;text-align:center;">Moneda</th>
              <th style="width:120px;text-align:right;">Debe</th>
              <th style="width:120px;text-align:right;">Haber</th>
              <th style="width:140px;text-align:right;font-weight:700;">Saldo</th>
              <th style="width:36px;"></th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>

    </div>
  `;

  document.getElementById('ccProv-fecha').value = new Date().toISOString().slice(0,10);

  document.getElementById('ccProv-btn-buscar').onclick      = ccProv_irABuscarProveedor;
  document.getElementById('ccProv-btn-nuevo').onclick       = ccProv_abrirFormMov;
  document.getElementById('ccProv-btn-guardar-mov').onclick = ccProv_guardarMov;
  document.getElementById('ccProv-btn-cancelar-mov').onclick = () => {
    document.getElementById('ccProv-form-panel').style.display = 'none';
  };
  document.getElementById('ccProv-buscar').addEventListener('input', ccProv_renderTabla);

  document.getElementById('ccProv-cod').addEventListener('keydown', e => {
    if (e.key === 'Enter') ccProv_cargarPorCodigo(document.getElementById('ccProv-cod').value.trim());
  });
  document.getElementById('ccProv-cod').addEventListener('blur', () => {
    const cod = document.getElementById('ccProv-cod').value.trim();
    if (cod) ccProv_cargarPorCodigo(cod);
  });

  // Cambio de moneda → actualizar cotización
  document.getElementById('ccProv-moneda').addEventListener('change', ccProv_alCambiarMoneda);
  // Cambio de fecha → recargar cotizaciones históricas
  document.getElementById('ccProv-fecha').addEventListener('change', () => ccProv_cargarCotizaciones());
  // Preview ARS en tiempo real
  ['ccProv-debe','ccProv-haber','ccProv-cotizacion'].forEach(id =>
    document.getElementById(id).addEventListener('input', ccProv_actualizarPreviewArs)
  );

  ccProv_cargarCotizaciones();

  if (window._ccProvRetorno) {
    const prov = window._ccProvRetorno;
    window._ccProvRetorno = null;
    ccProv_tomarProveedor(prov);
  }
}

async function ccProv_cargarCotizaciones() {
  const fecha = document.getElementById('ccProv-fecha')?.value || new Date().toISOString().slice(0,10);
  try {
    const r = await fetch(`api_cc.php?tipo=proveedores&action=cotizaciones&fecha=${fecha}`);
    ccProv_monedas = await r.json();
    const sel = document.getElementById('ccProv-moneda');
    if (!sel) return;
    const valActual = sel.value;
    sel.innerHTML = '';
    ccProv_monedas.forEach(m => {
      const opt = document.createElement('option');
      opt.value       = m.moneda;
      opt.textContent = m.descripcion || m.moneda;
      sel.appendChild(opt);
    });
    // Default: pesos (cotizacion=1)
    const pesos = ccProv_monedas.find(m => parseFloat(m.cotizacion) === 1 || m.descripcion?.toUpperCase().includes('PESO'));
    if (valActual) sel.value = valActual;
    else if (pesos) sel.value = pesos.moneda;
    ccProv_alCambiarMoneda();
  } catch(_) {}
}

function ccProv_alCambiarMoneda() {
  const sel = document.getElementById('ccProv-moneda');
  if (!sel) return;
  const m = ccProv_monedas.find(x => x.moneda === sel.value);
  if (m) document.getElementById('ccProv-cotizacion').value = parseFloat(m.cotizacion).toFixed(2);
  ccProv_actualizarPreviewArs();
}

function ccProv_actualizarPreviewArs() {
  const cotiz  = parseFloat(document.getElementById('ccProv-cotizacion')?.value || 1);
  const debe   = parseFloat(document.getElementById('ccProv-debe')?.value  || 0);
  const haber  = parseFloat(document.getElementById('ccProv-haber')?.value || 0);
  const fmt    = v => v.toLocaleString('es-AR', {minimumFractionDigits:2});
  const panel  = document.getElementById('ccProv-preview-ars');
  const moneda = document.getElementById('ccProv-moneda')?.value;
  const pesos  = ccProv_monedas.find(m => parseFloat(m.cotizacion) === 1 || m.descripcion?.toUpperCase().includes('PESO'));
  const esPesos = pesos && moneda === pesos.moneda;
  if (panel) panel.style.display = esPesos ? 'none' : '';
  const elD = document.getElementById('ccProv-prev-debe-ars');
  const elH = document.getElementById('ccProv-prev-haber-ars');
  if (elD) elD.textContent = fmt(debe  * cotiz);
  if (elH) elH.textContent = fmt(haber * cotiz);
}

function ccProv_irABuscarProveedor() {
  window.modoSeleccionProveedor        = true;
  window.modoSeleccionProveedorRetorno = 'cc_proveedores';
  window.cargarSeccion('abm_proveedores');
}

async function ccProv_cargarPorCodigo(cod) {
  if (!ccProv_cache) {
    try { const r = await fetch('api_proveedores.php?action=listar'); ccProv_cache = await r.json(); }
    catch(_) { return; }
  }
  const prov = ccProv_cache.find(x => String(x.Codigo_Unico || x.Codigo || '').toLowerCase() === cod.toLowerCase());
  if (prov) ccProv_tomarProveedor(prov);
  else { document.getElementById('ccProv-razon').value = '(no encontrado)'; ccProv_limpiarTabla(); }
}

function ccProv_tomarProveedor(prov) {
  const cod = prov.Codigo_Unico || prov.Codigo || '';
  ccProv_codActual       = String(cod);
  ccProv_monedaProveedor = prov.Moneda || 'ARS';
  document.getElementById('ccProv-cod').value   = cod;
  document.getElementById('ccProv-razon').value = prov.Razon_Social || prov.Nombre || prov.nombre || '';
  document.getElementById('ccProv-btn-nuevo').disabled = false;

  // Actualizar label de saldo con la moneda del proveedor
  const monDesc = ccProv_monedas.find(x => x.moneda === ccProv_monedaProveedor)?.descripcion
                  || ccProv_monedaProveedor || 'ARS';
  const saldoMonLbl = document.getElementById('ccProv-saldo-moneda-lbl');
  if (saldoMonLbl) saldoMonLbl.textContent = 'Saldo en ' + monDesc;

  ccProv_cargarMovimientos();
}

async function ccProv_cargarMovimientos() {
  if (!ccProv_codActual) return;
  try {
    const r = await fetch(`api_cc.php?tipo=proveedores&action=listar&cod=${encodeURIComponent(ccProv_codActual)}`);
    ccProv_movimientos = await r.json();
    ccProv_renderTabla();
    ccProv_actualizarSaldo();
  } catch(e) { alert('Error al cargar movimientos: ' + e.message); }
}

function ccProv_actualizarSaldo() {
  const lbl = document.getElementById('ccProv-saldo-lbl');
  if (!lbl) return;
  const saldo = ccProv_movimientos.reduce((acc, m) => acc + parseFloat(m.debe||0) - parseFloat(m.haber||0), 0);
  lbl.textContent = saldo.toLocaleString('es-AR', {minimumFractionDigits:2});
  lbl.style.color = saldo < 0 ? '#dc2626' : saldo > 0 ? '#1e40af' : '#374151';
}

function ccProv_abrirFormMov() {
  document.getElementById('ccProv-form-panel').style.display = '';
  document.getElementById('ccProv-debe').value        = '0';
  document.getElementById('ccProv-haber').value       = '0';
  document.getElementById('ccProv-comprobante').value = '';
  document.getElementById('ccProv-descripcion').value = '';
  document.getElementById('ccProv-fecha').value       = new Date().toISOString().slice(0,10);
  ccProv_cargarCotizaciones().then(() => {
    const sel = document.getElementById('ccProv-moneda');
    if (sel && ccProv_monedaProveedor) {
      sel.value = ccProv_monedaProveedor;
      ccProv_alCambiarMoneda();
    }
  });
}

async function ccProv_guardarMov() {
  if (!ccProv_codActual) return;
  const debe  = parseFloat(document.getElementById('ccProv-debe').value  || 0);
  const haber = parseFloat(document.getElementById('ccProv-haber').value || 0);
  if (debe === 0 && haber === 0) { alert('Ingresá un monto en Debe o Haber.'); return; }
  const datos = {
    cod:         ccProv_codActual,
    fecha:       document.getElementById('ccProv-fecha').value,
    tipo:        document.getElementById('ccProv-tipo').value,
    moneda:      document.getElementById('ccProv-moneda').value,
    cotizacion:  parseFloat(document.getElementById('ccProv-cotizacion').value || 1),
    comprobante: document.getElementById('ccProv-comprobante').value.trim(),
    descripcion: document.getElementById('ccProv-descripcion').value.trim(),
    debe, haber,
  };
  try {
    const r = await fetch('api_cc.php?tipo=proveedores&action=agregar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos)
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    document.getElementById('ccProv-form-panel').style.display = 'none';
    await ccProv_cargarMovimientos();
  } catch(e) { alert('Error: ' + e.message); }
}

async function ccProv_eliminarMov(id) {
  if (!confirm('¿Eliminar este movimiento? Se recalcularán los saldos posteriores.')) return;
  try {
    const r = await fetch('api_cc.php?tipo=proveedores&action=eliminar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id})
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await ccProv_cargarMovimientos();
  } catch(e) { alert('Error: ' + e.message); }
}

function ccProv_limpiarTabla() {
  ccProv_movimientos     = [];
  ccProv_codActual       = '';
  ccProv_monedaProveedor = 'ARS';
  ccProv_renderTabla();
  const lbl = document.getElementById('ccProv-saldo-lbl');
  if (lbl) { lbl.textContent = '0,00'; lbl.style.color = '#374151'; }
  const monLbl = document.getElementById('ccProv-saldo-moneda-lbl');
  if (monLbl) monLbl.textContent = 'Saldo';
}

function ccProv_renderTabla() {
  const tbody = document.querySelector('#tabla-ccProv tbody');
  if (!tbody) return;
  const q   = (document.getElementById('ccProv-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';

  const descMoneda = cod => {
    const found = ccProv_monedas.find(x => x.moneda === cod);
    return found?.descripcion || cod || '';
  };

  let saldoAcum = 0;
  ccProv_movimientos.forEach(m => {
    saldoAcum += parseFloat(m.debe||0) - parseFloat(m.haber||0);
    const str = `${m.fecha} ${m.tipo} ${m.comprobante} ${m.descripcion}`.toLowerCase();
    if (q && !str.includes(q)) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${m.fecha || ''}</td>
      <td>${m.tipo || ''}</td>
      <td>${m.comprobante || ''}</td>
      <td>${m.descripcion || ''}</td>
      <td style="text-align:center;font-size:.78rem;">${descMoneda(m.moneda)}</td>
      <td style="text-align:right;">${parseFloat(m.debe||0) > 0 ? fmt(m.debe) : ''}</td>
      <td style="text-align:right;">${parseFloat(m.haber||0) > 0 ? fmt(m.haber) : ''}</td>
      <td style="text-align:right;font-weight:700;color:${saldoAcum<0?'#dc2626':saldoAcum>0?'#1e40af':'#374151'}">
        ${fmt(saldoAcum)}
      </td>
      <td style="text-align:center;">
        <button class="btn-mini ccProv-del" data-id="${m.id}"
          style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </td>
    `;
    tr.querySelector('.ccProv-del').onclick = e => {
      e.stopPropagation();
      ccProv_eliminarMov(parseInt(e.currentTarget.dataset.id));
    };
    tbody.appendChild(tr);
  });
}
