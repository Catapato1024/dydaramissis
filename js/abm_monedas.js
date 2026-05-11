// abm_monedas.js
let monedas     = [];
let monSelIndex = null;

function renderAbmMonedas(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-mon-nuevo"     class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-mon-modificar" class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-mon-guardar"   class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-mon-eliminar"  class="btn peligro btn-sm"  disabled>Eliminar</button>
          <button type="button" id="btn-mon-cancelar"  class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <!-- FORMULARIO -->
        <div id="mon-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-moneda" class="abm-form" style="width:340px;">
            <div class="ing-field abm-span2">
              <label>Moneda</label>
              <input type="text" id="mon-moneda" maxlength="25" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Descripción</label>
              <input type="text" id="mon-descripcion" maxlength="70" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Cotización</label>
              <input type="number" id="mon-cotizacion" step="0.01" value="1">
            </div>
          </form>
        </div>

        <!-- TABLA -->
        <div class="abm-tabla-panel">
          <input type="text" id="mon-buscar" class="abm-buscar" placeholder="Buscar...">
          <div class="abm-tabla-scroll">
            <table id="tabla-monedas">
              <thead>
                <tr>
                  <th style="width:130px">Moneda</th>
                  <th>Descripción</th>
                  <th style="width:140px;text-align:right">Cotización</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById('btn-mon-nuevo').onclick     = mon_prepararNuevo;
  document.getElementById('btn-mon-modificar').onclick = mon_prepararModificar;
  document.getElementById('btn-mon-guardar').onclick   = mon_guardar;
  document.getElementById('btn-mon-eliminar').onclick  = mon_eliminar;
  document.getElementById('btn-mon-cancelar').onclick  = mon_cancelar;
  document.getElementById('mon-buscar').addEventListener('input', mon_renderTabla);

  mon_cargar();
}

// ========================
// Mostrar / ocultar form
// ========================
function mon_mostrarForm() {
  document.getElementById('mon-form-panel').style.display = '';
  document.getElementById('btn-mon-guardar').style.display = '';
  document.getElementById('btn-mon-modificar').style.display = 'none';
}
function mon_ocultarForm() {
  document.getElementById('mon-form-panel').style.display = 'none';
  document.getElementById('btn-mon-guardar').style.display = 'none';
  const m = document.getElementById('btn-mon-modificar');
  if (m) m.style.display = '';
}
function mon_actualizarBotones() {
  const hay = monSelIndex !== null;
  const m = document.getElementById('btn-mon-modificar');
  const e = document.getElementById('btn-mon-eliminar');
  if (m) m.disabled = !hay;
  if (e) e.disabled = !hay;
}

// ========================
// API
// ========================
async function mon_cargar() {
  try {
    const r = await fetch('api_monedas.php?action=listar');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    monedas     = await r.json();
    monSelIndex = null;
    mon_renderTabla();
    mon_actualizarBotones();
  } catch(e) { alert('Error al listar monedas: ' + e.message); }
}

async function mon_guardar() {
  const datos = mon_leerForm();
  if (!datos) return;
  try {
    const r = await fetch('api_monedas.php?action=guardar', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    await mon_cargar();
    mon_ocultarForm();
    if (d.articulos_actualizados > 0) {
      alert(`Cotización actualizada. Se recalcularon ${d.articulos_actualizados} artículo(s).`);
    }
    const idx = monedas.findIndex(x => x.Moneda === datos.Moneda);
    monSelIndex = idx !== -1 ? idx : null;
    mon_marcarFila(monSelIndex);
    mon_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

async function mon_eliminar() {
  if (monSelIndex === null) return;
  const m = monedas[monSelIndex];
  if (!confirm(`¿Eliminar la moneda "${m.Descripcion}"?`)) return;
  try {
    const r = await fetch('api_monedas.php?action=eliminar', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ Moneda: m.Moneda }),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await mon_cargar();
    mon_ocultarForm();
    monSelIndex = null;
    mon_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

// ========================
// Formulario
// ========================
function mon_prepararNuevo() {
  document.getElementById('form-moneda').reset();
  monSelIndex = null;
  mon_marcarFila(null);
  mon_actualizarBotones();
  mon_mostrarForm();
  document.getElementById('mon-moneda').focus();
}

function mon_prepararModificar() {
  if (monSelIndex === null) return;
  mon_mostrarForm();
  mon_cargarEnForm(monSelIndex);
}

function mon_cancelar() {
  mon_ocultarForm();
  monSelIndex = null;
  mon_marcarFila(null);
  mon_actualizarBotones();
}

function mon_leerForm() {
  const mon = document.getElementById('mon-moneda').value.trim();
  const des = document.getElementById('mon-descripcion').value.trim();
  if (!mon || !des) { alert('Moneda y Descripción son obligatorios.'); return null; }
  return {
    Moneda:      mon,
    Descripcion: des,
    Cotizacion:  document.getElementById('mon-cotizacion').value || 1,
  };
}

function mon_cargarEnForm(index) {
  const m = monedas[index];
  if (!m) return;
  monSelIndex = index;
  document.getElementById('mon-moneda').value      = m.Moneda      || '';
  document.getElementById('mon-descripcion').value = m.Descripcion || '';
  document.getElementById('mon-cotizacion').value  = m.Cotizacion  ?? 1;
  mon_marcarFila(index);
}

// ========================
// Tabla
// ========================
function mon_renderTabla() {
  const tbody = document.querySelector('#tabla-monedas tbody');
  if (!tbody) return;
  const q   = (document.getElementById('mon-buscar')?.value || '').toLowerCase().trim();
  const fmt = v => parseFloat(v).toLocaleString('es-AR', { minimumFractionDigits: 2 });
  tbody.innerHTML = '';
  monedas.forEach((m, index) => {
    const mon = String(m.Moneda      || '').toLowerCase();
    const des = String(m.Descripcion || '').toLowerCase();
    if (q && !mon.includes(q) && !des.includes(q)) return;
    const tr = document.createElement('tr');
    tr.dataset.index = index;
    tr.innerHTML = `
      <td>${m.Moneda      || ''}</td>
      <td>${m.Descripcion || ''}</td>
      <td style="text-align:right">${fmt(m.Cotizacion ?? 1)}</td>
    `;
    tr.addEventListener('click', () => {
      monSelIndex = index;
      mon_marcarFila(index);
      mon_actualizarBotones();
      const panel = document.getElementById('mon-form-panel');
      if (panel && panel.style.display !== 'none') mon_cargarEnForm(index);
    });
    tbody.appendChild(tr);
  });
  mon_marcarFila(monSelIndex);
}

function mon_marcarFila(index) {
  document.querySelectorAll('#tabla-monedas tbody tr').forEach(tr => tr.classList.remove('fila-seleccionada'));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-monedas tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add('fila-seleccionada');
}
