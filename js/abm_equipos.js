// abm_equipos.js  (TIPOS DE EQUIPOS)
const API_EQUIPOS_URL = "api_equipos.php";

let tiposEquipos = [];
let tipoEquipoSeleccionadoIndex = null;

function renderAbmEquipos(contenedor) {
  const esSeleccionDesdeIngreso = !!window.modoSeleccionTipoEquipo;

  contenedor.innerHTML = `
    <div class="card abm-card">

      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-teq-nuevo"      class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-teq-modificar"  class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-teq-guardar"    class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-teq-eliminar"   class="btn peligro btn-sm" disabled>Eliminar</button>
          <button type="button" id="btn-teq-cancelar"   class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <div class="abm-panel">

        <div id="teq-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-tipo-equipo" class="abm-form">
            <div class="ing-field abm-span2">
              <label>Código</label>
              <input type="text" id="teq-codigo" maxlength="30" required>
            </div>
            <div class="ing-field abm-span4">
              <label>Descripción</label>
              <input type="text" id="teq-descripcion" maxlength="40" required>
            </div>
          </form>
        </div>

        <div class="abm-tabla-panel">
          <input type="text" id="teq-buscar" class="abm-buscar" placeholder="Buscar por código o descripción...">
          <div class="abm-tabla-scroll">
            <table id="tabla-tipos-equipos">
              <thead>
                <tr>
                  ${esSeleccionDesdeIngreso ? `<th></th>` : ``}
                  <th>Código</th>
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

  document.getElementById("btn-teq-nuevo").onclick     = teq_prepararNuevo;
  document.getElementById("btn-teq-modificar").onclick = teq_prepararModificar;
  document.getElementById("btn-teq-guardar").onclick   = teq_guardarDesdeFormulario;
  document.getElementById("btn-teq-eliminar").onclick  = teq_eliminarSeleccionado;
  document.getElementById("btn-teq-cancelar").onclick  = teq_cancelar;

  document.getElementById("teq-buscar").addEventListener("input", teq_renderTablaFiltrada);

  teq_cargarDesdeServidor();
}

// =============================
// Mostrar / ocultar formulario
// =============================
function teq_mostrarFormulario() {
  document.getElementById("teq-form-panel").style.display = "";
  document.getElementById("btn-teq-guardar").style.display = "";
  document.getElementById("btn-teq-modificar").style.display = "none";
}

function teq_ocultarFormulario() {
  document.getElementById("teq-form-panel").style.display = "none";
  document.getElementById("btn-teq-guardar").style.display = "none";
  const btnMod = document.getElementById("btn-teq-modificar");
  if (btnMod) btnMod.style.display = "";
}

function teq_actualizarBotones() {
  const hay = tipoEquipoSeleccionadoIndex !== null;
  const btnMod = document.getElementById("btn-teq-modificar");
  const btnEli = document.getElementById("btn-teq-eliminar");
  if (btnMod) btnMod.disabled = !hay;
  if (btnEli) btnEli.disabled = !hay;
}

// =============================
// API llamadas
// =============================
async function teq_cargarDesdeServidor() {
  try {
    const res = await fetch(`${API_EQUIPOS_URL}?action=listar`);
    if (!res.ok) throw new Error("HTTP " + res.status);
    tiposEquipos = await res.json();
    tipoEquipoSeleccionadoIndex = null;
    teq_renderTablaFiltrada();
    teq_actualizarBotones();
  } catch (err) {
    alert("Error al listar tipos de equipos: " + err.message);
  }
}

async function teq_guardarDesdeFormulario() {
  const datos = teq_leerFormulario();
  if (!datos) return;

  try {
    const res = await fetch(`${API_EQUIPOS_URL}?action=guardar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || "Error al guardar");

    await teq_cargarDesdeServidor();
    teq_ocultarFormulario();
    const idx = tiposEquipos.findIndex((t) => String(t.Codigo) === String(datos.Codigo));
    tipoEquipoSeleccionadoIndex = idx !== -1 ? idx : null;
    teq_marcarFilaSeleccionada(tipoEquipoSeleccionadoIndex);
    teq_actualizarBotones();
  } catch (err) {
    alert("Error al guardar tipo de equipo: " + err.message);
  }
}

async function teq_eliminarSeleccionado() {
  if (tipoEquipoSeleccionadoIndex === null) {
    alert("Seleccioná un tipo de equipo de la lista primero.");
    return;
  }
  const t = tiposEquipos[tipoEquipoSeleccionadoIndex];
  if (!confirm(`¿Eliminar el tipo de equipo ${t.Codigo} - ${t.Descripcion}?`)) return;

  try {
    const res = await fetch(`${API_EQUIPOS_URL}?action=eliminar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ Codigo: t.Codigo }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || "Error al eliminar");

    await teq_cargarDesdeServidor();
    teq_ocultarFormulario();
    tipoEquipoSeleccionadoIndex = null;
    teq_actualizarBotones();
  } catch (err) {
    alert("Error al eliminar tipo de equipo: " + err.message);
  }
}

// =============================
// Helpers de formulario / tabla
// =============================
function teq_prepararNuevo() {
  const f = document.getElementById("form-tipo-equipo");
  if (f) f.reset();
  tipoEquipoSeleccionadoIndex = null;
  teq_marcarFilaSeleccionada(null);
  teq_actualizarBotones();
  teq_mostrarFormulario();
  const inpCodigo = document.getElementById("teq-codigo");
  if (inpCodigo) inpCodigo.focus();
}

function teq_prepararModificar() {
  if (tipoEquipoSeleccionadoIndex === null) return;
  teq_mostrarFormulario();
  teq_cargarEnFormulario(tipoEquipoSeleccionadoIndex);
}

function teq_cancelar() {
  teq_ocultarFormulario();
  tipoEquipoSeleccionadoIndex = null;
  teq_marcarFilaSeleccionada(null);
  teq_actualizarBotones();
}

function teq_leerFormulario() {
  const codigo = document.getElementById("teq-codigo").value.trim();
  const desc   = document.getElementById("teq-descripcion").value.trim();
  if (!codigo || !desc) {
    alert("Código y Descripción son obligatorios.");
    return null;
  }
  return { Codigo: codigo, Descripcion: desc };
}

function teq_cargarEnFormulario(index) {
  const t = tiposEquipos[index];
  if (!t) return;
  tipoEquipoSeleccionadoIndex = index;
  document.getElementById("teq-codigo").value      = t.Codigo      || "";
  document.getElementById("teq-descripcion").value = t.Descripcion || "";
  teq_marcarFilaSeleccionada(index);
}

function teq_marcarFilaSeleccionada(index) {
  document.querySelectorAll("#tabla-tipos-equipos tbody tr").forEach((tr) => tr.classList.remove("fila-seleccionada"));
  if (index === null || index === undefined) return;
  const fila = document.querySelector(`#tabla-tipos-equipos tbody tr[data-index="${index}"]`);
  if (fila) fila.classList.add("fila-seleccionada");
}

function teq_renderTablaFiltrada() {
  const tbody = document.querySelector("#tabla-tipos-equipos tbody");
  if (!tbody) return;

  const termino = (document.getElementById("teq-buscar")?.value || "").toLowerCase().trim();
  const esSeleccionDesdeIngreso = !!window.modoSeleccionTipoEquipo;

  tbody.innerHTML = "";
  tiposEquipos.forEach((t, index) => {
    const cod = String(t.Codigo || "").toLowerCase();
    const des = String(t.Descripcion || "").toLowerCase();

    if (!termino || cod.includes(termino) || des.includes(termino)) {
      const tr = document.createElement("tr");
      tr.dataset.index = index;
      tr.dataset.codigo = t.Codigo;

      let celdasSeleccion = "";
      if (esSeleccionDesdeIngreso) {
        celdasSeleccion = `<td class="btn-seleccionar">
          <button class="btn-mini btn-tomar-tipo-equipo" title="Tomar tipo de equipo" data-cod="${t.Codigo}">
            <i class="fa-solid fa-arrow-right"></i>
          </button></td>`;
      }

      tr.innerHTML = `
        ${celdasSeleccion}
        <td>${t.Codigo || ""}</td>
        <td>${t.Descripcion || ""}</td>
      `;
      tbody.appendChild(tr);

      tr.addEventListener("click", () => {
        tipoEquipoSeleccionadoIndex = index;
        teq_marcarFilaSeleccionada(index);
        teq_actualizarBotones();
        const panel = document.getElementById("teq-form-panel");
        if (panel && panel.style.display !== "none") {
          teq_cargarEnFormulario(index);
        }
      });

      if (esSeleccionDesdeIngreso) {
        const btn = tr.querySelector(".btn-tomar-tipo-equipo");
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          teq_tomarParaIngreso(btn.dataset.cod);
        });
      }
    }
  });

  teq_marcarFilaSeleccionada(tipoEquipoSeleccionadoIndex);
}

// =============================
// Integración con Ingreso Taller
// =============================
function teq_tomarParaIngreso(codigo) {
  const t = tiposEquipos.find((x) => String(x.Codigo) === String(codigo));
  if (!t) return;
  window.ingresoTipoEquipoSeleccionado = t;
  window.modoSeleccionTipoEquipo = false;
  if (typeof window.cargarSeccion === "function") {
    window.cargarSeccion("taller_ingreso");
  }
}
