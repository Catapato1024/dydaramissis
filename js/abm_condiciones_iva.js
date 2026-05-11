// abm_condiciones_iva.js
let condIva      = [];
let condIvaSelIndex = null;

function renderAbmCondicionesIva(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-civa-nuevo"     class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-civa-modificar" class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-civa-guardar"   class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-civa-eliminar"  class="btn peligro btn-sm"  disabled>Eliminar</button>
          <button type="button" id="btn-civa-cancelar"  class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <div id="civa-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-civa" class="abm-form" style="width:380px;">
            <div class="ing-field">
              <label>Código</label>
              <input type="text" id="civa-codigo" maxlength="25" required>
            </div>
            <div class="ing-field abm-span3">
              <label>Descripción</label>
              <input type="text" id="civa-descripcion" maxlength="70" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Letra</label>
              <input type="text" id="civa-letra" maxlength="1" style="width:60px;">
            </div>
            <div class="ing-field abm-span2">
              <label>Coeficiente</label>
              <input type="number" id="civa-coeficiente" step="0.01" value="0">
            </div>
          </form>
        </div>

        <div class="abm-tabla-panel">
          <input type="text" id="civa-buscar" class="abm-buscar" placeholder="Buscar...">
          <div class="abm-tabla-scroll">
            <table id="tabla-civa">
              <thead>
                <tr>
                  <th style="width:80px;">Código</th>
                  <th>Descripción</th>
                  <th style="width:60px;text-align:center;">Letra</th>
                  <th style="width:120px;text-align:right;">Coeficiente</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById('btn-civa-nuevo').onclick     = civa_prepararNuevo;
  document.getElementById('btn-civa-modificar').onclick = civa_prepararModificar;
  document.getElementById('btn-civa-guardar').onclick   = civa_guardar;
  document.getElementById('btn-civa-eliminar').onclick  = civa_eliminar;
  document.getElementById('btn-civa-cancelar').onclick  = civa_cancelar;
  document.getElementById('civa-buscar').addEventListener('input', civa_renderTabla);

  civa_cargar();
}

function civa_mostrarForm() {
  document.getElementById('civa-form-panel').style.display = '';
  document.getElementById('btn-civa-guardar').style.display = '';
  document.getElementById('btn-civa-modificar').style.display = 'none';
}
function civa_ocultarForm() {
  document.getElementById('civa-form-panel').style.display = 'none';
  document.getElementById('btn-civa-guardar').style.display = 'none';
  const m = document.getElementById('btn-civa-modificar');
  if (m) m.style.display = '';
}
function civa_actualizarBotones() {
  const hay = condIvaSelIndex !== null;
  const m = document.getElementById('btn-civa-modificar');
  const e = document.getElementById('btn-civa-eliminar');
  if (m) m.disabled = !hay;
  if (e) e.disabled = !hay;
}

async function civa_cargar() {
  try {
    const r = await fetch('api_condiciones.php?action=listar');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    condIva        = await r.json();
    condIvaSelIndex = null;
    civa_renderTabla();
    civa_actualizarBotones();
  } catch(e) { alert('Error al listar condiciones: ' + e.message); }
}

async function civa_guardar() {
  const datos = civa_leerForm();
  if (!datos) return;
  try {
    const r = await fetch('api_condiciones.php?action=guardar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos)
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    await civa_cargar();
    civa_ocultarForm();
    const idx = condIva.findIndex(x => x.Codigo === datos.Codigo);
    condIvaSelIndex = idx !== -1 ? idx : null;
    civa_marcarFila(condIvaSelIndex);
    civa_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

async function civa_eliminar() {
  if (condIvaSelIndex === null) return;
  const c = condIva[condIvaSelIndex];
  if (!confirm(`¿Eliminar la condición "${c.Descripcion}"?`)) return;
  try {
    const r = await fetch('api_condiciones.php?action=eliminar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({Codigo: c.Codigo})
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await civa_cargar();
    civa_ocultarForm();
    condIvaSelIndex = null;
    civa_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

function civa_prepararNuevo() {
  document.getElementById('form-civa').reset();
  condIvaSelIndex = null;
  civa_marcarFila(null);
  civa_actualizarBotones();
  civa_mostrarForm();
  document.getElementById('civa-codigo').focus();
}
function civa_prepararModificar() {
  if (condIvaSelIndex === null) return;
  civa_mostrarForm();
  civa_cargarEnForm(condIvaSelIndex);
}
function civa_cancelar() {
  civa_ocultarForm();
  condIvaSelIndex = null;
  civa_marcarFila(null);
  civa_actualizarBotones();
}

function civa_leerForm() {
  const cod = document.getElementById('civa-codigo').value.trim();
  const des = document.getElementById('civa-descripcion').value.trim();
  if (!cod || !des) { alert('Código y Descripción son obligatorios.'); return null; }
  return {
    Codigo:      cod,
    Descripcion: des,
    Letra:       document.getElementById('civa-letra').value.trim(),
    Coeficiente: document.getElementById('civa-coeficiente').value || 0,
  };
}
function civa_cargarEnForm(index) {
  const c = condIva[index];
  if (!c) return;
  condIvaSelIndex = index;
  document.getElementById('civa-codigo').value       = c.Codigo      || '';
  document.getElementById('civa-descripcion').value  = c.Descripcion || '';
  document.getElementById('civa-letra').value        = c.Letra       || '';
  document.getElementById('civa-coeficiente').value  = c.Coeficiente ?? 0;
  civa_marcarFila(index);
}

function civa_renderTabla() {
  const tbody = document.querySelector('#tabla-civa tbody');
  if (!tbody) return;
  const q   = (document.getElementById('civa-buscar')?.value || '').toLowerCase().trim();
  const fmt = v => parseFloat(v).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';
  condIva.forEach((c, index) => {
    const cod = String(c.Codigo || '').toLowerCase();
    const des = String(c.Descripcion || '').toLowerCase();
    if (q && !cod.includes(q) && !des.includes(q)) return;
    const tr = document.createElement('tr');
    tr.dataset.index = index;
    tr.innerHTML = `
      <td>${c.Codigo || ''}</td>
      <td>${c.Descripcion || ''}</td>
      <td style="text-align:center;">${c.Letra || ''}</td>
      <td style="text-align:right;">${fmt(c.Coeficiente ?? 0)}</td>
    `;
    tr.addEventListener('click', () => {
      condIvaSelIndex = index;
      civa_marcarFila(index);
      civa_actualizarBotones();
      const panel = document.getElementById('civa-form-panel');
      if (panel && panel.style.display !== 'none') civa_cargarEnForm(index);
    });
    tbody.appendChild(tr);
  });
  civa_marcarFila(condIvaSelIndex);
}
function civa_marcarFila(index) {
  document.querySelectorAll('#tabla-civa tbody tr').forEach(tr => tr.classList.remove('fila-seleccionada'));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-civa tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add('fila-seleccionada');
}
