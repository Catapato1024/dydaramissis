// abm_articulos.js
let articulos        = [];
let articuloSelIndex = null;
let _artCotizaciones = {};
let _artDescMonedas  = {};
let artModoSeleccion = false;

async function renderAbmArticulos(contenedor) {
  const _provRetorno   = window.ingresoProveedorSeleccionado || null;
  const _artEstado     = window._artEstadoGuardado           || null;
  artModoSeleccion                    = !!window.modoSeleccionArticulo;
  window.modoSeleccionArticulo        = false;
  window.ingresoProveedorSeleccionado = null;
  window._artEstadoGuardado           = null;

  contenedor.innerHTML = `
    <div class="card abm-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-art-nuevo"     class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-art-modificar" class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-art-guardar"   class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-art-eliminar"  class="btn peligro btn-sm"  disabled>Eliminar</button>
          <button type="button" id="btn-art-cancelar"  class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <!-- FORMULARIO -->
        <div id="art-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-articulo" class="abm-form" style="width:440px;">
            <div class="ing-field abm-span2">
              <label>Código</label>
              <input type="text" id="art-codigo" maxlength="25" required>
            </div>
            <div class="ing-field abm-span2">
              <label>Departamento</label>
              <select id="art-depto">
                <option value="">— Sin departamento —</option>
              </select>
            </div>
            <div class="ing-field abm-span4">
              <label>Descripción</label>
              <input type="text" id="art-descripcion" maxlength="70" required>
            </div>
            <div class="ing-field abm-span4">
              <label>Proveedor</label>
              <div style="display:flex;gap:6px;align-items:center;">
                <input type="text" id="art-proveedor" maxlength="25" style="width:110px;">
                <button type="button" id="btn-art-buscar-prov" class="btn secundario btn-sm" title="Buscar proveedor"><i class="fa-solid fa-magnifying-glass"></i></button>
                <span id="art-proveedor-nombre" style="color:#555;font-size:0.9em;font-style:italic;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></span>
              </div>
            </div>
            <div class="ing-field">
              <label>Unidad</label>
              <input type="text" id="art-unidad" maxlength="1" placeholder="U">
            </div>
            <div class="ing-field">
              <label>Cant. x Caja</label>
              <input type="number" step="0.01" id="art-cantcaja" value="0">
            </div>
            <div class="ing-field abm-span2">
              <label>Costo</label>
              <div style="display:flex;gap:4px;align-items:center;">
                <select id="art-costo-moneda" style="width:80px;flex-shrink:0;"></select>
                <input type="number" step="0.01" id="art-costo" value="0" style="flex:1;min-width:0;">
                <span id="art-costo-pesos" style="font-size:.82em;color:#2563eb;white-space:nowrap;"></span>
              </div>
            </div>
            <div class="ing-field">
              <label>Impuesto %</label>
              <select id="art-impuesto">
                <option value="0">0% — Exento</option>
              </select>
            </div>
            <div class="ing-field">
              <label>% Ganancia</label>
              <input type="number" step="0.01" id="art-pganancia" value="0">
            </div>
            <div class="ing-field">
              <label>Ganancia $</label>
              <input type="number" step="0.01" id="art-ganancia" value="0">
            </div>
            <div class="ing-field">
              <label>Precio Final $</label>
              <input type="number" step="0.01" id="art-precio" value="0">
            </div>
            <div class="ing-field">
              <label>Stock</label>
              <input type="number" step="0.01" id="art-stock" value="0">
            </div>
            <div class="ing-field">
              <label>Stock Mínimo</label>
              <input type="number" step="0.01" id="art-stockmin" value="0">
            </div>
            <div class="ing-field">
              <label>Stock Pendiente</label>
              <input type="number" step="0.01" id="art-stockpend" value="0" readonly
                     style="background:#f1f5f9;color:#6b7280;" title="Gestionado automáticamente">
            </div>
            <div class="ing-field abm-span4">
              <label>Observación</label>
              <input type="text" id="art-observacion" maxlength="100">
            </div>
          </form>
        </div>

        <!-- TABLA -->
        <div class="abm-tabla-panel">
          <input type="text" id="art-buscar" class="abm-buscar" placeholder="Buscar por código o descripción...">
          <div class="abm-tabla-scroll">
            <table id="tabla-articulos">
              <thead>
                <tr>
                  ${artModoSeleccion ? '<th style="width:36px;"></th>' : ''}
                  <th>Código</th>
                  <th>Descripción</th>
                  <th>Departamento</th>
                  <th style="text-align:right;">Costo</th>
                  <th>Moneda</th>
                  <th style="text-align:right;">Precio Venta $</th>
                  <th style="text-align:right;">Stock</th>
                  <th style="text-align:right;">Stock Pend.</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById("btn-art-nuevo").onclick     = art_prepararNuevo;
  document.getElementById("btn-art-modificar").onclick = art_prepararModificar;
  document.getElementById("btn-art-guardar").onclick   = art_guardar;
  document.getElementById("btn-art-eliminar").onclick  = art_eliminar;
  document.getElementById("btn-art-cancelar").onclick   = art_cancelar;
  document.getElementById("art-buscar").addEventListener("input", art_renderTabla);
  document.getElementById("btn-art-buscar-prov").onclick = art_irABMProveedores;
  document.getElementById("art-proveedor").addEventListener("blur", () =>
    art_mostrarNombreProveedor(document.getElementById("art-proveedor").value.trim())
  );
  document.getElementById("art-costo").addEventListener("input",   art_recalcDesdeCosto);
  document.getElementById("art-costo-moneda").addEventListener("change", art_recalcDesdeCosto);
  document.getElementById("art-pganancia").addEventListener("input", art_recalcDesdeMargen);
  document.getElementById("art-precio").addEventListener("input",    art_recalcDesdePrecio);
  document.getElementById("art-impuesto").addEventListener("change",  art_recalcDesdeMargen);

  if (_provRetorno !== null && _artEstado) {
    await Promise.all([art_cargarDepartamentos(), art_cargarImpuestos(), art_cargarMonedasCosto()]);
    art_restaurarEstado(_artEstado, _provRetorno);
    art_cargar();
  } else {
    art_cargar();
    art_cargarDepartamentos();
    art_cargarImpuestos();
    art_cargarMonedasCosto();
  }
}

async function art_cargarMonedasCosto() {
  try {
    const r = await fetch("api_monedas.php?action=listar");
    if (!r.ok) return;
    const lista = await r.json();
    _artCotizaciones = {};
    _artDescMonedas  = {};
    lista.forEach(m => {
      _artCotizaciones[m.Moneda] = parseFloat(m.Cotizacion) || 1;
      _artDescMonedas[m.Moneda]  = m.Descripcion || m.Moneda;
    });
    const sel = document.getElementById("art-costo-moneda");
    if (!sel) return;
    const valorActual = sel.value;
    sel.innerHTML = '';
    lista.forEach(m => {
      const opt = document.createElement("option");
      opt.value       = m.Moneda;
      opt.textContent = m.Descripcion;
      sel.appendChild(opt);
    });
    if (valorActual) sel.value = valorActual;
    art_recalcDesdeCosto();
  } catch(_) {}
}

function art_getCostoPesos() {
  const mon = document.getElementById("art-costo-moneda")?.value || '';
  const cot = _artCotizaciones[mon] ?? 1;
  return parseFloat(document.getElementById("art-costo")?.value || 0) * cot;
}

function art_actualizarCostoPesos() {
  const sp = document.getElementById("art-costo-pesos");
  if (!sp) return;
  const mon      = document.getElementById("art-costo-moneda")?.value || '';
  const enPesos  = art_getCostoPesos();
  const fmt = v => v.toLocaleString("es-AR", { minimumFractionDigits: 2 });
  sp.textContent = mon && mon !== 'ARS' ? `= $ ${fmt(enPesos)}` : '';
}

// Costo o moneda cambiaron → actualiza display y recalcula precio/ganancia
function art_recalcDesdeCosto() {
  art_actualizarCostoPesos();
  const costoPesos = art_getCostoPesos();
  if (costoPesos <= 0) return;
  const pgan   = parseFloat(document.getElementById("art-pganancia")?.value || 0);
  const precio = parseFloat(document.getElementById("art-precio")?.value   || 0);
  if (pgan !== 0) {
    art_recalcDesdeMargen();
  } else if (precio > 0) {
    art_recalcDesdePrecio();
  }
}

// Usuario puso % Ganancia → calcula Precio Final y Ganancia $
function art_recalcDesdeMargen() {
  const costoPesos = art_getCostoPesos();
  if (costoPesos <= 0) return;
  const pgan        = parseFloat(document.getElementById("art-pganancia")?.value || 0);
  const precioFinal = parseFloat((costoPesos * (1 + pgan / 100)).toFixed(2));
  const ganancia    = parseFloat((precioFinal - costoPesos).toFixed(2));
  const elP = document.getElementById("art-precio");    if (elP) elP.value = precioFinal;
  const elG = document.getElementById("art-ganancia");  if (elG) elG.value = ganancia;
}

// Usuario puso Precio Final → calcula Ganancia $ y % Ganancia
function art_recalcDesdePrecio() {
  const costoPesos = art_getCostoPesos();
  if (costoPesos <= 0) return;
  const precio   = parseFloat(document.getElementById("art-precio")?.value || 0);
  const ganancia = parseFloat((precio - costoPesos).toFixed(2));
  const pgan     = parseFloat(((ganancia / costoPesos) * 100).toFixed(2));
  const elG  = document.getElementById("art-ganancia");  if (elG)  elG.value  = ganancia;
  const elPG = document.getElementById("art-pganancia"); if (elPG) elPG.value = pgan;
}

async function art_cargarImpuestos() {
  try {
    const r = await fetch("api_impuestos.php?action=listar");
    if (!r.ok) return;
    const lista = await r.json();
    const sel = document.getElementById("art-impuesto");
    if (!sel) return;
    const valorActual = sel.value;
    sel.innerHTML = '';
    lista.forEach(imp => {
      const opt = document.createElement("option");
      opt.value       = imp.porcentaje;
      opt.textContent = `${parseFloat(imp.porcentaje)}%`;
      sel.appendChild(opt);
    });
    sel.value = valorActual;
  } catch(_) {}
}

async function art_cargarDepartamentos() {
  try {
    const r = await fetch("api_departamentos.php?action=listar");
    if (!r.ok) return;
    const deps = await r.json();
    const sel  = document.getElementById("art-depto");
    if (!sel) return;
    const valorActual = sel.value;
    // Limpia y recarga opciones
    sel.innerHTML = '<option value="">— Sin departamento —</option>';
    deps.forEach(d => {
      const opt = document.createElement("option");
      opt.value       = d.Descripcion;
      opt.textContent = d.Descripcion;
      sel.appendChild(opt);
    });
    sel.value = valorActual;
  } catch(_) {}
}

// ========================
// Mostrar / ocultar form
// ========================
function art_mostrarForm() {
  document.getElementById("art-form-panel").style.display = "";
  document.getElementById("btn-art-guardar").style.display = "";
  document.getElementById("btn-art-modificar").style.display = "none";
  art_cargarDepartamentos();
  art_cargarImpuestos();
  art_cargarMonedasCosto();
}
function art_ocultarForm() {
  document.getElementById("art-form-panel").style.display = "none";
  document.getElementById("btn-art-guardar").style.display = "none";
  const btnMod = document.getElementById("btn-art-modificar");
  if (btnMod) btnMod.style.display = "";
}
function art_actualizarBotones() {
  const hay = articuloSelIndex !== null;
  const m = document.getElementById("btn-art-modificar");
  const e = document.getElementById("btn-art-eliminar");
  if (m) m.disabled = !hay;
  if (e) e.disabled = !hay;
}

// ========================
// API
// ========================
async function art_cargar() {
  try {
    const res = await fetch("api_articulos.php?action=listar");
    if (!res.ok) throw new Error("HTTP " + res.status);
    articulos = await res.json();
    articuloSelIndex = null;
    art_renderTabla();
    art_actualizarBotones();
  } catch (err) {
    alert("Error al listar artículos: " + err.message);
  }
}

async function art_guardar() {
  const datos = art_leerForm();
  if (!datos) return;
  try {
    const res = await fetch("api_articulos.php?action=guardar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || "Error al guardar");
    await art_cargar();
    art_ocultarForm();
    const idx = articulos.findIndex(a => String(a.Codigo_Unico) === String(datos.Codigo_Unico));
    articuloSelIndex = idx !== -1 ? idx : null;
    art_marcarFila(articuloSelIndex);
    art_actualizarBotones();
    if (artModoSeleccion && articuloSelIndex !== null) {
      art_seleccionarArticulo(articulos[articuloSelIndex]);
    }
  } catch (err) {
    alert("Error: " + err.message);
  }
}

async function art_eliminar() {
  if (articuloSelIndex === null) return;
  const a = articulos[articuloSelIndex];
  if (!confirm(`¿Eliminar el artículo ${a.Codigo_Unico} - ${a.Descripcion}?`)) return;
  try {
    const res = await fetch("api_articulos.php?action=eliminar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ Codigo_Unico: a.Codigo_Unico }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || "Error al eliminar");
    await art_cargar();
    art_ocultarForm();
    articuloSelIndex = null;
    art_actualizarBotones();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

// ========================
// Formulario
// ========================
function art_prepararNuevo() {
  document.getElementById("form-articulo").reset();
  const sp = document.getElementById("art-proveedor-nombre");
  if (sp) sp.textContent = "";
  articuloSelIndex = null;
  art_marcarFila(null);
  art_actualizarBotones();
  art_mostrarForm();
  document.getElementById("art-codigo").focus();
}

function art_prepararModificar() {
  if (articuloSelIndex === null) return;
  art_mostrarForm();
  art_cargarEnForm(articuloSelIndex);
}

function art_cancelar() {
  art_ocultarForm();
  articuloSelIndex = null;
  art_marcarFila(null);
  art_actualizarBotones();
}

function art_leerForm() {
  const cod  = document.getElementById("art-codigo").value.trim();
  const desc = document.getElementById("art-descripcion").value.trim();
  if (!cod || !desc) { alert("Código y Descripción son obligatorios."); return null; }
  return {
    Codigo_Unico:       cod,
    Descripcion:        desc,
    Departamento:       document.getElementById("art-depto").value.trim(),
    Proveedor:          document.getElementById("art-proveedor").value.trim(),
    Unidad_de_Medida:   document.getElementById("art-unidad").value.trim(),
    Cantidad_por_Caja:  document.getElementById("art-cantcaja").value,
    Costo:              document.getElementById("art-costo").value,
    Moneda_Costo:       document.getElementById("art-costo-moneda").value,
    Impuesto:           document.getElementById("art-impuesto").value,
    Porcentaje_Ganacia: document.getElementById("art-pganancia").value,
    Ganacia:            document.getElementById("art-ganancia").value,
    Precio_Final:       document.getElementById("art-precio").value,
    Stock:              document.getElementById("art-stock").value,
    Stock_Minimo:       document.getElementById("art-stockmin").value,
    Stock_Pendiente:    document.getElementById("art-stockpend").value,
    Observacion:        document.getElementById("art-observacion").value.trim(),
  };
}

function art_cargarEnForm(index) {
  const a = articulos[index];
  if (!a) return;
  articuloSelIndex = index;
  document.getElementById("art-codigo").value      = a.Codigo_Unico       || "";
  document.getElementById("art-descripcion").value = a.Descripcion        || "";
  document.getElementById("art-depto").value       = a.Departamento       || "";
  document.getElementById("art-proveedor").value   = a.Proveedor          || "";
  art_mostrarNombreProveedor(a.Proveedor || "");
  document.getElementById("art-unidad").value      = a.Unidad_de_Medida   || "";
  document.getElementById("art-cantcaja").value    = a.Cantidad_por_Caja  ?? 0;
  document.getElementById("art-costo").value        = a.Costo        ?? 0;
  document.getElementById("art-costo-moneda").value = a.Moneda_Costo || '';
  art_recalcDesdeCosto();
  document.getElementById("art-impuesto").value    = a.Impuesto           ?? 0;
  document.getElementById("art-pganancia").value   = a.Porcentaje_Ganacia ?? 0;
  document.getElementById("art-ganancia").value    = a.Ganacia            ?? 0;
  document.getElementById("art-precio").value      = a.Precio_Final       ?? 0;
  document.getElementById("art-stock").value       = a.Stock              ?? 0;
  document.getElementById("art-stockmin").value    = a.Stock_Minimo       ?? 0;
  document.getElementById("art-stockpend").value   = a.Stock_Pendiente    ?? 0;
  document.getElementById("art-observacion").value = a.Observacion        || "";
  art_marcarFila(index);
}

// ========================
// Tabla
// ========================
function art_renderTabla() {
  const tbody = document.querySelector("#tabla-articulos tbody");
  if (!tbody) return;
  const termino    = (document.getElementById("art-buscar")?.value || "").toLowerCase().trim();
  const modoSelArt = artModoSeleccion;

  tbody.innerHTML = "";
  articulos.forEach((a, index) => {
    const cod  = String(a.Codigo_Unico || "").toLowerCase();
    const desc = String(a.Descripcion  || "").toLowerCase();
    if (termino && !cod.includes(termino) && !desc.includes(termino)) return;

    const tr = document.createElement("tr");
    tr.dataset.index = index;

    const fmtP = v => parseFloat(v) ? parseFloat(v).toLocaleString("es-AR", { minimumFractionDigits: 2 }) : "";

    tr.innerHTML = `
      ${modoSelArt ? `<td><button class="btn-mini" onclick="event.stopPropagation();art_tomarPorIndice(${index})" title="Seleccionar"><i class="fa-solid fa-arrow-right"></i></button></td>` : ''}
      <td>${a.Codigo_Unico  || ""}</td>
      <td>${a.Descripcion   || ""}</td>
      <td>${a.Departamento  || ""}</td>
      <td style="text-align:right;">${fmtP(a.Costo)}</td>
      <td>${_artDescMonedas[a.Moneda_Costo] || a.Moneda_Costo || ""}</td>
      <td style="text-align:right;">${fmtP(a.Precio_Final)}</td>
      <td style="text-align:right;">${fmtP(a.Stock)}</td>
      <td style="text-align:right;color:${parseFloat(a.Stock_Pendiente)>0?'#f59e0b':''};">${fmtP(a.Stock_Pendiente)}</td>
    `;

    tr.addEventListener("click", () => {
      articuloSelIndex = index;
      art_marcarFila(index);
      art_actualizarBotones();
      const panel = document.getElementById("art-form-panel");
      if (panel && panel.style.display !== "none") art_cargarEnForm(index);
    });

    tbody.appendChild(tr);
  });

  art_marcarFila(articuloSelIndex);
}

function art_seleccionarArticulo(a) {
  window.ingresoArticuloSeleccionado  = a;
  artModoSeleccion                    = false;
  const retorno = window.modoSeleccionArticuloRetorno || "compra_facturas";
  window.modoSeleccionArticuloRetorno = null;
  if (window.cargarSeccion) window.cargarSeccion(retorno);
}

function art_marcarFila(index) {
  document.querySelectorAll("#tabla-articulos tbody tr").forEach(tr => tr.classList.remove("fila-seleccionada"));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-articulos tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add("fila-seleccionada");
}

// ========================
// Nombre de proveedor por código
// ========================
async function art_mostrarNombreProveedor(codigo) {
  const sp = document.getElementById("art-proveedor-nombre");
  if (!sp) return;
  if (!codigo) { sp.textContent = ""; return; }
  try {
    const r = await fetch(`api_proveedores.php?action=buscar&codigo=${encodeURIComponent(codigo)}`);
    if (!r.ok) { sp.textContent = ""; return; }
    const p = await r.json();
    sp.textContent = p ? p.Razon_Social : "";
  } catch(_) { sp.textContent = ""; }
}

// ========================
// Navegación a ABM Proveedores
// ========================
function art_irABMProveedores() {
  window._artEstadoGuardado = {
    Codigo_Unico:       document.getElementById("art-codigo").value,
    Descripcion:        document.getElementById("art-descripcion").value,
    Departamento:       document.getElementById("art-depto").value,
    Proveedor:          document.getElementById("art-proveedor").value,
    Unidad_de_Medida:   document.getElementById("art-unidad").value,
    Cantidad_por_Caja:  document.getElementById("art-cantcaja").value,
    Costo:              document.getElementById("art-costo").value,
    Moneda_Costo:       document.getElementById("art-costo-moneda").value,
    Impuesto:           document.getElementById("art-impuesto").value,
    Porcentaje_Ganacia: document.getElementById("art-pganancia").value,
    Ganacia:            document.getElementById("art-ganancia").value,
    Precio_Final:       document.getElementById("art-precio").value,
    Stock:              document.getElementById("art-stock").value,
    Stock_Minimo:       document.getElementById("art-stockmin").value,
    Observacion:        document.getElementById("art-observacion").value,
  };
  window.modoSeleccionProveedor        = true;
  window.modoSeleccionProveedorRetorno = "abm_articulos";
  window.cargarSeccion("abm_proveedores");
}

function art_tomarPorIndice(i) {
  art_seleccionarArticulo(articulos[i]);
}

function art_restaurarEstado(estado, prov) {
  articuloSelIndex = null;
  art_mostrarForm();
  document.getElementById("art-codigo").value      = estado.Codigo_Unico       || "";
  document.getElementById("art-descripcion").value = estado.Descripcion        || "";
  document.getElementById("art-depto").value       = estado.Departamento       || "";
  const provCod = typeof prov === "object" ? (prov.Codigo_Unico || "") : (prov || "");
  document.getElementById("art-proveedor").value   = provCod;
  const sp = document.getElementById("art-proveedor-nombre");
  if (sp) sp.textContent = typeof prov === "object" ? (prov.Razon_Social || "") : "";
  document.getElementById("art-unidad").value      = estado.Unidad_de_Medida   || "";
  document.getElementById("art-cantcaja").value    = estado.Cantidad_por_Caja  ?? 0;
  document.getElementById("art-costo").value        = estado.Costo        ?? 0;
  document.getElementById("art-costo-moneda").value = estado.Moneda_Costo || '';
  art_recalcDesdeCosto();
  document.getElementById("art-impuesto").value    = estado.Impuesto           ?? 0;
  document.getElementById("art-pganancia").value   = estado.Porcentaje_Ganacia ?? 0;
  document.getElementById("art-ganancia").value    = estado.Ganacia            ?? 0;
  document.getElementById("art-precio").value      = estado.Precio_Final       ?? 0;
  document.getElementById("art-stock").value       = estado.Stock              ?? 0;
  document.getElementById("art-stockmin").value    = estado.Stock_Minimo       ?? 0;
  document.getElementById("art-stockpend").value   = estado.Stock_Pendiente    ?? 0;
  document.getElementById("art-observacion").value = estado.Observacion        || "";
  art_actualizarBotones();
}
