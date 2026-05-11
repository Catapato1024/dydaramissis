// taller_ingreso.js
let ingresos = [];
let ingresoSeleccionadoIndex = null;

// para recordar sucursal del registro actual (en edición)
let ingresoSucursalActual = null;

// para recordar el estado del formulario cuando vamos a Clientes / Tipos / Marcas
let ingresoFormEstadoTemp = null;

// =============================
// Helpers de presentación (pantalla)
// =============================
function ing_mostrarTexto(v) {
  if (v === null || v === undefined) return "";
  const s = String(v).trim();
  if (!s || s === "0") return ""; // 0 como "sin dato" para textos de relleno
  return s;
}

function ing_mostrarFecha(v) {
  if (!v) return "";
  // Si es la fecha ficticia 1900-01-01, no mostrar nada
  if (v.startsWith("1900-01-01")) return "";
  // Si viene con hora incluida, cortamos a 10
  return v.substring(0, 10);
}

function ing_mostrarHora(v) {
  if (!v) return "";
  return v.substring(0, 5);
}

function ing_mostrarNumero(v) {
  if (v === null || v === undefined) return "";
  const n = Number(v);
  if (!isFinite(n) || n === 0) return "";
  return String(n);
}

// =============================
// RENDER PRINCIPAL (solo formulario)
// =============================
function renderTallerIngreso(contenedor) {
  contenedor.innerHTML = `
    <div class="card" style="padding:16px 20px; max-width:900px;">

      <!-- Encabezado -->
      <div class="abm-header">
        <div style="display:flex; gap:6px;">
          <button type="button" id="btn-ing-nuevo"    class="btn secundario btn-sm">Nuevo</button>
          <button type="button" id="btn-ing-guardar"  class="btn primario btn-sm"><i class="fa-solid fa-floppy-disk"></i> Guardar</button>
          <button type="button" id="btn-ing-eliminar" class="btn peligro btn-sm"><i class="fa-solid fa-trash"></i></button>
          <button type="button" id="btn-ing-cancelar" class="btn btn-sm">Cancelar</button>
          <button type="button" id="btn-ing-remito"   class="btn btn-sm" style="margin-left:4px;" disabled><i class="fa-solid fa-print"></i> Remito</button>
        </div>
      </div>

      <input type="hidden" id="ing-contador">

      <form id="form-ingreso">

        <!-- Sección: Datos del ingreso -->
        <div class="ing-seccion-titulo">Datos del Ingreso</div>
        <div class="ing-grid ing-grid-4" style="margin-bottom:12px;">
          <div class="ing-field">
            <label>N° Ingreso</label>
            <input type="text" id="ing-aciento" readonly class="ing-readonly ing-numero" tabindex="-1">
          </div>
          <div class="ing-field">
            <label>Fecha</label>
            <input type="date" id="ing-fecha" required>
          </div>
          <div class="ing-field">
            <label>Hora</label>
            <input type="time" id="ing-hora" required>
          </div>
          <div class="ing-field">
            <label>Vendedor</label>
            <input type="text" id="ing-vendedor" maxlength="25" class="ing-readonly">
          </div>
        </div>

        <!-- Sección: Cliente -->
        <div class="ing-seccion-titulo">Cliente</div>
        <div class="ing-grid ing-grid-4" style="margin-bottom:12px;">
          <div class="ing-field">
            <label>Código</label>
            <div class="ing-con-btn">
              <input type="text" id="ing-cliente" maxlength="25">
              <button type="button" id="btn-ing-buscar-cli" class="ing-btn-buscar" title="Buscar cliente (Shift+F5)">
                <i class="fa-solid fa-magnifying-glass"></i>
              </button>
            </div>
          </div>
          <div class="ing-field ing-span2">
            <label>Razón Social</label>
            <input type="text" id="ing-cli-razon" readonly class="ing-readonly">
          </div>
          <div class="ing-field">
            <label>Teléfono</label>
            <input type="text" id="ing-cli-telefono" readonly class="ing-readonly">
          </div>
          <div class="ing-field ing-span4">
            <label>Dirección</label>
            <input type="text" id="ing-cli-direccion" readonly class="ing-readonly">
          </div>
        </div>

        <!-- Sección: Equipo -->
        <div class="ing-seccion-titulo">Equipo</div>
        <div class="ing-grid ing-grid-4" style="margin-bottom:12px;">
          <div class="ing-field">
            <label>Tipo de Equipo</label>
            <div class="ing-con-btn">
              <input type="text" id="ing-tipo-equipo" maxlength="30">
              <button type="button" id="btn-ing-buscar-tipo" class="ing-btn-buscar" title="Buscar tipo (Shift+F5)">
                <i class="fa-solid fa-magnifying-glass"></i>
              </button>
            </div>
          </div>
          <div class="ing-field">
            <label>Descripción Tipo</label>
            <input type="text" id="ing-tipo-descripcion" readonly class="ing-readonly">
          </div>
          <div class="ing-field">
            <label>Marca</label>
            <div class="ing-con-btn">
              <input type="text" id="ing-marca" maxlength="2">
              <button type="button" id="btn-ing-buscar-marca" class="ing-btn-buscar" title="Buscar marca (Shift+F5)">
                <i class="fa-solid fa-magnifying-glass"></i>
              </button>
            </div>
          </div>
          <div class="ing-field">
            <label>Descripción Marca</label>
            <input type="text" id="ing-marca-descripcion" readonly class="ing-readonly">
          </div>
          <div class="ing-field">
            <label>Modelo</label>
            <input type="text" id="ing-modelo" maxlength="70" required>
          </div>
          <div class="ing-field">
            <label>N° Serie</label>
            <input type="text" id="ing-serie" maxlength="70">
          </div>
          <div class="ing-field ing-span2">
            <label>Accesorios</label>
            <input type="text" id="ing-accesorios" maxlength="70">
          </div>
        </div>

        <!-- Sección: Descripción del problema -->
        <div class="ing-seccion-titulo">Descripción</div>
        <div class="ing-field">
          <label>Falla Reportada</label>
          <textarea id="ing-falla-reportada" rows="3" maxlength="200" style="resize:vertical;width:100%;"></textarea>
        </div>
        <input type="hidden" id="ing-observaciones" value=" ">

      </form>
    </div>
  `;

  ingresoSeleccionadoIndex = null;

  // Fecha / hora por defecto
  ing_setFechaHoraPorDefecto();

  // Número de ingreso siguiente
  ing_cargarSiguienteNumero();

  // Usuario actual -> vendedor
  ing_cargarUsuarioVendedor();

  // Restaurar estado si venimos de Clientes / Tipos / Marcas
  ing_restaurarEstadoTemporal();

  // Si volvimos desde abm_clientes con un cliente elegido:
  if (window.ingresoClienteSeleccionado) {
    ing_aplicarClienteSeleccionado(window.ingresoClienteSeleccionado);
    window.ingresoClienteSeleccionado = null;
  }

  // Si volvimos desde abm_equipos (tipos_de_equipos)
  if (window.ingresoTipoEquipoSeleccionado) {
    ing_aplicarTipoEquipoSeleccionado(window.ingresoTipoEquipoSeleccionado);
    window.ingresoTipoEquipoSeleccionado = null;
  }

  // Si volvimos desde abm_marcas
  if (window.ingresoMarcaSeleccionada) {
    ing_aplicarMarcaSeleccionada(window.ingresoMarcaSeleccionada);
    window.ingresoMarcaSeleccionada = null;
  }

  // Eventos botones
  document.getElementById("btn-ing-nuevo").onclick = () => {
    ing_limpiarFormulario(true);
    ingresoSeleccionadoIndex = null;
    ing_marcarFilaSeleccionada(null);
    ing_setFechaHoraPorDefecto();
    ing_cargarSiguienteNumero();
    ing_cargarUsuarioVendedor();
    const inpCliente = document.getElementById("ing-cliente");
    if (inpCliente) inpCliente.focus();
  };

  document.getElementById("btn-ing-guardar").onclick  = ing_guardarDesdeFormulario;
  document.getElementById("btn-ing-eliminar").onclick = ing_eliminarSeleccionado;
  document.getElementById("btn-ing-remito").onclick = () => {
    const cont = document.getElementById("ing-contador")?.value;
    ing_imprimirRemito(cont);
  };
  document.getElementById("btn-ing-cancelar").onclick = () => {
    ing_limpiarFormulario(false);
    ingresoSeleccionadoIndex = null;
    ing_marcarFilaSeleccionada(null);
    ing_setFechaHoraPorDefecto();
    ing_cargarUsuarioVendedor();
    const inpCliente = document.getElementById("ing-cliente");
    if (inpCliente) inpCliente.focus();
  };

  // Buscar cliente por código (cuando pierde foco)
  const inpCliente = document.getElementById("ing-cliente");
  inpCliente.addEventListener("blur", () => {
    const cod = inpCliente.value.trim();
    if (cod) {
      ing_buscarClientePorCodigo(cod);
    } else {
      ing_limpiarDatosClienteVisual();
    }
  });

  // Buscar tipo de equipo por código
  const inpTipo = document.getElementById("ing-tipo-equipo");
  inpTipo.addEventListener("blur", () => {
    const cod = inpTipo.value.trim();
    if (cod) {
      ing_buscarTipoEquipoPorCodigo(cod);
    } else {
      ing_limpiarDatosTipoEquipoVisual();
    }
  });

  // Buscar marca por código
  const inpMarca = document.getElementById("ing-marca");
  inpMarca.addEventListener("blur", () => {
    const cod = inpMarca.value.trim();
    if (cod) {
      ing_buscarMarcaPorCodigo(cod);
    } else {
      ing_limpiarDatosMarcaVisual();
    }
  });

  // Botones "Buscar"
  document.getElementById("btn-ing-buscar-cli").onclick   = ing_irABuscarCliente;
  document.getElementById("btn-ing-buscar-tipo").onclick  = ing_irABuscarTipoEquipo;
  document.getElementById("btn-ing-buscar-marca").onclick = ing_irABuscarMarca;

  // Shift+F5 en campos de búsqueda → abre el buscador correspondiente
  const buscadores = [
    { id: "ing-cliente",     fn: ing_irABuscarCliente },
    { id: "ing-tipo-equipo", fn: ing_irABuscarTipoEquipo },
    { id: "ing-marca",       fn: ing_irABuscarMarca },
  ];
  buscadores.forEach(({ id, fn }) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("keydown", (e) => {
      if (e.key === "F5" && e.shiftKey) {
        e.preventDefault();
        fn();
      }
    });
  });

  // Cursor inicial en cliente
  inpCliente.focus();
}

// =============================
// Número de ingreso formateado por sucursal
// =============================
async function ing_cargarSiguienteNumero() {
  const sucursal = ing_getSucursalId();
  try {
    const res = await fetch(`api_ingreso.php?action=siguiente_numero&sucursal=${sucursal}`);
    const data = await res.json();
    const el = document.getElementById('ing-aciento');
    if (el && data.ok) {
      const suc = String(data.sucursal).padStart(2, '0');
      const num = String(data.aciento).padStart(5, '0');
      el.value = `S${suc}-${num}`;
      el.dataset.sucursal = data.sucursal;
      el.dataset.aciento  = data.aciento;
    }
  } catch (e) {
    console.warn('No se pudo obtener siguiente número:', e);
  }
}

// -----------------------------
// Helpers de tiempo
// -----------------------------
function ing_setFechaHoraPorDefecto() {
  const hoy = new Date();
  const yyyy = hoy.getFullYear();
  const mm = String(hoy.getMonth() + 1).padStart(2, "0");
  const dd = String(hoy.getDate()).padStart(2, "0");
  const hh = String(hoy.getHours()).padStart(2, "0");
  const mi = String(hoy.getMinutes()).padStart(2, "0");

  const fecha = `${yyyy}-${mm}-${dd}`;
  const hora = `${hh}:${mi}`;

  const inpFecha = document.getElementById("ing-fecha");
  const inpHora = document.getElementById("ing-hora");
  if (inpFecha && !inpFecha.value) inpFecha.value = fecha;
  if (inpHora && !inpHora.value) inpHora.value = hora;
}

// =============================
// Usuario actual -> VENDEDOR
// =============================
async function ing_cargarUsuarioVendedor() {
  try {
    const res = await fetch('api_auth.php?action=me', {
      credentials: 'include'
    });
    const data = await res.json();

    const inpVend = document.getElementById('ing-vendedor');
    if (!inpVend) return;

    if (!data.logged) {
      inpVend.value = '';
      inpVend.readOnly = true;
      return;
    }

    inpVend.value = data.usuario || data.Nombre_Usuario || '';
    inpVend.readOnly = true;
    inpVend.classList.add('solo-lectura');
    inpVend.style.backgroundColor = '#e0f0ff';
    inpVend.style.cursor = 'not-allowed';

  } catch (err) {
    console.error('No se pudo obtener el usuario actual:', err);
  }
}

// =============================
// Manejo de sucursal = número de terminal
// =============================
function ing_getSucursalId() {
  // Usamos el número que resolvió menu.js
  if (ingresoSucursalActual != null) return ingresoSucursalActual;
  if (window.sucursalActual) return window.sucursalActual;

  const tId = localStorage.getItem("masterdd_terminal_id");
  if (tId) return parseInt(tId, 10) || 1;

  return 1;
}

// =============================
// API llamadas Ingreso
// =============================
async function ing_cargarDesdeServidor() {
  try {
    const res = await fetch("api_ingreso.php?action=listar");
    if (!res.ok) throw new Error("HTTP " + res.status);
    ingresos = await res.json();
    ingresoSeleccionadoIndex = null;
    ing_renderTabla(); // ahora no hay tabla en pantalla, pero no pasa nada
  } catch (err) {
    console.warn("Error al listar ingresos (no crítico para la carga): " + err.message);
  }
}

async function ing_guardarDesdeFormulario() {
  const datos = ing_leerFormulario();
  if (!datos) return;

  // Armamos datos del remito ANTES de limpiar
  let remitoDatos = null;

  try {
    const res = await fetch("api_ingreso.php?action=guardar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || "Error al guardar");

    // Cargar lista en memoria (por si se usa en otra pantalla)
    await ing_cargarDesdeServidor();

    // Imprimir el remito con el Contador devuelto por el server
    ing_imprimirRemito(data.Contador);

    // 🔹 PREPARAR NUEVO INGRESO 🔹
    ing_limpiarFormulario(true);
    ingresoSeleccionadoIndex = null;
    ing_marcarFilaSeleccionada(null); // no hace nada visible
    ing_setFechaHoraPorDefecto();
    ing_cargarUsuarioVendedor();
    const inpCliente = document.getElementById("ing-cliente");
    if (inpCliente) inpCliente.focus();

  } catch (err) {
    alert("Error al guardar ingreso: " + err.message);
  }
}

async function ing_eliminarSeleccionado() {
  if (ingresoSeleccionadoIndex === null) {
    alert("No hay ningún ingreso seleccionado.");
    return;
  }

  const ing = ingresos[ingresoSeleccionadoIndex];
  if (!confirm(`¿Eliminar el ingreso N° ${ing.Contador} del cliente ${ing.Cliente}?`)) return;

  try {
    const res = await fetch("api_ingreso.php?action=eliminar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ Contador: ing.Contador }),
    });
    const data = await res.json();
    if (!res.ok || data.error) throw new Error(data.message || data.error || "Error al eliminar");

    await ing_cargarDesdeServidor();
    ing_limpiarFormulario(false);
    ingresoSeleccionadoIndex = null;
    ing_marcarFilaSeleccionada(null);
    ing_setFechaHoraPorDefecto();
    ing_cargarUsuarioVendedor();
    const inpCliente = document.getElementById("ing-cliente");
    if (inpCliente) inpCliente.focus();
  } catch (err) {
    alert("Error al eliminar ingreso: " + err.message);
  }
}

// =============================
// Helpers de formulario
// =============================

// Esta función queda "muerta" visualmente, porque no hay tabla en el HTML,
// pero la dejamos por si después volvemos a mostrar un listado.
function ing_renderTabla() {
  const tbody = document.querySelector("#tabla-ingresos tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  ingresos.forEach((ing, index) => {
    const tr = document.createElement("tr");
    tr.dataset.index = index;
    tr.innerHTML = `
      <td>${ing_mostrarNumero(ing.Contador)}</td>
      <td>${ing_mostrarFecha(ing.Fecha)}</td>
      <td>${ing_mostrarHora(ing.Hora)}</td>
      <td>${ing_mostrarTexto(ing.Cliente)}</td>
      <td>${ing_mostrarTexto(ing.Tipo_de_Equipo)}</td>
      <td>${ing_mostrarTexto(ing.Marca)}</td>
      <td>${ing_mostrarTexto(ing.Modelo)}</td>
      <td>${ing_mostrarTexto(ing.Tecnico)}</td>
    `;
    tbody.appendChild(tr);
  });

  ing_marcarFilaSeleccionada(ingresoSeleccionadoIndex);
}

function ing_limpiarFormulario(esNuevo) {
  const f = document.getElementById("form-ingreso");
  if (!f) return;
  f.reset();

  const elCont = document.getElementById("ing-contador");
  const elAci  = document.getElementById("ing-aciento");
  if (elCont) elCont.value = "";
  if (elAci)  elAci.value  = "";

  ing_limpiarDatosClienteVisual();
  ing_limpiarDatosTipoEquipoVisual();
  ing_limpiarDatosMarcaVisual();

  if (esNuevo) {
    ingresoSucursalActual = ing_getSucursalId();
  }

  ing_actualizarBotonRemito();
}

function ing_leerFormulario() {
  const contador = document.getElementById("ing-contador").value.trim();
  const aciento  = document.getElementById("ing-aciento").value.trim();
  const fecha    = document.getElementById("ing-fecha").value;
  const hora     = document.getElementById("ing-hora").value;
  const cliente  = document.getElementById("ing-cliente").value.trim();
  const tipoEq   = document.getElementById("ing-tipo-equipo").value.trim();
  const marca    = document.getElementById("ing-marca").value.trim();
  const modelo   = document.getElementById("ing-modelo").value.trim();

  if (!fecha || !hora || !cliente || !tipoEq || !marca || !modelo) {
    alert("Fecha, Hora, Cliente, Tipo de Equipo, Marca y Modelo son obligatorios.");
    return null;
  }

  // técnico puede no existir en el formulario (lo ocultamos)
  const elTec = document.getElementById("ing-tecnico");
  let tecnico = elTec ? elTec.value.trim() : "";
  if (!tecnico) tecnico = " "; // espacio para evitar NULL

  const sucursal = ing_getSucursalId();
  ingresoSucursalActual = sucursal;

  // Fechas internas que no se muestran, pero se mandan con 1900-01-01
  const fechaDefecto1900 = "1900-01-01";

  // Campos ocultos que no aceptan NULL → les ponemos espacio o 0
  const fallaDet    = " ";
  const presupuesto = 0;
  const importe     = 0;
  const ctrlCobro   = " ";
  const cobrado     = 0;
  const ctrlA       = " ";
  const ctrlB       = " ";

  const obs = document.getElementById("ing-observaciones").value.trim() || " ";

  return {
    Contador: contador || null,
    Sucursal: sucursal,
    Aciento:  aciento || null,
    Fecha: fecha,
    Hora: hora,
    Cliente: cliente,
    Tipo_de_Equipo: tipoEq,
    Marca: marca,
    Modelo: modelo,
    Serie: document.getElementById("ing-serie").value.trim(),
    Accesorios: document.getElementById("ing-accesorios").value.trim() || " ",
    Falla_Reportada: document.getElementById("ing-falla-reportada").value.trim() || " ",
    Vendedor: document.getElementById("ing-vendedor").value.trim() || " ",
    Tecnico: tecnico,
    // fechas ocultas cargadas con 1900-01-01 para que no den error en la BD
    FechaP: fechaDefecto1900,
    Falla_detectada: fallaDet,
    Presupuesto: presupuesto,
    Importe: importe,
    FechaC: fechaDefecto1900,
    Ctrl_Cobro: ctrlCobro,
    Cobrado: cobrado,
    Obsebaciones: obs,
    Ctrl_A: ctrlA,
    Ctrl_B: ctrlB,
  };
}

function ing_seleccionarEnFormulario(index) {
  const ing = ingresos[index];
  if (!ing) return;

  ingresoSeleccionadoIndex = index;
  ingresoSucursalActual = ing.Sucursal != null ? ing.Sucursal : ing_getSucursalId();

  const elCont = document.getElementById("ing-contador");
  const elAci  = document.getElementById("ing-aciento");
  if (elCont) elCont.value = ing.Contador != null ? String(ing.Contador) : "";
  if (elAci && ing.Aciento != null) {
    const suc = String(ing.Sucursal || 1).padStart(2, '0');
    const num = String(ing.Aciento).padStart(5, '0');
    elAci.value = `S${suc}-${num}`;
    elAci.dataset.sucursal = ing.Sucursal || 1;
    elAci.dataset.aciento  = ing.Aciento;
  }

  document.getElementById("ing-fecha").value = ing_mostrarFecha(ing.Fecha);
  document.getElementById("ing-hora").value  = ing_mostrarHora(ing.Hora);

  document.getElementById("ing-cliente").value = ing_mostrarTexto(ing.Cliente);
  document.getElementById("ing-tipo-equipo").value = ing_mostrarTexto(ing.Tipo_de_Equipo);
  document.getElementById("ing-marca").value    = ing_mostrarTexto(ing.Marca);
  document.getElementById("ing-modelo").value   = ing_mostrarTexto(ing.Modelo);
  document.getElementById("ing-serie").value    = ing_mostrarTexto(ing.Serie);
  document.getElementById("ing-accesorios").value = ing_mostrarTexto(ing.Accesorios);
  document.getElementById("ing-falla-reportada").value = ing_mostrarTexto(ing.Falla_Reportada);
  document.getElementById("ing-vendedor").value = ing_mostrarTexto(ing.Vendedor);

  const elTec = document.getElementById("ing-tecnico");
  if (elTec) elTec.value = ing_mostrarTexto(ing.Tecnico);

  document.getElementById("ing-observaciones").value = ing_mostrarTexto(ing.Obsebaciones);

  ing_marcarFilaSeleccionada(index);

  if (ing.Cliente) ing_buscarClientePorCodigo(ing.Cliente, true);
  if (ing.Tipo_de_Equipo) ing_buscarTipoEquipoPorCodigo(ing.Tipo_de_Equipo, true);
  if (ing.Marca) ing_buscarMarcaPorCodigo(ing.Marca, true);

  ing_actualizarBotonRemito();
}

function ing_marcarFilaSeleccionada(index) {
  const filas = document.querySelectorAll("#tabla-ingresos tbody tr");
  filas.forEach((tr) => tr.classList.remove("fila-seleccionada"));

  if (index === null || index === undefined) return;

  const fila = document.querySelector(
    `#tabla-ingresos tbody tr[data-index="${index}"]`
  );
  if (fila) fila.classList.add("fila-seleccionada");
}

// =============================
// Integración con Clientes
// =============================
function ing_limpiarDatosClienteVisual() {
  ["ing-cli-razon", "ing-cli-contacto", "ing-cli-direccion", "ing-cli-telefono"]
    .forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
}

function ing_aplicarClienteSeleccionado(cli) {
  if (!cli) return;
  document.getElementById("ing-cliente").value = cli.Codigo || "";
  const razon = document.getElementById("ing-cli-razon");
  const cont  = document.getElementById("ing-cli-contacto");
  const dir   = document.getElementById("ing-cli-direccion");
  const tel   = document.getElementById("ing-cli-telefono");

  if (razon) razon.value = cli.Razon_Social || "";
  if (cont)  cont.value  = cli.Contacto     || "";
  if (dir)   dir.value   = cli.Direccion    || "";
  if (tel)   tel.value   = cli.Telefono     || "";
}

async function ing_buscarClientePorCodigo(codigo, silencioso) {
  try {
    const res = await fetch(
      "api_clientes.php?action=obtener&codigo=" + encodeURIComponent(codigo)
    );
    if (!res.ok) throw new Error("HTTP " + res.status);
    const cli = await res.json();
    if (!cli || !cli.Codigo) {
      ing_limpiarDatosClienteVisual();
      if (!silencioso) {
        alert("Cliente no encontrado.");
      }
      return;
    }
    ing_aplicarClienteSeleccionado(cli);
  } catch (err) {
    ing_limpiarDatosClienteVisual();
    if (!silencioso) {
      alert("Error al buscar cliente: " + err.message);
    }
  }
}

function ing_irABuscarCliente() {
  ing_guardarEstadoTemporal();
  window.modoSeleccionCliente = true;
  if (typeof window.cargarSeccion === "function") {
    window.cargarSeccion("abm_clientes");
  }
}

// =============================
// Integración con Tipo de Equipo
// =============================
function ing_limpiarDatosTipoEquipoVisual() {
  const el = document.getElementById("ing-tipo-descripcion");
  if (el) el.value = "";
}

function ing_aplicarTipoEquipoSeleccionado(t) {
  if (!t) return;
  document.getElementById("ing-tipo-equipo").value = t.Codigo || "";
  const desc = document.getElementById("ing-tipo-descripcion");
  if (desc) desc.value = t.Descripcion || "";
}

async function ing_buscarTipoEquipoPorCodigo(codigo, silencioso) {
  try {
    const res = await fetch(
      "api_equipos.php?action=obtener&codigo=" + encodeURIComponent(codigo)
    );
    if (!res.ok) throw new Error("HTTP " + res.status);
    const te = await res.json();
    if (!te || !te.Codigo) {
      ing_limpiarDatosTipoEquipoVisual();
      if (!silencioso) {
        alert("Tipo de Equipo no encontrado.");
      }
      return;
    }
    ing_aplicarTipoEquipoSeleccionado(te);
  } catch (err) {
    ing_limpiarDatosTipoEquipoVisual();
    if (!silencioso) {
      alert("Error al buscar Tipo de Equipo: " + err.message);
    }
  }
}

function ing_irABuscarTipoEquipo() {
  ing_guardarEstadoTemporal();
  window.modoSeleccionTipoEquipo = true;
  if (typeof window.cargarSeccion === "function") {
    window.cargarSeccion("abm_equipos");
  }
}

// =============================
// Integración con Marca
// =============================
function ing_limpiarDatosMarcaVisual() {
  const el = document.getElementById("ing-marca-descripcion");
  if (el) el.value = "";
}

function ing_aplicarMarcaSeleccionada(m) {
  if (!m) return;
  document.getElementById("ing-marca").value = m.Codigo || "";
  const desc = document.getElementById("ing-marca-descripcion");
  if (desc) desc.value = m.Marca || "";
}

async function ing_buscarMarcaPorCodigo(codigo, silencioso) {
  try {
    const res = await fetch(
      "api_marcas.php?action=obtener&codigo=" + encodeURIComponent(codigo)
    );
    if (!res.ok) throw new Error("HTTP " + res.status);
    const m = await res.json();
    if (!m || !m.Codigo) {
      ing_limpiarDatosMarcaVisual();
      if (!silencioso) {
        alert("Marca no encontrada.");
      }
      return;
    }
    ing_aplicarMarcaSeleccionada(m);
  } catch (err) {
    ing_limpiarDatosMarcaVisual();
    if (!silencioso) {
      alert("Error al buscar Marca: " + err.message);
    }
  }
}

function ing_irABuscarMarca() {
  ing_guardarEstadoTemporal();
  window.modoSeleccionMarca = true;
  if (typeof window.cargarSeccion === "function") {
    window.cargarSeccion("abm_marcas");
  }
}

// =============================
// Guardar/restaurar estado del formulario
// =============================
function ing_guardarEstadoTemporal() {
  const f = document.getElementById("form-ingreso");
  if (!f) return;

  ingresoFormEstadoTemp = {
    Contador: document.getElementById("ing-contador").value,
    Aciento:  document.getElementById("ing-aciento").value,
    Fecha:    document.getElementById("ing-fecha").value,
    Hora:     document.getElementById("ing-hora").value,
    Cliente:  document.getElementById("ing-cliente").value,
    Tipo_de_Equipo: document.getElementById("ing-tipo-equipo").value,
    TipoDescripcion: document.getElementById("ing-tipo-descripcion").value,
    Marca:    document.getElementById("ing-marca").value,
    MarcaDescripcion: document.getElementById("ing-marca-descripcion").value,
    Modelo:   document.getElementById("ing-modelo").value,
    Serie:    document.getElementById("ing-serie").value,
    Accesorios: document.getElementById("ing-accesorios").value,
    Falla_Reportada: document.getElementById("ing-falla-reportada").value,
    Vendedor: document.getElementById("ing-vendedor").value,
    Tecnico:  "", // ya no se edita acá
    Observaciones: document.getElementById("ing-observaciones").value,
    Cli_Razon:    document.getElementById("ing-cli-razon")?.value     || "",
    Cli_Contacto: document.getElementById("ing-cli-contacto")?.value  || "",
    Cli_Direccion:document.getElementById("ing-cli-direccion")?.value || "",
    Cli_Telefono: document.getElementById("ing-cli-telefono")?.value  || "",
  };
}

function ing_restaurarEstadoTemporal() {
  if (!ingresoFormEstadoTemp) return;

  const st = ingresoFormEstadoTemp;
  const set = (id, key) => {
    const el = document.getElementById(id);
    if (el && st[key] != null) el.value = st[key];
  };

  set("ing-contador", "Contador");
  set("ing-aciento",  "Aciento");
  set("ing-fecha",    "Fecha");
  set("ing-hora",     "Hora");
  set("ing-cliente",  "Cliente");
  set("ing-tipo-equipo", "Tipo_de_Equipo");
  set("ing-tipo-descripcion", "TipoDescripcion");
  set("ing-marca",    "Marca");
  set("ing-marca-descripcion", "MarcaDescripcion");
  set("ing-modelo",   "Modelo");
  set("ing-serie",    "Serie");
  set("ing-accesorios","Accesorios");
  set("ing-falla-reportada","Falla_Reportada");
  set("ing-vendedor", "Vendedor");
  set("ing-observaciones","Observaciones");
  set("ing-cli-razon",    "Cli_Razon");
  set("ing-cli-contacto", "Cli_Contacto");
  set("ing-cli-direccion","Cli_Direccion");
  set("ing-cli-telefono", "Cli_Telefono");
}


// =============================
// Impresión del remito (abre PHP)
// =============================
function ing_imprimirRemito(contador) {
  if (!contador) return;
  window.open("remito_ingreso.php?contador=" + encodeURIComponent(contador), "_blank");
}

function ing_actualizarBotonRemito() {
  const btn = document.getElementById("btn-ing-remito");
  if (!btn) return;
  const cont = document.getElementById("ing-contador")?.value;
  btn.disabled = !cont;
}
