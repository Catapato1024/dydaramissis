// abm_listas_precios.js
let listasPrecios    = [];
let lpSelIndex       = null;

function renderAbmListasPrecios(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-lp-nuevo"     class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-lp-modificar" class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-lp-guardar"   class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-lp-eliminar"  class="btn peligro btn-sm"  disabled>Eliminar</button>
          <button type="button" id="btn-lp-cancelar"  class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <div id="lp-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-lp" class="abm-form" style="width:380px;">
            <div class="ing-field">
              <label>Código</label>
              <input type="text" id="lp-codigo" maxlength="25" required>
            </div>
            <div class="ing-field abm-span3">
              <label>Descripción</label>
              <input type="text" id="lp-descripcion" maxlength="70" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Coeficiente %</label>
              <input type="number" id="lp-coeficiente" step="0.01" value="0">
            </div>
          </form>
        </div>

        <div class="abm-tabla-panel">
          <input type="text" id="lp-buscar" class="abm-buscar" placeholder="Buscar...">
          <div class="abm-tabla-scroll">
            <table id="tabla-lp">
              <thead>
                <tr>
                  <th style="width:100px;">Código</th>
                  <th>Descripción</th>
                  <th style="width:130px;text-align:right;">Coeficiente %</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById('btn-lp-nuevo').onclick     = lp_prepararNuevo;
  document.getElementById('btn-lp-modificar').onclick = lp_prepararModificar;
  document.getElementById('btn-lp-guardar').onclick   = lp_guardar;
  document.getElementById('btn-lp-eliminar').onclick  = lp_eliminar;
  document.getElementById('btn-lp-cancelar').onclick  = lp_cancelar;
  document.getElementById('lp-buscar').addEventListener('input', lp_renderTabla);

  lp_cargar();
}

function lp_mostrarForm() {
  document.getElementById('lp-form-panel').style.display = '';
  document.getElementById('btn-lp-guardar').style.display = '';
  document.getElementById('btn-lp-modificar').style.display = 'none';
}
function lp_ocultarForm() {
  document.getElementById('lp-form-panel').style.display = 'none';
  document.getElementById('btn-lp-guardar').style.display = 'none';
  const m = document.getElementById('btn-lp-modificar');
  if (m) m.style.display = '';
}
function lp_actualizarBotones() {
  const hay = lpSelIndex !== null;
  const m = document.getElementById('btn-lp-modificar');
  const e = document.getElementById('btn-lp-eliminar');
  if (m) m.disabled = !hay;
  if (e) e.disabled = !hay;
}

async function lp_cargar() {
  try {
    const r = await fetch('api_listas_precios.php?action=listar');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    listasPrecios = await r.json();
    lpSelIndex    = null;
    lp_renderTabla();
    lp_actualizarBotones();
  } catch(e) { alert('Error al listar listas de precios: ' + e.message); }
}

async function lp_guardar() {
  const datos = lp_leerForm();
  if (!datos) return;
  try {
    const r = await fetch('api_listas_precios.php?action=guardar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos)
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    await lp_cargar();
    lp_ocultarForm();
    const idx = listasPrecios.findIndex(x => x.Codigo === datos.Codigo);
    lpSelIndex = idx !== -1 ? idx : null;
    lp_marcarFila(lpSelIndex);
    lp_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

async function lp_eliminar() {
  if (lpSelIndex === null) return;
  const l = listasPrecios[lpSelIndex];
  if (!confirm(`¿Eliminar la lista "${l.Descripcion}"?`)) return;
  try {
    const r = await fetch('api_listas_precios.php?action=eliminar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({Codigo: l.Codigo})
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await lp_cargar();
    lp_ocultarForm();
    lpSelIndex = null;
    lp_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

function lp_prepararNuevo() {
  document.getElementById('form-lp').reset();
  lpSelIndex = null;
  lp_marcarFila(null);
  lp_actualizarBotones();
  lp_mostrarForm();
  document.getElementById('lp-codigo').focus();
}
function lp_prepararModificar() {
  if (lpSelIndex === null) return;
  lp_mostrarForm();
  lp_cargarEnForm(lpSelIndex);
}
function lp_cancelar() {
  lp_ocultarForm();
  lpSelIndex = null;
  lp_marcarFila(null);
  lp_actualizarBotones();
}

function lp_leerForm() {
  const cod = document.getElementById('lp-codigo').value.trim();
  const des = document.getElementById('lp-descripcion').value.trim();
  if (!cod || !des) { alert('Código y Descripción son obligatorios.'); return null; }
  return {
    Codigo:      cod,
    Descripcion: des,
    Coeficiente: document.getElementById('lp-coeficiente').value || 0,
  };
}
function lp_cargarEnForm(index) {
  const l = listasPrecios[index];
  if (!l) return;
  lpSelIndex = index;
  document.getElementById('lp-codigo').value       = l.Codigo      || '';
  document.getElementById('lp-descripcion').value  = l.Descripcion || '';
  document.getElementById('lp-coeficiente').value  = l.Coeficiente ?? 0;
  lp_marcarFila(index);
}

function lp_renderTabla() {
  const tbody = document.querySelector('#tabla-lp tbody');
  if (!tbody) return;
  const q   = (document.getElementById('lp-buscar')?.value || '').toLowerCase().trim();
  const fmt = v => parseFloat(v).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';
  listasPrecios.forEach((l, index) => {
    const cod = String(l.Codigo || '').toLowerCase();
    const des = String(l.Descripcion || '').toLowerCase();
    if (q && !cod.includes(q) && !des.includes(q)) return;
    const tr = document.createElement('tr');
    tr.dataset.index = index;
    tr.innerHTML = `
      <td>${l.Codigo || ''}</td>
      <td>${l.Descripcion || ''}</td>
      <td style="text-align:right;">${fmt(l.Coeficiente ?? 0)}</td>
    `;
    tr.addEventListener('click', () => {
      lpSelIndex = index;
      lp_marcarFila(index);
      lp_actualizarBotones();
      const panel = document.getElementById('lp-form-panel');
      if (panel && panel.style.display !== 'none') lp_cargarEnForm(index);
    });
    tbody.appendChild(tr);
  });
  lp_marcarFila(lpSelIndex);
}
function lp_marcarFila(index) {
  document.querySelectorAll('#tabla-lp tbody tr').forEach(tr => tr.classList.remove('fila-seleccionada'));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-lp tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add('fila-seleccionada');
}
