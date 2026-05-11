// abm_vendedores.js
let vendedores    = [];
let vendSelIndex  = null;

function renderAbmVendedores(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-vend-nuevo"     class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-vend-modificar" class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-vend-guardar"   class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-vend-eliminar"  class="btn peligro btn-sm"  disabled>Eliminar</button>
          <button type="button" id="btn-vend-cancelar"  class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <div id="vend-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-vendedor" class="abm-form" style="width:380px;">
            <div class="ing-field">
              <label>Código</label>
              <input type="text" id="vend-codigo" maxlength="25" required>
            </div>
            <div class="ing-field abm-span3">
              <label>Nombre</label>
              <input type="text" id="vend-nombre" maxlength="70" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Teléfono</label>
              <input type="text" id="vend-telefono" maxlength="70">
            </div>
            <div class="ing-field abm-span2">
              <label>Domicilio</label>
              <input type="text" id="vend-domicilio" maxlength="70">
            </div>
            <div class="ing-field abm-span2">
              <label>Comisión %</label>
              <input type="number" id="vend-comision" step="0.01" value="0">
            </div>
          </form>
        </div>

        <div class="abm-tabla-panel">
          <input type="text" id="vend-buscar" class="abm-buscar" placeholder="Buscar...">
          <div class="abm-tabla-scroll">
            <table id="tabla-vendedores">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Teléfono</th>
                  <th style="text-align:right;">Comisión %</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById('btn-vend-nuevo').onclick     = vend_prepararNuevo;
  document.getElementById('btn-vend-modificar').onclick = vend_prepararModificar;
  document.getElementById('btn-vend-guardar').onclick   = vend_guardar;
  document.getElementById('btn-vend-eliminar').onclick  = vend_eliminar;
  document.getElementById('btn-vend-cancelar').onclick  = vend_cancelar;
  document.getElementById('vend-buscar').addEventListener('input', vend_renderTabla);

  vend_cargar();
}

function vend_mostrarForm() {
  document.getElementById('vend-form-panel').style.display = '';
  document.getElementById('btn-vend-guardar').style.display = '';
  document.getElementById('btn-vend-modificar').style.display = 'none';
}
function vend_ocultarForm() {
  document.getElementById('vend-form-panel').style.display = 'none';
  document.getElementById('btn-vend-guardar').style.display = 'none';
  const m = document.getElementById('btn-vend-modificar');
  if (m) m.style.display = '';
}
function vend_actualizarBotones() {
  const hay = vendSelIndex !== null;
  const m = document.getElementById('btn-vend-modificar');
  const e = document.getElementById('btn-vend-eliminar');
  if (m) m.disabled = !hay;
  if (e) e.disabled = !hay;
}

async function vend_cargar() {
  try {
    const r = await fetch('api_vendedores.php?action=listar');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    vendedores   = await r.json();
    vendSelIndex = null;
    vend_renderTabla();
    vend_actualizarBotones();
  } catch(e) { alert('Error al listar vendedores: ' + e.message); }
}

async function vend_guardar() {
  const datos = vend_leerForm();
  if (!datos) return;
  try {
    const r = await fetch('api_vendedores.php?action=guardar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos)
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    await vend_cargar();
    vend_ocultarForm();
    const idx = vendedores.findIndex(x => x.Codigo === datos.Codigo);
    vendSelIndex = idx !== -1 ? idx : null;
    vend_marcarFila(vendSelIndex);
    vend_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

async function vend_eliminar() {
  if (vendSelIndex === null) return;
  const v = vendedores[vendSelIndex];
  if (!confirm(`¿Eliminar el vendedor "${v.Nombre}"?`)) return;
  try {
    const r = await fetch('api_vendedores.php?action=eliminar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({Codigo: v.Codigo})
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await vend_cargar();
    vend_ocultarForm();
    vendSelIndex = null;
    vend_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

function vend_prepararNuevo() {
  document.getElementById('form-vendedor').reset();
  vendSelIndex = null;
  vend_marcarFila(null);
  vend_actualizarBotones();
  vend_mostrarForm();
  document.getElementById('vend-codigo').focus();
}
function vend_prepararModificar() {
  if (vendSelIndex === null) return;
  vend_mostrarForm();
  vend_cargarEnForm(vendSelIndex);
}
function vend_cancelar() {
  vend_ocultarForm();
  vendSelIndex = null;
  vend_marcarFila(null);
  vend_actualizarBotones();
}

function vend_leerForm() {
  const cod = document.getElementById('vend-codigo').value.trim();
  const nom = document.getElementById('vend-nombre').value.trim();
  if (!cod || !nom) { alert('Código y Nombre son obligatorios.'); return null; }
  return {
    Codigo:    cod,
    Nombre:    nom,
    Telefono:  document.getElementById('vend-telefono').value.trim(),
    Domicilio: document.getElementById('vend-domicilio').value.trim(),
    Comicion:  document.getElementById('vend-comision').value || 0,
  };
}
function vend_cargarEnForm(index) {
  const v = vendedores[index];
  if (!v) return;
  vendSelIndex = index;
  document.getElementById('vend-codigo').value    = v.Codigo    || '';
  document.getElementById('vend-nombre').value    = v.Nombre    || '';
  document.getElementById('vend-telefono').value  = v.Telefono  || '';
  document.getElementById('vend-domicilio').value = v.Domicilio || '';
  document.getElementById('vend-comision').value  = v.Comicion  ?? 0;
  vend_marcarFila(index);
}

function vend_renderTabla() {
  const tbody = document.querySelector('#tabla-vendedores tbody');
  if (!tbody) return;
  const q   = (document.getElementById('vend-buscar')?.value || '').toLowerCase().trim();
  const fmt = v => parseFloat(v).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';
  vendedores.forEach((v, index) => {
    const cod = String(v.Codigo || '').toLowerCase();
    const nom = String(v.Nombre || '').toLowerCase();
    if (q && !cod.includes(q) && !nom.includes(q)) return;
    const tr = document.createElement('tr');
    tr.dataset.index = index;
    tr.innerHTML = `
      <td>${v.Codigo || ''}</td>
      <td>${v.Nombre || ''}</td>
      <td>${v.Telefono || ''}</td>
      <td style="text-align:right;">${fmt(v.Comicion ?? 0)}</td>
    `;
    tr.addEventListener('click', () => {
      vendSelIndex = index;
      vend_marcarFila(index);
      vend_actualizarBotones();
      const panel = document.getElementById('vend-form-panel');
      if (panel && panel.style.display !== 'none') vend_cargarEnForm(index);
    });
    tbody.appendChild(tr);
  });
  vend_marcarFila(vendSelIndex);
}
function vend_marcarFila(index) {
  document.querySelectorAll('#tabla-vendedores tbody tr').forEach(tr => tr.classList.remove('fila-seleccionada'));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-vendedores tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add('fila-seleccionada');
}
