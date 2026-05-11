// abm_marcas.js
let marcas = [];
let marcaSeleccionadaIndex = null;

function renderAbmMarcas(contenedor) {
  const esSeleccionDesdeIngreso = !!window.modoSeleccionMarca;

  contenedor.innerHTML = `
    <div class="card abm-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-mar-nuevo"      class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-mar-modificar"  class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-mar-guardar"    class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-mar-eliminar"   class="btn peligro btn-sm" disabled>Eliminar</button>
          <button type="button" id="btn-mar-cancelar"   class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <div id="mar-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-marca" class="abm-form">
            <div class="ing-field abm-span2">
              <label>Código</label>
              <input type="text" id="mar-codigo" maxlength="2" required>
            </div>
            <div class="ing-field abm-span4">
              <label>Marca</label>
              <input type="text" id="mar-descripcion" maxlength="70" required>
            </div>
          </form>
        </div>

        <div class="abm-tabla-panel">
          <input type="text" id="mar-buscar" class="abm-buscar" placeholder="Buscar por código o marca...">
          <div class="abm-tabla-scroll">
            <table id="tabla-marcas">
              <thead>
                <tr>
                  ${esSeleccionDesdeIngreso ? `<th></th>` : ``}
                  <th>Código</th>
                  <th>Marca</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  document.getElementById("btn-mar-nuevo").onclick     = mar_prepararNuevo;
  document.getElementById("btn-mar-modificar").onclick = mar_prepararModificar;
  document.getElementById("btn-mar-guardar").onclick   = mar_guardarDesdeFormulario;
  document.getElementById("btn-mar-eliminar").onclick  = mar_eliminarSeleccionado;
  document.getElementById("btn-mar-cancelar").onclick  = mar_cancelar;

  document.getElementById("mar-buscar").addEventListener("input", mar_renderTablaFiltrada);

  mar_cargarDesdeServidor();
}

// =============================
// Mostrar / ocultar formulario
// =============================
function mar_mostrarFormulario() {
  document.getElementById("mar-form-panel").style.display = "";
  document.getElementById("btn-mar-guardar").style.display = "";
  document.getElementById("btn-mar-modificar").style.display = "none";
}

function mar_ocultarFormulario() {
  document.getElementById("mar-form-panel").style.display = "none";
  document.getElementById("btn-mar-guardar").style.display = "none";
  const btnMod = document.getElementById("btn-mar-modificar");
  if (btnMod) btnMod.style.display = "";
}

function mar_actualizarBotones() {
  const hay = marcaSeleccionadaIndex !== null;
  const btnMod = document.getElementById("btn-mar-modificar");
  const btnEli = document.getElementById("btn-mar-eliminar");
  if (btnMod) btnMod.disabled = !hay;
  if (btnEli) btnEli.disabled = !hay;
}

// =============================
// API llamadas
// =============================
async function mar_cargarDesdeServidor() {
  try {
    const res = await fetch("api_marcas.php?action=listar");
    if (!res.ok) throw new Error("HTTP " + res.status);
    marcas = await res.json();
    marcaSeleccionadaIndex = null;
    mar_renderTablaFiltrada();
    mar_actualizarBotones();
  } catch (err) {
    alert("Error al listar marcas: " + err.message);
  }
}

async function mar_guardarDesdeFormulario() {
  const datos = mar_leerFormulario();
  if (!datos) return;

  try {
    const res = await fetch("api_marcas.php?action=guardar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || "Error al guardar");

    await mar_cargarDesdeServidor();
    mar_ocultarFormulario();
    const idx = marcas.findIndex((m) => String(m.Codigo) === String(datos.Codigo));
    marcaSeleccionadaIndex = idx !== -1 ? idx : null;
    mar_marcarFilaSeleccionada(marcaSeleccionadaIndex);
    mar_actualizarBotones();
  } catch (err) {
    alert("Error al guardar marca: " + err.message);
  }
}

async function mar_eliminarSeleccionado() {
  if (marcaSeleccionadaIndex === null) {
    alert("Seleccioná una marca de la lista primero.");
    return;
  }
  const m = marcas[marcaSeleccionadaIndex];
  if (!confirm(`¿Eliminar la marca ${m.Codigo} - ${m.Marca}?`)) return;

  try {
    const res = await fetch("api_marcas.php?action=eliminar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ Codigo: m.Codigo }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || "Error al eliminar");

    await mar_cargarDesdeServidor();
    mar_ocultarFormulario();
    marcaSeleccionadaIndex = null;
    mar_actualizarBotones();
  } catch (err) {
    alert("Error al eliminar marca: " + err.message);
  }
}

// =============================
// Helpers de formulario / tabla
// =============================
function mar_prepararNuevo() {
  const f = document.getElementById("form-marca");
  if (f) f.reset();
  marcaSeleccionadaIndex = null;
  mar_marcarFilaSeleccionada(null);
  mar_actualizarBotones();
  mar_mostrarFormulario();
  const inpCodigo = document.getElementById("mar-codigo");
  if (inpCodigo) inpCodigo.focus();
}

function mar_prepararModificar() {
  if (marcaSeleccionadaIndex === null) return;
  mar_mostrarFormulario();
  mar_cargarEnFormulario(marcaSeleccionadaIndex);
}

function mar_cancelar() {
  mar_ocultarFormulario();
  marcaSeleccionadaIndex = null;
  mar_marcarFilaSeleccionada(null);
  mar_actualizarBotones();
}

function mar_leerFormulario() {
  const codigo = document.getElementById("mar-codigo").value.trim();
  const marca  = document.getElementById("mar-descripcion").value.trim();
  if (!codigo || !marca) {
    alert("Código y Marca son obligatorios.");
    return null;
  }
  return { Codigo: codigo, Marca: marca };
}

function mar_cargarEnFormulario(index) {
  const m = marcas[index];
  if (!m) return;
  marcaSeleccionadaIndex = index;
  document.getElementById("mar-codigo").value      = m.Codigo || "";
  document.getElementById("mar-descripcion").value = m.Marca  || "";
  mar_marcarFilaSeleccionada(index);
}

function mar_marcarFilaSeleccionada(index) {
  document.querySelectorAll("#tabla-marcas tbody tr").forEach((tr) => tr.classList.remove("fila-seleccionada"));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-marcas tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add("fila-seleccionada");
}

function mar_renderTablaFiltrada() {
  const tbody = document.querySelector("#tabla-marcas tbody");
  if (!tbody) return;

  const termino = (document.getElementById("mar-buscar")?.value || "").toLowerCase().trim();
  const esSeleccionDesdeIngreso = !!window.modoSeleccionMarca;

  tbody.innerHTML = "";
  marcas.forEach((m, index) => {
    const cod = String(m.Codigo || "").toLowerCase();
    const des = String(m.Marca || "").toLowerCase();

    if (!termino || cod.includes(termino) || des.includes(termino)) {
      const tr = document.createElement("tr");
      tr.dataset.index = index;
      tr.dataset.codigo = m.Codigo;

      let celdasSeleccion = "";
      if (esSeleccionDesdeIngreso) {
        celdasSeleccion = `<td class="btn-seleccionar">
          <button class="btn-mini btn-tomar-marca" title="Tomar marca" data-cod="${m.Codigo}">
            <i class="fa-solid fa-arrow-right"></i>
          </button></td>`;
      }

      tr.innerHTML = `
        ${celdasSeleccion}
        <td>${m.Codigo || ""}</td>
        <td>${m.Marca || ""}</td>
      `;
      tbody.appendChild(tr);

      tr.addEventListener("click", () => {
        marcaSeleccionadaIndex = index;
        mar_marcarFilaSeleccionada(index);
        mar_actualizarBotones();
        const panel = document.getElementById("mar-form-panel");
        if (panel && panel.style.display !== "none") {
          mar_cargarEnFormulario(index);
        }
      });

      if (esSeleccionDesdeIngreso) {
        const btn = tr.querySelector(".btn-tomar-marca");
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          mar_tomarParaIngreso(btn.dataset.cod);
        });
      }
    }
  });

  mar_marcarFilaSeleccionada(marcaSeleccionadaIndex);
}

// =============================
// Integración con Ingreso Taller
// =============================
function mar_tomarParaIngreso(codigo) {
  const m = marcas.find((x) => String(x.Codigo) === String(codigo));
  if (!m) return;
  window.ingresoMarcaSeleccionada = m;
  window.modoSeleccionMarca = false;
  if (typeof window.cargarSeccion === "function") {
    window.cargarSeccion("taller_ingreso");
  }
}
