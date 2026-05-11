// abm_proveedores.js
let proveedores       = [];
let provSelIndex      = null;
let provModoSeleccion = false;
let provMonedasLista  = [];

function renderAbmProveedores(contenedor) {
  provModoSeleccion             = !!window.modoSeleccionProveedor;
  window.modoSeleccionProveedor = false;

  contenedor.innerHTML = `
    <div class="card abm-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-prov-nuevo"     class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-prov-modificar" class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-prov-guardar"   class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-prov-eliminar"  class="btn peligro btn-sm"  disabled>Eliminar</button>
          <button type="button" id="btn-prov-cancelar"  class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <!-- FORMULARIO -->
        <div id="prov-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-proveedor" class="abm-form" style="width:440px;">
            <div class="ing-field">
              <label>Código</label>
              <input type="text" id="prov-codigo" maxlength="25" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Razón Social</label>
              <input type="text" id="prov-razon" maxlength="70" required>
            </div>
            <div class="ing-field">
              <label>Contacto</label>
              <input type="text" id="prov-contacto" maxlength="70">
            </div>
            <div class="ing-field">
              <label>Teléfono</label>
              <input type="text" id="prov-telefono" maxlength="70">
            </div>
            <div class="ing-field abm-span2">
              <label>Mail</label>
              <input type="email" id="prov-mail" maxlength="70">
            </div>
            <div class="ing-field abm-span3">
              <label>Domicilio</label>
              <input type="text" id="prov-domicilio" maxlength="70">
            </div>
            <div class="ing-field">
              <label>Zona</label>
              <input type="text" id="prov-zona" maxlength="4">
            </div>
            <div class="ing-field abm-span2">
              <label>Condición IVA</label>
              <input type="text" id="prov-iva" maxlength="25">
            </div>
            <div class="ing-field abm-span2">
              <label>CUIT</label>
              <input type="text" id="prov-cuit" maxlength="20">
            </div>
            <div class="ing-field">
              <label>Crédito</label>
              <input type="number" step="0.01" id="prov-credito">
            </div>
            <div class="ing-field">
              <label>Vendedor</label>
              <input type="text" id="prov-vendedor" maxlength="25">
            </div>
            <div class="ing-field">
              <label>Lista Precios</label>
              <input type="text" id="prov-lista" maxlength="25">
            </div>
            <div class="ing-field">
              <label>Cond. Pago</label>
              <input type="text" id="prov-condpago" maxlength="2">
            </div>
            <div class="ing-field">
              <label>Moneda</label>
              <select id="prov-moneda" style="height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;width:100%;font-size:.85rem;"></select>
            </div>
            <div class="ing-field">
              <label>Debe</label>
              <input type="number" step="0.01" id="prov-debe">
            </div>
            <div class="ing-field">
              <label>Haber</label>
              <input type="number" step="0.01" id="prov-haber">
            </div>
            <div class="ing-field">
              <label>Saldo</label>
              <input type="number" step="0.01" id="prov-saldo">
            </div>
            <div class="ing-field abm-span4">
              <label>Observaciones</label>
              <textarea id="prov-observaciones" rows="2" maxlength="100" style="resize:none;"></textarea>
            </div>
          </form>
        </div>

        <!-- TABLA -->
        <div class="abm-tabla-panel">
          <input type="text" id="prov-buscar" class="abm-buscar" placeholder="Buscar por código o razón social...">
          <div class="abm-tabla-scroll">
            <table id="tabla-proveedores">
              <thead>
                <tr>
                  ${provModoSeleccion ? '<th style="width:36px"></th>' : ''}
                  <th style="width:100px">Código</th>
                  <th>Razón Social</th>
                  <th style="width:130px">Teléfono</th>
                  <th style="width:160px">Domicilio</th>
                  <th style="width:140px">CUIT</th>
                  <th style="width:70px;text-align:center">Moneda</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById('btn-prov-nuevo').onclick     = prov_prepararNuevo;
  document.getElementById('btn-prov-modificar').onclick = prov_prepararModificar;
  document.getElementById('btn-prov-guardar').onclick   = prov_guardar;
  document.getElementById('btn-prov-eliminar').onclick  = prov_eliminar;
  document.getElementById('btn-prov-cancelar').onclick  = prov_cancelar;
  document.getElementById('prov-buscar').addEventListener('input', prov_renderTabla);

  prov_cargar();
}

// ========================
// Mostrar / ocultar form
// ========================
function prov_mostrarForm() {
  document.getElementById('prov-form-panel').style.display = '';
  document.getElementById('btn-prov-guardar').style.display = '';
  document.getElementById('btn-prov-modificar').style.display = 'none';
}
function prov_ocultarForm() {
  document.getElementById('prov-form-panel').style.display = 'none';
  document.getElementById('btn-prov-guardar').style.display = 'none';
  const m = document.getElementById('btn-prov-modificar');
  if (m) m.style.display = '';
}
function prov_actualizarBotones() {
  const hay = provSelIndex !== null;
  const m = document.getElementById('btn-prov-modificar');
  const e = document.getElementById('btn-prov-eliminar');
  if (m) m.disabled = !hay;
  if (e) e.disabled = !hay;
}

// ========================
// API
// ========================
async function prov_cargar() {
  try {
    const [rProv, rMon] = await Promise.all([
      fetch('api_proveedores.php?action=listar'),
      fetch('api_monedas.php?action=listar'),
    ]);
    if (!rProv.ok) throw new Error('HTTP ' + rProv.status);
    proveedores      = await rProv.json();
    provMonedasLista = (await rMon.json()) || [];
    provSelIndex = null;
    prov_renderTabla();
    prov_actualizarBotones();
  } catch(e) { alert('Error al listar proveedores: ' + e.message); }
}

function prov_poblarSelectMoneda(valorActual) {
  const sel = document.getElementById('prov-moneda');
  if (!sel) return;
  sel.innerHTML = '';
  provMonedasLista.forEach(m => {
    const opt = document.createElement('option');
    opt.value       = m.Moneda;
    opt.textContent = `${m.Moneda} – ${m.Descripcion}`;
    sel.appendChild(opt);
  });
  sel.value = valorActual || provMonedasLista[0]?.Moneda || 'ARS';
}

async function prov_guardar() {
  const datos = prov_leerForm();
  if (!datos) return;
  try {
    const r = await fetch('api_proveedores.php?action=guardar', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(datos),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    await prov_cargar();
    prov_ocultarForm();
    const idx = proveedores.findIndex(x => String(x.Codigo_Unico) === String(datos.Codigo_Unico));
    provSelIndex = idx !== -1 ? idx : null;
    prov_marcarFila(provSelIndex);
    prov_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

async function prov_eliminar() {
  if (provSelIndex === null) return;
  const p = proveedores[provSelIndex];
  if (!confirm(`¿Eliminar el proveedor "${p.Razon_Social}"?`)) return;
  try {
    const r = await fetch('api_proveedores.php?action=eliminar', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ Codigo_Unico: p.Codigo_Unico }),
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await prov_cargar();
    prov_ocultarForm();
    provSelIndex = null;
    prov_actualizarBotones();
  } catch(e) { alert('Error: ' + e.message); }
}

// ========================
// Formulario
// ========================
function prov_prepararNuevo() {
  document.getElementById('form-proveedor').reset();
  provSelIndex = null;
  prov_marcarFila(null);
  prov_actualizarBotones();
  prov_mostrarForm();
  prov_poblarSelectMoneda('ARS');
  document.getElementById('prov-codigo').focus();
}

function prov_prepararModificar() {
  if (provSelIndex === null) return;
  prov_mostrarForm();
  prov_cargarEnForm(provSelIndex);
}

function prov_cancelar() {
  prov_ocultarForm();
  provSelIndex = null;
  prov_marcarFila(null);
  prov_actualizarBotones();
}

function prov_leerForm() {
  const cod  = document.getElementById('prov-codigo').value.trim();
  const razon = document.getElementById('prov-razon').value.trim();
  if (!cod || !razon) { alert('Código y Razón Social son obligatorios.'); return null; }
  return {
    Codigo_Unico:          cod,
    Razon_Social:          razon,
    Contact:               document.getElementById('prov-contacto').value.trim(),
    Telefono:              document.getElementById('prov-telefono').value.trim(),
    Mail:                  document.getElementById('prov-mail').value.trim(),
    Domicilio:             document.getElementById('prov-domicilio').value.trim(),
    Zona:                  document.getElementById('prov-zona').value.trim(),
    Condicion_de_Iva:      document.getElementById('prov-iva').value.trim(),
    Numero_de_Cuit:        document.getElementById('prov-cuit').value.trim(),
    Credito:               document.getElementById('prov-credito').value || 0,
    Vendedor:              document.getElementById('prov-vendedor').value.trim(),
    Lista_de_Precios:      document.getElementById('prov-lista').value.trim(),
    Condicion_de_Pago:     document.getElementById('prov-condpago').value.trim(),
    Moneda:                document.getElementById('prov-moneda').value || 'ARS',
    Observaciones:         document.getElementById('prov-observaciones').value.trim(),
    Debe:                  document.getElementById('prov-debe').value  || 0,
    Haber:                 document.getElementById('prov-haber').value || 0,
    Saldo:                 document.getElementById('prov-saldo').value || 0,
  };
}

function prov_cargarEnForm(index) {
  const p = proveedores[index];
  if (!p) return;
  provSelIndex = index;
  document.getElementById('prov-codigo').value        = p.Codigo_Unico       || '';
  document.getElementById('prov-razon').value         = p.Razon_Social       || '';
  document.getElementById('prov-contacto').value      = p.Contact            || '';
  document.getElementById('prov-telefono').value      = p.Telefono           || '';
  document.getElementById('prov-mail').value          = p.Mail               || '';
  document.getElementById('prov-domicilio').value     = p.Domicilio          || '';
  document.getElementById('prov-zona').value          = p.Zona               || '';
  document.getElementById('prov-iva').value           = p.Condicion_de_Iva   || '';
  document.getElementById('prov-cuit').value          = p.Numero_de_Cuit     ?? '';
  document.getElementById('prov-credito').value       = p.Credito            ?? '';
  document.getElementById('prov-vendedor').value      = p.Vendedor           || '';
  document.getElementById('prov-lista').value         = p.Lista_de_Precios   || '';
  document.getElementById('prov-condpago').value      = p.Condicion_de_Pago  || '';
  prov_poblarSelectMoneda(p.Moneda || 'ARS');
  document.getElementById('prov-observaciones').value = p.Observaciones      || '';
  document.getElementById('prov-debe').value          = p.Debe               ?? '';
  document.getElementById('prov-haber').value         = p.Haber              ?? '';
  document.getElementById('prov-saldo').value         = p.Saldo              ?? '';
  prov_marcarFila(index);
}

// ========================
// Tabla
// ========================
function prov_renderTabla() {
  const tbody = document.querySelector('#tabla-proveedores tbody');
  if (!tbody) return;
  const q = (document.getElementById('prov-buscar')?.value || '').toLowerCase().trim();
  tbody.innerHTML = '';
  proveedores.forEach((p, index) => {
    const cod   = String(p.Codigo_Unico  || '').toLowerCase();
    const razon = String(p.Razon_Social  || '').toLowerCase();
    if (q && !cod.includes(q) && !razon.includes(q)) return;
    const tr = document.createElement('tr');
    tr.dataset.index = index;
    tr.innerHTML = `
      ${provModoSeleccion ? `<td><button class="btn-mini" onclick="event.stopPropagation();prov_tomarParaAbm(${index})" title="Seleccionar"><i class="fa-solid fa-arrow-right"></i></button></td>` : ''}
      <td>${p.Codigo_Unico  || ''}</td>
      <td>${p.Razon_Social  || ''}</td>
      <td>${p.Telefono      || ''}</td>
      <td>${p.Domicilio     || ''}</td>
      <td>${p.Numero_de_Cuit|| ''}</td>
      <td style="text-align:center;font-size:.8rem;color:#374151;">${provMonedasLista.find(m => m.Moneda === p.Moneda)?.Descripcion || p.Moneda || ''}</td>
    `;
    tr.addEventListener('click', () => {
      provSelIndex = index;
      prov_marcarFila(index);
      prov_actualizarBotones();
      const panel = document.getElementById('prov-form-panel');
      if (panel && panel.style.display !== 'none') prov_cargarEnForm(index);
    });
    tbody.appendChild(tr);
  });
  prov_marcarFila(provSelIndex);
}

function prov_marcarFila(index) {
  document.querySelectorAll('#tabla-proveedores tbody tr').forEach(tr => tr.classList.remove('fila-seleccionada'));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-proveedores tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add('fila-seleccionada');
}

// ========================
// Modo selección (desde ABM Artículos u otros)
// ========================
function prov_tomarParaAbm(index) {
  const p = proveedores[index];
  if (!p) return;
  window.ingresoProveedorSeleccionado  = p;
  const retorno = window.modoSeleccionProveedorRetorno || 'abm_articulos';
  window.modoSeleccionProveedorRetorno = null;
  window.cargarSeccion(retorno);
}
