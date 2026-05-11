// abm_clientes.js
let clientes = [];
let clienteSeleccionadoIndex = null;

function renderAbmCliente(contenedor) {
  const modoSeleccion = !!window.modoSeleccionCliente;

  contenedor.innerHTML = `
    <div class="card abm-card">

      <!-- TÍTULO + BOTONES -->
      <div class="abm-header">
        <div style="display:flex;gap:6px;">
          <button type="button" id="btn-cli-nuevo"      class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-cli-modificar"  class="btn btn-sm" disabled>Modificar</button>
          <button type="button" id="btn-cli-guardar"    class="btn primario btn-sm" style="display:none;">Guardar</button>
          <button type="button" id="btn-cli-eliminar"   class="btn peligro btn-sm" disabled>Eliminar</button>
          <button type="button" id="btn-cli-cancelar"   class="btn btn-sm">Cancelar</button>
        </div>
      </div>

      <!-- PANEL: FORM izquierda (oculto al inicio) | TABLA derecha -->
      <div class="abm-panel">

        <!-- FORMULARIO (oculto hasta Nuevo / Modificar) -->
        <div id="cli-form-panel" class="abm-form-panel" style="display:none;">
          <form id="form-cliente" class="abm-form">

            <!-- Fila 1: Código + Razón Social -->
            <div class="ing-field">
              <label>Código</label>
              <input type="text" id="cli-codigo" maxlength="10" required>
            </div>
            <div class="ing-field abm-span3">
              <label>Razón Social</label>
              <input type="text" id="cli-razon" maxlength="70" required>
            </div>

            <!-- Fila 2: Contacto + Mail -->
            <div class="ing-field abm-span2">
              <label>Contacto</label>
              <input type="text" id="cli-contacto" maxlength="70">
            </div>
            <div class="ing-field abm-span2">
              <label>Mail</label>
              <input type="email" id="cli-mail" maxlength="100">
            </div>

            <!-- Fila 3: Teléfono + Domicilio -->
            <div class="ing-field">
              <label>Teléfono</label>
              <input type="text" id="cli-telefono" maxlength="30">
            </div>
            <div class="ing-field abm-span3">
              <label>Domicilio</label>
              <input type="text" id="cli-direccion" maxlength="100">
            </div>

            <!-- Fila 4: Zona + Descripción (cod_postales) -->
            <div class="ing-field" style="position:relative;">
              <label>Zona</label>
              <input type="text" id="cli-zona" maxlength="80" autocomplete="off"
                placeholder="Código o localidad...">
              <div id="cli-cp-dropdown" style="display:none;position:absolute;top:100%;left:0;z-index:200;
                background:#fff;border:1px solid #cbd5e1;border-radius:6px;box-shadow:0 4px 12px #0002;
                max-height:200px;overflow-y:auto;min-width:340px;font-size:.85em;"></div>
            </div>
            <div class="ing-field abm-span3">
              <label>&nbsp;</label>
              <input type="text" id="cli-zona-desc" readonly
                style="background:#f8fafc;color:#555;cursor:default;" placeholder="Localidad - Provincia">
            </div>

            <!-- Fila 5: CUIT + Condición IVA -->
            <div class="ing-field abm-span2">
              <label>CUIT</label>
              <input type="text" id="cli-cuit" maxlength="20">
            </div>
            <div class="ing-field abm-span2">
              <label>Condición IVA</label>
              <select id="cli-iva"></select>
            </div>

            <!-- Fila 6: Vendedor + Lista Precios -->
            <div class="ing-field abm-span2">
              <label>Vendedor</label>
              <select id="cli-vendedor"></select>
            </div>
            <div class="ing-field abm-span2">
              <label>Lista Precios</label>
              <select id="cli-lista"></select>
            </div>

            <!-- Fila 7: Condición de Pago + Crédito -->
            <div class="ing-field abm-span2">
              <label>Cond. Pago</label>
              <select id="cli-condpago"></select>
            </div>
            <div class="ing-field">
              <label>Crédito</label>
              <input type="number" step="0.01" id="cli-credito">
            </div>
            <div class="ing-field"></div>

            <!-- Debe / Haber / Saldo: ocultos, se siguen guardando -->
            <div style="display:none;">
              <input type="number" id="cli-debe">
              <input type="number" id="cli-haber">
              <input type="number" id="cli-saldo">
            </div>

            <!-- Fila 8: Observaciones -->
            <div class="ing-field abm-span4">
              <label>Observaciones</label>
              <textarea id="cli-observaciones" rows="2" maxlength="200" style="resize:none;"></textarea>
            </div>

          </form>
        </div>

        <!-- TABLA -->
        <div class="abm-tabla-panel">
          <input type="text" id="cli-buscar" class="abm-buscar" placeholder="Buscar por código o razón social...">
          <div class="abm-tabla-scroll">
            <table id="tabla-clientes">
              <thead>
                <tr>
                  ${modoSeleccion ? `<th></th>` : ``}
                  <th>Código</th>
                  <th>Razón Social</th>
                  <th>Teléfono</th>
                  <th>Dirección</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

      </div>
    </div>
  `;

  clienteSeleccionadoIndex = null;

  document.getElementById("btn-cli-nuevo").onclick     = cli_prepararNuevo;
  document.getElementById("btn-cli-modificar").onclick = cli_prepararModificar;
  document.getElementById("btn-cli-guardar").onclick   = cli_guardarDesdeFormulario;
  document.getElementById("btn-cli-eliminar").onclick  = cli_eliminarSeleccionado;
  document.getElementById("btn-cli-cancelar").onclick  = cli_cancelar;

  document.getElementById("cli-buscar").addEventListener("input", cli_renderTablaFiltrada);

  document.getElementById("cli-zona").addEventListener("input", cli_zonaAutocompletar);
  document.getElementById("cli-zona").addEventListener("blur",  () => cli_zonaBuscarDesc(document.getElementById("cli-zona").value.trim()));
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#cli-zona") && !e.target.closest("#cli-cp-dropdown")) {
      const dd = document.getElementById("cli-cp-dropdown");
      if (dd) dd.style.display = "none";
    }
  });

  cli_cargarCondicionesIva();
  cli_cargarSelect("cli-vendedor",  "api_tablas.php?tipo=vendedores",    "Codigo",      "Nombre");
  cli_cargarSelect("cli-lista",     "api_tablas.php?tipo=listas_precios", "Codigo",      "Descripcion");
  cli_cargarSelect("cli-condpago",  "api_tablas.php?tipo=formas_pago",  "Codigo",      "Descripcion");
  cli_cargarDesdeServidor();
}

// =============================
// Mostrar / ocultar formulario
// =============================
function cli_mostrarFormulario() {
  document.getElementById("cli-form-panel").style.display = "";
  document.getElementById("btn-cli-guardar").style.display = "";
  document.getElementById("btn-cli-modificar").style.display = "none";
  cli_cargarCondicionesIva();
  cli_cargarSelect("cli-vendedor",  "api_tablas.php?tipo=vendedores",    "Nombre",      "Nombre");
  cli_cargarSelect("cli-lista",     "api_tablas.php?tipo=listas_precios", "Descripcion", "Descripcion");
  cli_cargarSelect("cli-condpago",  "api_tablas.php?tipo=formas_pago",   "Codigo",      "Descripcion");
}

function cli_ocultarFormulario() {
  document.getElementById("cli-form-panel").style.display = "none";
  document.getElementById("btn-cli-guardar").style.display = "none";
  const btnMod = document.getElementById("btn-cli-modificar");
  if (btnMod) btnMod.style.display = "";
}

function cli_actualizarBotones() {
  const haySeleccion = clienteSeleccionadoIndex !== null;
  const btnMod = document.getElementById("btn-cli-modificar");
  const btnEli = document.getElementById("btn-cli-eliminar");
  if (btnMod) btnMod.disabled = !haySeleccion;
  if (btnEli) btnEli.disabled = !haySeleccion;
}

// =============================
// API llamadas Clientes
// =============================
async function cli_cargarDesdeServidor() {
  try {
    const res = await fetch("api_clientes.php?action=listar");
    if (!res.ok) throw new Error("HTTP " + res.status);
    clientes = await res.json();
    clienteSeleccionadoIndex = null;
    cli_renderTablaFiltrada();
    cli_actualizarBotones();
  } catch (err) {
    alert("Error al listar clientes: " + err.message);
  }
}

// =============================
// Helpers de formulario / tabla
// =============================
function cli_renderTablaFiltrada() {
  const tbody = document.querySelector("#tabla-clientes tbody");
  if (!tbody) return;

  const termino = document.getElementById("cli-buscar").value.toLowerCase().trim();
  const modoSeleccion = !!window.modoSeleccionCliente;

  tbody.innerHTML = "";
  clientes.forEach((cli, index) => {
    const cod = String(cli.Codigo || "").toLowerCase();
    const raz = String(cli.Razon_Social || "").toLowerCase();

    if (!termino || cod.includes(termino) || raz.includes(termino)) {
      const tr = document.createElement("tr");
      tr.dataset.codigo = cli.Codigo;
      tr.dataset.index = index;

      const btnHtml = modoSeleccion
        ? `<button class="btn-mini" title="Seleccionar cliente" data-cod="${cli.Codigo}">
             <i class="fa-solid fa-arrow-right"></i>
           </button>`
        : "";

      tr.innerHTML = `
        ${modoSeleccion ? `<td class="btn-seleccionar">${btnHtml}</td>` : ""}
        <td>${cli.Codigo || ""}</td>
        <td>${cli.Razon_Social || ""}</td>
        <td>${cli.Telefono || ""}</td>
        <td>${cli.Direccion || ""}</td>
      `;
      tbody.appendChild(tr);

      tr.addEventListener("click", () => {
        const idx = parseInt(tr.dataset.index, 10);
        clienteSeleccionadoIndex = idx;
        cli_marcarFilaSeleccionada(idx);
        cli_actualizarBotones();
        // Si el formulario ya está abierto, cargamos los datos
        const panel = document.getElementById("cli-form-panel");
        if (panel && panel.style.display !== "none") {
          cli_cargarEnFormulario(idx);
        }
      });

      if (modoSeleccion && btnHtml) {
        const btn = tr.querySelector(".btn-mini");
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          cli_seleccionarYRetornar(btn.dataset.cod);
        });
      }
    }
  });

  cli_marcarFilaSeleccionada(clienteSeleccionadoIndex);
}

function cli_seleccionarYRetornar(codigo) {
  const cli = clientes.find((c) => String(c.Codigo) === String(codigo));
  if (!cli) return;
  window.ingresoClienteSeleccionado = cli;
  window.modoSeleccionCliente = false;
  const retorno = window.modoSeleccionClienteRetorno || "taller_ingreso";
  window.modoSeleccionClienteRetorno = null;
  if (typeof window.cargarSeccion === "function") {
    window.cargarSeccion(retorno);
  }
}

function cli_prepararNuevo() {
  const f = document.getElementById("form-cliente");
  if (f) f.reset();
  const desc = document.getElementById("cli-zona-desc");
  if (desc) desc.value = "";
  clienteSeleccionadoIndex = null;
  cli_marcarFilaSeleccionada(null);
  cli_actualizarBotones();
  cli_mostrarFormulario();
  const inpCodigo = document.getElementById("cli-codigo");
  if (inpCodigo) inpCodigo.focus();
}

function cli_prepararModificar() {
  if (clienteSeleccionadoIndex === null) return;
  cli_mostrarFormulario();
  cli_cargarEnFormulario(clienteSeleccionadoIndex);
}

function cli_cancelar() {
  cli_ocultarFormulario();
  clienteSeleccionadoIndex = null;
  cli_marcarFilaSeleccionada(null);
  cli_actualizarBotones();
}

function cli_leerFormulario() {
  const codigo = document.getElementById("cli-codigo").value.trim();
  const razon  = document.getElementById("cli-razon").value.trim();
  if (!codigo || !razon) {
    alert("Código y Razón Social son obligatorios.");
    return null;
  }
  return {
    Codigo:                 codigo,
    Razon_Social:           razon,
    Contacto:               document.getElementById("cli-contacto").value.trim(),
    Telefono:               document.getElementById("cli-telefono").value.trim(),
    Mail:                   document.getElementById("cli-mail").value.trim(),
    Direccion:              document.getElementById("cli-direccion").value.trim(),
    Zona:                   document.getElementById("cli-zona").value.trim(),
    Condicion_de_Iva:       document.getElementById("cli-iva").value.trim(),
    Numero_de_Cuit:         document.getElementById("cli-cuit").value.trim(),
    Credito:                document.getElementById("cli-credito").value.trim(),
    Vendedor:               document.getElementById("cli-vendedor").value.trim(),
    Lista_de_Precios:       document.getElementById("cli-lista").value.trim(),
    Condicion_de_Pago:      document.getElementById("cli-condpago").value.trim(),
    Observaciones:          document.getElementById("cli-observaciones").value.trim(),
    Sertificacion_de_Firma: document.getElementById("cli-certif")?.value.trim() ?? "",
    Debe:                   document.getElementById("cli-debe")?.value.trim() ?? "",
    Haber:                  document.getElementById("cli-haber")?.value.trim() ?? "",
    Saldo:                  document.getElementById("cli-saldo")?.value.trim() ?? "",
    Ctrl_A:                 document.getElementById("cli-ctrl-a")?.value.trim() ?? "",
    Ctrl_B:                 document.getElementById("cli-ctrl-b")?.value.trim() ?? "",
  };
}

async function cli_guardarDesdeFormulario() {
  const datos = cli_leerFormulario();
  if (!datos) return;

  try {
    const res = await fetch("api_clientes.php?action=guardar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || "Error al guardar");

    await cli_cargarDesdeServidor();

    // Ocultar formulario y dejar la fila seleccionada en la tabla
    cli_ocultarFormulario();
    const idx = clientes.findIndex((c) => String(c.Codigo) === String(datos.Codigo));
    clienteSeleccionadoIndex = idx !== -1 ? idx : null;
    cli_marcarFilaSeleccionada(clienteSeleccionadoIndex);
    cli_actualizarBotones();
  } catch (err) {
    alert("Error al guardar cliente: " + err.message);
  }
}

async function cli_eliminarSeleccionado() {
  if (clienteSeleccionadoIndex === null) {
    alert("Seleccioná un cliente de la lista primero.");
    return;
  }
  const cli = clientes[clienteSeleccionadoIndex];
  if (!confirm(`¿Eliminar el cliente ${cli.Codigo} - ${cli.Razon_Social}?`)) return;

  try {
    const res = await fetch("api_clientes.php?action=eliminar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ Codigo: cli.Codigo }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || "Error al eliminar");

    await cli_cargarDesdeServidor();
    cli_ocultarFormulario();
    clienteSeleccionadoIndex = null;
    cli_actualizarBotones();
  } catch (err) {
    alert("Error al eliminar cliente: " + err.message);
  }
}

function cli_cargarEnFormulario(index) {
  const cli = clientes[index];
  if (!cli) return;
  clienteSeleccionadoIndex = index;
  document.getElementById("cli-codigo").value    = cli.Codigo             || "";
  document.getElementById("cli-razon").value     = cli.Razon_Social       || "";
  document.getElementById("cli-contacto").value  = cli.Contacto           || "";
  document.getElementById("cli-telefono").value  = cli.Telefono           || "";
  document.getElementById("cli-mail").value      = cli.Mail               || "";
  document.getElementById("cli-direccion").value = cli.Direccion          || "";
  document.getElementById("cli-zona").value      = cli.Zona               || "";
  cli_zonaBuscarDesc(cli.Zona || "");
  document.getElementById("cli-iva").value       = cli.Condicion_de_Iva   || "";
  document.getElementById("cli-cuit").value      = cli.Numero_de_Cuit     || "";
  document.getElementById("cli-credito").value   = cli.Credito            ?? "";
  document.getElementById("cli-vendedor").value  = cli.Vendedor           || "";
  document.getElementById("cli-lista").value     = cli.Lista_de_Precios   || "";
  document.getElementById("cli-condpago").value  = cli.Condicion_de_Pago  || "";
  document.getElementById("cli-observaciones").value = cli.Observaciones  || "";
  const fCertif = document.getElementById("cli-certif"); if (fCertif) fCertif.value = cli.Sertificacion_de_Firma || "";
  const fDebe   = document.getElementById("cli-debe");   if (fDebe)   fDebe.value   = cli.Debe  ?? "";
  const fHaber  = document.getElementById("cli-haber");  if (fHaber)  fHaber.value  = cli.Haber ?? "";
  const fSaldo  = document.getElementById("cli-saldo");  if (fSaldo)  fSaldo.value  = cli.Saldo ?? "";
  const fCtrlA  = document.getElementById("cli-ctrl-a"); if (fCtrlA)  fCtrlA.value  = cli.Ctrl_A || "";
  const fCtrlB  = document.getElementById("cli-ctrl-b"); if (fCtrlB)  fCtrlB.value  = cli.Ctrl_B || "";
  cli_marcarFilaSeleccionada(index);
}

function cli_marcarFilaSeleccionada(index) {
  document.querySelectorAll("#tabla-clientes tbody tr").forEach((tr) => tr.classList.remove("fila-seleccionada"));
  if (index === null || index === undefined || index < 0) return;
  const cli = clientes[index];
  if (!cli) return;
  const fila = document.querySelector(`#tabla-clientes tbody tr[data-codigo="${cli.Codigo}"]`);
  if (fila) fila.classList.add("fila-seleccionada");
}

// =============================
// Carga genérica de selects
// =============================
async function cli_cargarSelect(idSel, url, campoValor, campoTexto) {
  try {
    const r = await fetch(url);
    if (!r.ok) return;
    const lista = await r.json();
    const sel = document.getElementById(idSel);
    if (!sel) return;
    const valorActual = sel.value;
    sel.innerHTML = '<option value="">-- Seleccionar --</option>';
    lista.forEach(item => {
      const opt = document.createElement("option");
      opt.value       = item[campoValor]  || "";
      opt.textContent = item[campoTexto]  || "";
      sel.appendChild(opt);
    });
    if (valorActual) sel.value = valorActual;
  } catch(_) {}
}

// =============================
// Condición IVA
// =============================
async function cli_cargarCondicionesIva() {
  try {
    const r = await fetch("api_condiciones.php");
    if (!r.ok) return;
    const lista = await r.json();
    const sel = document.getElementById("cli-iva");
    if (!sel) return;
    const valorActual = sel.value;
    sel.innerHTML = '<option value="">-- Seleccionar --</option>';
    lista.forEach(c => {
      const opt = document.createElement("option");
      opt.value       = c.Codigo;
      opt.textContent = c.Descripcion;
      sel.appendChild(opt);
    });
    if (valorActual) sel.value = valorActual;
  } catch(_) {}
}

// =============================
// Zona (búsqueda en cod_postales)
// =============================
let _zonaTimer = null;
function cli_zonaAutocompletar() {
  clearTimeout(_zonaTimer);
  const inp  = document.getElementById("cli-zona");
  const desc = document.getElementById("cli-zona-desc");
  const dd   = document.getElementById("cli-cp-dropdown");
  if (!inp || !dd) return;
  const q = inp.value.trim();
  if (q.length < 2) { dd.style.display = "none"; return; }
  _zonaTimer = setTimeout(async () => {
    try {
      const r = await fetch(`api_codpostales.php?action=buscar&q=${encodeURIComponent(q)}`);
      const lista = await r.json();
      if (!Array.isArray(lista) || lista.length === 0) { dd.style.display = "none"; return; }
      dd.innerHTML = lista.map(cp =>
        `<div class="cli-cp-item" style="padding:7px 12px;cursor:pointer;border-bottom:1px solid #f1f5f9;"
              data-cod="${cp.Cod}" data-desc="${cp.Localidad} - ${cp.Provincia}">
          <strong>${cp.Cod}</strong> — ${cp.Localidad} <span style="color:#64748b;">(${cp.Provincia})</span>
        </div>`
      ).join("");
      dd.querySelectorAll(".cli-cp-item").forEach(item => {
        item.addEventListener("mouseenter", () => item.style.background = "#f0f9ff");
        item.addEventListener("mouseleave", () => item.style.background = "");
        item.addEventListener("mousedown", (e) => {
          e.preventDefault();
          inp.value  = item.dataset.cod;
          if (desc) desc.value = item.dataset.desc;
          dd.style.display = "none";
        });
      });
      dd.style.display = "block";
    } catch(_) { dd.style.display = "none"; }
  }, 300);
}

async function cli_zonaBuscarDesc(cod) {
  const desc = document.getElementById("cli-zona-desc");
  if (!desc || !cod) { if (desc) desc.value = ""; return; }
  try {
    const r = await fetch(`api_codpostales.php?action=buscar&cod=${encodeURIComponent(cod)}`);
    const d = await r.json();
    desc.value = d ? `${d.Localidad} - ${d.Provincia}` : "";
  } catch(_) { desc.value = ""; }
}
