// abm_cuentas_bancarias.js
let cuentasBanc    = [];
let cbSelIndex     = null;

function renderAbmCuentasBancarias(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-cb-nuevo"     class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-cb-modificar" class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-cb-guardar"   class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-cb-eliminar"  class="btn peligro btn-sm"  disabled>Eliminar</button>
          <button type="button" id="btn-cb-cancelar"  class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <div id="cb-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-cb" class="abm-form" style="width:440px;">
            <div class="ing-field">
              <label>Código</label>
              <input type="text" id="cb-codigo" maxlength="10" required>
            </div>
            <div class="ing-field abm-span3">
              <label>Banco</label>
              <input type="text" id="cb-banco" maxlength="70" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Sucursal</label>
              <input type="text" id="cb-sucursal" maxlength="50">
            </div>
            <div class="ing-field abm-span2">
              <label>Tipo</label>
              <select id="cb-tipo" style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
                <option value="">-- Seleccionar --</option>
                <option value="Cuenta Corriente">Cuenta Corriente</option>
                <option value="Caja de Ahorro">Caja de Ahorro</option>
                <option value="Plazo Fijo">Plazo Fijo</option>
                <option value="Otra">Otra</option>
              </select>
            </div>
            <div class="ing-field abm-span2">
              <label>N° de Cuenta</label>
              <input type="text" id="cb-numero" maxlength="30">
            </div>
            <div class="ing-field abm-span2">
              <label>CBU</label>
              <input type="text" id="cb-cbu" maxlength="22">
            </div>
            <div class="ing-field abm-span2">
              <label>Alias</label>
              <input type="text" id="cb-alias" maxlength="30">
            </div>
            <div class="ing-field">
              <label>Moneda</label>
              <input type="text" id="cb-moneda" maxlength="10" placeholder="ARS">
            </div>
            <div class="ing-field abm-span3">
              <label>Saldo Inicial</label>
              <input type="number" id="cb-saldo-inicial" step="0.01" value="0">
            </div>
          </form>
        </div>

        <div class="abm-tabla-panel">
          <input type="text" id="cb-buscar" class="abm-buscar" placeholder="Buscar...">
          <div class="abm-tabla-scroll">
            <table id="tabla-cb">
              <thead>
                <tr>
                  <th style="width:80px;">Código</th>
                  <th>Banco</th>
                  <th style="width:120px;">Tipo</th>
                  <th style="width:140px;">N° Cuenta</th>
                  <th style="width:180px;">CBU</th>
                  <th style="width:130px;text-align:right;">Saldo Inicial</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById('btn-cb-nuevo').onclick     = cb_prepararNuevo;
  document.getElementById('btn-cb-modificar').onclick = cb_prepararModificar;
  document.getElementById('btn-cb-guardar').onclick   = cb_guardar;
  document.getElementById('btn-cb-eliminar').onclick  = cb_eliminar;
  document.getElementById('btn-cb-cancelar').onclick  = cb_cancelar;
  document.getElementById('cb-buscar').addEventListener('input', cb_renderTabla);

  cb_cargar();
}

function cb_mostrarForm() {
  document.getElementById('cb-form-panel').style.display = '';
  document.getElementById('btn-cb-guardar').style.display = '';
  document.getElementById('btn-cb-modificar').style.display = 'none';
}
function cb_ocultarForm() {
  document.getElementById('cb-form-panel').style.display = 'none';
  document.getElementById('btn-cb-guardar').style.display = 'none';
  const m = document.getElementById('btn-cb-modificar');
  if (m) m.style.display = '';
}
function cb_actualizarBotones() {
  const hay = cbSelIndex !== null;
  const m = document.getElementById('btn-cb-modificar');
  const e = document.getElementById('btn-cb-eliminar');
  if (m) m.disabled = !hay;
  if (e) e.disabled = !hay;
}

async function cb_cargar() {
  try {
    const r = await fetch('api_cuentas_bancarias.php?action=listar');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    cuentasBanc = await r.json();
    cbSelIndex  = null;
    cb_renderTabla();
    cb_actualizarBotones();
  } catch(e) { alert('Error al listar cuentas bancarias: ' + e.message); }
}

async function cb_guardar() {
  const datos = cb_leerForm();
  if (!datos) return;
  try {
    const r = await fetch('api_cuentas_bancarias.php?action=guardar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos)
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    await cb_cargar();
    cb_ocultarForm();
    const idx = cuentasBanc.findIndex(x => x.Codigo === datos.Codigo);
    cbSelIndex = idx !== -1 ? idx : null;
    cb_marcarFila(cbSelIndex);
    cb_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

async function cb_eliminar() {
  if (cbSelIndex === null) return;
  const c = cuentasBanc[cbSelIndex];
  if (!confirm(`¿Eliminar la cuenta "${c.Banco} - ${c.Numero_Cuenta}"?`)) return;
  try {
    const r = await fetch('api_cuentas_bancarias.php?action=eliminar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({Codigo: c.Codigo})
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await cb_cargar();
    cb_ocultarForm();
    cbSelIndex = null;
    cb_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

function cb_prepararNuevo() {
  document.getElementById('form-cb').reset();
  cbSelIndex = null;
  cb_marcarFila(null);
  cb_actualizarBotones();
  cb_mostrarForm();
  document.getElementById('cb-codigo').focus();
}
function cb_prepararModificar() {
  if (cbSelIndex === null) return;
  cb_mostrarForm();
  cb_cargarEnForm(cbSelIndex);
}
function cb_cancelar() {
  cb_ocultarForm();
  cbSelIndex = null;
  cb_marcarFila(null);
  cb_actualizarBotones();
}

function cb_leerForm() {
  const cod  = document.getElementById('cb-codigo').value.trim();
  const ban  = document.getElementById('cb-banco').value.trim();
  if (!cod || !ban) { alert('Código y Banco son obligatorios.'); return null; }
  return {
    Codigo:        cod,
    Banco:         ban,
    Sucursal:      document.getElementById('cb-sucursal').value.trim(),
    Tipo:          document.getElementById('cb-tipo').value,
    Numero_Cuenta: document.getElementById('cb-numero').value.trim(),
    CBU:           document.getElementById('cb-cbu').value.trim(),
    Alias:         document.getElementById('cb-alias').value.trim(),
    Moneda:        document.getElementById('cb-moneda').value.trim() || 'ARS',
    Saldo_Inicial: document.getElementById('cb-saldo-inicial').value || 0,
  };
}
function cb_cargarEnForm(index) {
  const c = cuentasBanc[index];
  if (!c) return;
  cbSelIndex = index;
  document.getElementById('cb-codigo').value         = c.Codigo        || '';
  document.getElementById('cb-banco').value          = c.Banco         || '';
  document.getElementById('cb-sucursal').value       = c.Sucursal      || '';
  document.getElementById('cb-tipo').value           = c.Tipo          || '';
  document.getElementById('cb-numero').value         = c.Numero_Cuenta || '';
  document.getElementById('cb-cbu').value            = c.CBU           || '';
  document.getElementById('cb-alias').value          = c.Alias         || '';
  document.getElementById('cb-moneda').value         = c.Moneda        || 'ARS';
  document.getElementById('cb-saldo-inicial').value  = c.Saldo_Inicial ?? 0;
  cb_marcarFila(index);
}

function cb_renderTabla() {
  const tbody = document.querySelector('#tabla-cb tbody');
  if (!tbody) return;
  const q   = (document.getElementById('cb-buscar')?.value || '').toLowerCase().trim();
  const fmt = v => parseFloat(v).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';
  cuentasBanc.forEach((c, index) => {
    const str = `${c.Codigo} ${c.Banco} ${c.Numero_Cuenta}`.toLowerCase();
    if (q && !str.includes(q)) return;
    const tr = document.createElement('tr');
    tr.dataset.index = index;
    tr.innerHTML = `
      <td>${c.Codigo || ''}</td>
      <td>${c.Banco || ''}</td>
      <td>${c.Tipo || ''}</td>
      <td>${c.Numero_Cuenta || ''}</td>
      <td>${c.CBU || ''}</td>
      <td style="text-align:right;">${fmt(c.Saldo_Inicial ?? 0)}</td>
    `;
    tr.addEventListener('click', () => {
      cbSelIndex = index;
      cb_marcarFila(index);
      cb_actualizarBotones();
      const panel = document.getElementById('cb-form-panel');
      if (panel && panel.style.display !== 'none') cb_cargarEnForm(index);
    });
    tbody.appendChild(tr);
  });
  cb_marcarFila(cbSelIndex);
}
function cb_marcarFila(index) {
  document.querySelectorAll('#tabla-cb tbody tr').forEach(tr => tr.classList.remove('fila-seleccionada'));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-cb tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add('fila-seleccionada');
}
