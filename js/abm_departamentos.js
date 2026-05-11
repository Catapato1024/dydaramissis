// abm_departamentos.js
let departamentos = [];
let depSelIndex   = null;

function renderAbmDepartamentos(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-dep-nuevo"     class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-dep-modificar" class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-dep-guardar"   class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-dep-eliminar"  class="btn peligro btn-sm"  disabled>Eliminar</button>
          <button type="button" id="btn-dep-cancelar"  class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <div id="dep-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-departamento" class="abm-form" style="width:320px;">
            <div class="ing-field abm-span2">
              <label>Código</label>
              <input type="text" id="dep-codigo" maxlength="10" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Descripción</label>
              <input type="text" id="dep-descripcion" maxlength="50" required>
            </div>
          </form>
        </div>

        <div class="abm-tabla-panel">
          <input type="text" id="dep-buscar" class="abm-buscar" placeholder="Buscar por código o descripción...">
          <div class="abm-tabla-scroll">
            <table id="tabla-departamentos">
              <thead>
                <tr>
                  <th style="width:120px">Código</th>
                  <th>Descripción</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById('btn-dep-nuevo').onclick     = dep_prepararNuevo;
  document.getElementById('btn-dep-modificar').onclick = dep_prepararModificar;
  document.getElementById('btn-dep-guardar').onclick   = dep_guardar;
  document.getElementById('btn-dep-eliminar').onclick  = dep_eliminar;
  document.getElementById('btn-dep-cancelar').onclick  = dep_cancelar;
  document.getElementById('dep-buscar').addEventListener('input', dep_renderTabla);

  dep_cargar();
}

// ========================
// Mostrar / ocultar form
// ========================
function dep_mostrarForm() {
  document.getElementById('dep-form-panel').style.display = '';
  document.getElementById('btn-dep-guardar').style.display = '';
  document.getElementById('btn-dep-modificar').style.display = 'none';
}
function dep_ocultarForm() {
  document.getElementById('dep-form-panel').style.display = 'none';
  document.getElementById('btn-dep-guardar').style.display = 'none';
  const m = document.getElementById('btn-dep-modificar');
  if (m) m.style.display = '';
}
function dep_actualizarBotones() {
  const hay = depSelIndex !== null;
  const m = document.getElementById('btn-dep-modificar');
  const e = document.getElementById('btn-dep-eliminar');
  if (m) m.disabled = !hay;
  if (e) e.disabled = !hay;
}

// ========================
// API
// ========================
async function dep_cargar() {
  try {
    const r = await fetch('api_departamentos.php?action=listar');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    departamentos = await r.json();
    depSelIndex   = null;
    dep_renderTabla();
    dep_actualizarBotones();
  } catch(e) { alert('Error al listar departamentos: ' + e.message); }
}

async function dep_guardar() {
  const datos = dep_leerForm();
  if (!datos) return;
  try {
    const r = await fetch('api_departamentos.php?action=guardar', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    await dep_cargar();
    dep_ocultarForm();
    const idx = departamentos.findIndex(x => String(x.Codigo) === String(datos.Codigo));
    depSelIndex = idx !== -1 ? idx : null;
    dep_marcarFila(depSelIndex);
    dep_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

async function dep_eliminar() {
  if (depSelIndex === null) return;
  const dep = departamentos[depSelIndex];
  if (!confirm(`¿Eliminar el departamento "${dep.Descripcion}"?`)) return;
  try {
    const r = await fetch('api_departamentos.php?action=eliminar', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ Codigo: dep.Codigo }),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await dep_cargar();
    dep_ocultarForm();
    depSelIndex = null;
    dep_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

// ========================
// Formulario
// ========================
function dep_prepararNuevo() {
  document.getElementById('form-departamento').reset();
  depSelIndex = null;
  dep_marcarFila(null);
  dep_actualizarBotones();
  dep_mostrarForm();
  document.getElementById('dep-codigo').focus();
}

function dep_prepararModificar() {
  if (depSelIndex === null) return;
  dep_mostrarForm();
  dep_cargarEnForm(depSelIndex);
}

function dep_cancelar() {
  dep_ocultarForm();
  depSelIndex = null;
  dep_marcarFila(null);
  dep_actualizarBotones();
}

function dep_leerForm() {
  const cod  = document.getElementById('dep-codigo').value.trim();
  const desc = document.getElementById('dep-descripcion').value.trim();
  if (!cod || !desc) { alert('Código y Descripción son obligatorios.'); return null; }
  return { Codigo: cod, Descripcion: desc };
}

function dep_cargarEnForm(index) {
  const dep = departamentos[index];
  if (!dep) return;
  depSelIndex = index;
  document.getElementById('dep-codigo').value      = dep.Codigo      || '';
  document.getElementById('dep-descripcion').value = dep.Descripcion || '';
  dep_marcarFila(index);
}

// ========================
// Tabla
// ========================
function dep_renderTabla() {
  const tbody = document.querySelector('#tabla-departamentos tbody');
  if (!tbody) return;
  const q = (document.getElementById('dep-buscar')?.value || '').toLowerCase().trim();
  tbody.innerHTML = '';
  departamentos.forEach((dep, index) => {
    const cod  = String(dep.Codigo      || '').toLowerCase();
    const desc = String(dep.Descripcion || '').toLowerCase();
    if (q && !cod.includes(q) && !desc.includes(q)) return;
    const tr = document.createElement('tr');
    tr.dataset.index = index;
    tr.innerHTML = `
      <td>${dep.Codigo      || ''}</td>
      <td>${dep.Descripcion || ''}</td>
    `;
    tr.addEventListener('click', () => {
      depSelIndex = index;
      dep_marcarFila(index);
      dep_actualizarBotones();
      const panel = document.getElementById('dep-form-panel');
      if (panel && panel.style.display !== 'none') dep_cargarEnForm(index);
    });
    tbody.appendChild(tr);
  });
  dep_marcarFila(depSelIndex);
}

function dep_marcarFila(index) {
  document.querySelectorAll('#tabla-departamentos tbody tr').forEach(tr => tr.classList.remove('fila-seleccionada'));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-departamentos tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add('fila-seleccionada');
}
