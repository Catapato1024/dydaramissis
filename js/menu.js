// menu.js

// =============================
// Obtener número de terminal desde servidor (global)
// =============================
async function obtenerTerminalId() {
  // ¿Ya hay terminal asignada a esta máquina?
  let id = localStorage.getItem("masterdd_terminal_id");
  if (id) {
    return parseInt(id, 10) || 1;
  }

  // Si no hay ID, generamos un token único para esta máquina
  let token = localStorage.getItem("masterdd_terminal_token");
  if (!token) {
    token = "T-" + Math.random().toString(36).slice(2) + "-" + Date.now();
    localStorage.setItem("masterdd_terminal_token", token);
  }

  // Pedimos al servidor que registre/obtenga la terminal
  const res = await fetch("api_terminal.php?action=registrar", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
    credentials: "include",
  });

  if (!res.ok) {
    console.error("Error HTTP al registrar terminal:", res.status);
    // Fallback: si algo falla, al menos devolvemos 1
    return 1;
  }

  const data = await res.json();
  if (!data.ok || !data.id) {
    console.error("Respuesta inválida al registrar terminal:", data);
    return 1;
  }

  id = parseInt(data.id, 10) || 1;
  localStorage.setItem("masterdd_terminal_id", String(id));
  return id;
}

// =============================
// Logout
// =============================
async function hacerLogout() {
  try {
    await fetch("api_auth.php?action=logout", {
      credentials: "include",
    });
  } catch (err) {
    console.error("Error al cerrar sesión:", err);
  }
  // Limpiamos también el localStorage de usuario
  localStorage.removeItem("masterdd_usuario");
  localStorage.removeItem("masterdd_nombre");
  // Ojo: NO borramos masterdd_terminal_token ni masterdd_terminal_id
  // para que esa máquina conserve su número de terminal.
  window.location.href = "login.html";
}

// =============================
// Verificar sesión y mostrar usuario + terminal
// =============================
async function verificarSesion() {
  try {
    const res = await fetch("api_auth.php?action=me", {
      credentials: "include",
    });
    const data = await res.json();

    if (!data.logged) {
      window.location.href = "login.html";
      return;
    }

    // ========== USUARIO EN LA BARRA ==========
    const lblUser = document.getElementById("user-nombre");

    if (lblUser) {
      const nombreLocal = localStorage.getItem("masterdd_nombre");
      const usuarioLocal = localStorage.getItem("masterdd_usuario");

      const usuarioDesdeAPI =
        data.nombre ||
        data.usuario ||
        data.Nombre_Completo ||
        data.Nombre_Usuario;

      const textoUsuario = usuarioDesdeAPI || nombreLocal || usuarioLocal || "(desconocido)";
      lblUser.textContent = textoUsuario;
    }

    // ========== TERMINAL (GLOBAL) ==========
    const sucId = await obtenerTerminalId();
    const lblSucText = document.getElementById("sucursal-text");

    if (lblSucText) {
      lblSucText.textContent = "Terminal " + sucId;
    }

    // guardamos datos globales
    window.usuarioActual = data;
    window.sucursalActual = sucId;

  } catch (err) {
    console.error("Error al verificar sesión:", err);
    window.location.href = "login.html";
  }
}

// =============================
// Toggle colapsado del sidebar
// =============================
function initSidebarToggle() {
  const sidebar = document.querySelector('.sidebar');
  const btn = document.getElementById('sidebar-toggle');
  if (!sidebar || !btn) return;

  function applyState(collapsed) {
    const icon = btn.querySelector('i');
    if (collapsed) {
      sidebar.classList.add('collapsed');
      if (icon) { icon.className = 'fa-solid fa-chevron-right'; }
      btn.title = 'Expandir menú';
    } else {
      sidebar.classList.remove('collapsed');
      if (icon) { icon.className = 'fa-solid fa-chevron-left'; }
      btn.title = 'Colapsar menú';
    }
  }

  applyState(localStorage.getItem('sidebar_collapsed') === '1');

  btn.addEventListener('click', e => {
    e.stopPropagation();
    const isCollapsed = !sidebar.classList.contains('collapsed');
    localStorage.setItem('sidebar_collapsed', isCollapsed ? '1' : '0');
    applyState(isCollapsed);
  });
}

// =============================
// Inicializar menú lateral
// =============================
function inicializarMenu() {
  const menuHeaders = document.querySelectorAll(".menu-header");
  const submenuItems = document.querySelectorAll(".submenu li[data-section]");

  // Expandir / cerrar submenús
  menuHeaders.forEach((header) => {
    header.addEventListener("click", () => {
      const sidebar = document.querySelector('.sidebar');
      if (sidebar && sidebar.classList.contains('collapsed')) {
        sidebar.classList.remove('collapsed');
        localStorage.setItem('sidebar_collapsed', '0');
        const toggleBtn = document.getElementById('sidebar-toggle');
        if (toggleBtn) {
          const icon = toggleBtn.querySelector('i');
          if (icon) icon.className = 'fa-solid fa-chevron-left';
          toggleBtn.title = 'Colapsar menú';
        }
        return;
      }

      const item = header.parentElement;
      const submenu = item.querySelector(".submenu");
      const section = header.getAttribute("data-section");

      if (submenu) {
        const estabaAbierto = item.classList.contains("open");

        // cerrar otros del mismo nivel (acordeón) y sus subgrupos
        const hermanos = item.parentElement.querySelectorAll(".menu-item");
        hermanos.forEach((h) => {
          if (h !== item) {
            h.classList.remove("open");
            const hHeader = h.querySelector(".menu-header");
            if (hHeader) hHeader.classList.remove("activo");
            h.querySelectorAll(".submenu-group").forEach(g => g.classList.remove("open"));
          }
        });

        if (!estabaAbierto) {
          item.classList.add("open");
          header.classList.add("activo");
          const nombre = header.querySelector(".header-left span")?.textContent?.trim();
          if (nombre) actualizarTopbar(nombre);
        } else {
          item.classList.remove("open");
          header.classList.remove("activo");
        }
      } else if (section) {
        marcarActivoSoloHeader(header);
        cargarSeccion(section);
      }
    });
  });

  // Toggle de subgrupos anidados (Comprobantes, etc.)
  document.querySelectorAll(".submenu-group-header").forEach(header => {
    header.addEventListener("click", e => {
      e.stopPropagation();
      const group = header.parentElement;
      const estabaAbierto = group.classList.contains("open");
      // cerrar otros subgrupos del mismo submenu
      header.closest(".submenu")?.querySelectorAll(".submenu-group").forEach(g => g.classList.remove("open"));
      if (!estabaAbierto) group.classList.add("open");
    });
  });

  // Click en ítems de submenús anidados
  document.querySelectorAll(".submenu-nested li[data-section]").forEach(li => {
    li.addEventListener("click", e => {
      e.stopPropagation();
      const section = li.getAttribute("data-section");
      document.querySelectorAll(".submenu li[data-section], .submenu-nested li[data-section]")
        .forEach(s => s.classList.remove("activo"));
      li.classList.add("activo");
      cargarSeccion(section);
    });
  });

  // Click en submenús
  submenuItems.forEach((li) => {
    li.addEventListener("click", (e) => {
      e.stopPropagation();
      const section = li.getAttribute("data-section");

      document
        .querySelectorAll(".submenu li[data-section]")
        .forEach((s) => s.classList.remove("activo"));
      li.classList.add("activo");

      menuHeaders.forEach((h) => h.classList.remove("activo"));
      const parentItem = li.closest(".menu-item");
      if (parentItem) {
        const parentHeader = parentItem.querySelector(".menu-header");
        if (parentHeader) parentHeader.classList.add("activo");
      }

      cargarSeccion(section);
    });
  });
}

// Resalta solo un header activo
function marcarActivoSoloHeader(header) {
  document
    .querySelectorAll(".submenu li, .menu-header")
    .forEach((el) => el.classList.remove("activo"));
  header.classList.add("activo");
}

// Actualiza el título del topbar
function actualizarTopbar(nombreSeccion) {
  const el = document.getElementById("topbar-seccion");
  if (!el) return;
  if (nombreSeccion) {
    el.textContent = nombreSeccion;
    el.classList.add("visible");
  } else {
    el.classList.remove("visible");
  }
}

const _mapaTitulosMenu = {
  "Archivos":  ["abm_clientes","abm_articulos","abm_equipos","abm_marcas","abm_departamentos","abm_proveedores","abm_vendedores","abm_condiciones_iva","abm_listas_precios"],
  "Gestión":   ["caja_diaria","balance","listado_ventas","listado_compras","venta_facturas","venta_ncredito","venta_recibos","venta_presupuesto","compra_facturas","compra_ncredito","compra_recibos"],
  "Cuentas":   ["cc_clientes","cc_proveedores","cc_bancario","abm_cuentas_bancarias"],
  "Taller":    ["taller_ingreso","taller_administracion"],
  "Sistema":   ["monedas"],
};

const _mapaNombresSeccion = {
  abm_clientes:          "Clientes",
  abm_articulos:         "Artículos",
  abm_equipos:           "Tipos de Equipos",
  abm_marcas:            "Marcas",
  abm_departamentos:     "Departamentos",
  abm_proveedores:       "Proveedores",
  taller_ingreso:        "Ingreso Equipos",
  taller_administracion: "Administración",
  monedas:               "Monedas",
  abm_vendedores:        "Vendedores",
  abm_condiciones_iva:   "Condición IVA",
  abm_listas_precios:    "Listas de Precios",
  cc_clientes:           "Cta. Cte. Clientes",
  cc_proveedores:        "Cta. Cte. Proveedores",
  cc_bancario:           "Cta. Cte. Bancario",
  abm_cuentas_bancarias: "Cuentas Bancarias",
  caja_diaria:              "Caja",
  balance:                  "Balance",
  listado_ventas:           "Listado Ventas",
  listado_compras:          "Listado Compras",
  venta_facturas:        "Facturas",
  venta_ncredito:        "N. Crédito",
  venta_recibos:         "Recibos",
  venta_presupuesto:     "Presupuestos",
  compra_facturas:       "Facturas",
  compra_ncredito:       "N. Crédito",
  compra_recibos:        "Recibos",
};

function nombreMenuPorSeccion(seccion) {
  for (const [nombre, secciones] of Object.entries(_mapaTitulosMenu)) {
    if (secciones.includes(seccion)) return nombre;
  }
  return seccion.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase());
}

function tituloTopbar(seccion) {
  const menu = nombreMenuPorSeccion(seccion);
  const sub  = _mapaNombresSeccion[seccion];
  return sub ? `${menu}  ›  ${sub}` : menu;
}

// =============================
// Router de secciones
// =============================
function cargarSeccion(seccion) {
  actualizarTopbar(tituloTopbar(seccion));
  const contenedor = document.getElementById("contenido");

  switch (seccion) {
    // CLIENTES
    case "abm_cliente":
    case "abm_clientes":
      if (typeof renderAbmCliente === "function") {
        renderAbmCliente(contenedor);
      } else {
        contenedor.innerHTML = `
          <div class="card">
            <h2>ABM Clientes</h2>
            <p>No se encontró <strong>abm_clientes.js</strong>. Verifique que esté incluido en index.html.</p>
          </div>
        `;
      }
      break;

    // MARCAS
    case "abm_marcas":
      if (typeof renderAbmMarcas === "function") {
        renderAbmMarcas(contenedor);
      } else {
        contenedor.innerHTML = `
          <div class="card">
            <h2>ABM Marcas</h2>
            <p>No se encontró <strong>abm_marcas.js</strong>. Verifique que esté incluido en index.html.</p>
          </div>
        `;
      }
      break;

    // PROVEEDORES
    case "abm_proveedores":
      if (typeof renderAbmProveedores === "function") {
        renderAbmProveedores(contenedor);
      } else {
        contenedor.innerHTML = `<div class="card"><h2>ABM Proveedores</h2><p>No se encontró <strong>abm_proveedores.js</strong>.</p></div>`;
      }
      break;

    // DEPARTAMENTOS
    case "abm_departamentos":
      if (typeof renderAbmDepartamentos === "function") {
        renderAbmDepartamentos(contenedor);
      } else {
        contenedor.innerHTML = `<div class="card"><h2>ABM Departamentos</h2><p>No se encontró <strong>abm_departamentos.js</strong>.</p></div>`;
      }
      break;

    // TIPOS DE EQUIPOS
    case "abm_equipos":
      if (typeof renderAbmEquipos === "function") {
        renderAbmEquipos(contenedor);
      } else {
        contenedor.innerHTML = `
          <div class="card">
            <h2>ABM Tipos de Equipos</h2>
            <p>No se encontró <strong>abm_equipos.js</strong>. Verifique que esté incluido en index.html.</p>
          </div>
        `;
      }
      break;

    // TALLER - INGRESO
    case "taller_ingreso":
      if (typeof renderTallerIngreso === "function") {
        renderTallerIngreso(contenedor);
      } else {
        contenedor.innerHTML = `
          <div class="card">
            <h2>Ingreso de Taller</h2>
            <p>No se encontró <strong>taller_ingreso.js</strong>. Verifique que esté incluido en index.html.</p>
          </div>
        `;
      }
      break;

    case "taller_administracion":
      if (typeof renderTallerAdministracion === "function") {
        renderTallerAdministracion(contenedor);
      } else {
        contenedor.innerHTML = `<div class="card"><p>No se encontró <strong>taller_administracion.js</strong>.</p></div>`;
      }
      break;
      
    case "abm_articulos":
  if (typeof renderAbmArticulos === "function") {
    renderAbmArticulos(contenedor);
  } else {
    contenedor.innerHTML = `
      <div class="card">
        <h2>ABM Artículos</h2>
        <p>No se encontró <strong>abm_articulos.js</strong>. Verifique que esté incluido en index.html.</p>
      </div>
    `;
  }
  break;
    // CAJA DIARIA
    case "caja_diaria":
      if (typeof renderCajaDiaria === "function") {
        renderCajaDiaria(contenedor);
      } else {
        contenedor.innerHTML = `<div class="card"><h2>Caja Diaria</h2><p>No se encontró <strong>caja_diaria.js</strong>.</p></div>`;
      }
      break;

    // BALANCE (placeholder)
    case "balance":
      contenedor.innerHTML = `<div class="card"><h2>Balance</h2><p>Próximamente se configurará el módulo <strong>Balance</strong>.</p></div>`;
      break;

    // LISTADO VENTAS
    case "listado_ventas":
      if (typeof renderListadoVentas === "function") renderListadoVentas(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Listado Ventas</h2><p>No se encontró <strong>listado_comprobantes.js</strong>.</p></div>`;
      break;

    case "listado_compras":
      if (typeof renderListadoCompras === "function") renderListadoCompras(contenedor);
      break;

    // VENTAS
    case "venta_facturas":
      if (typeof renderVentaFacturas === "function") {
        renderVentaFacturas(contenedor);
      } else {
        contenedor.innerHTML = `<div class="card"><h2>Ventas — Facturas</h2><p>No se encontró <strong>venta_facturas.js</strong>.</p></div>`;
      }
      break;
    case "venta_ncredito":
      if (typeof renderVentaNCredito === "function") renderVentaNCredito(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Ventas — N. Crédito</h2><p>No se encontró venta_ncredito.js</p></div>`;
      break;
    case "venta_recibos":
      if (typeof renderVentaRecibos === "function") renderVentaRecibos(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Ventas — Recibos</h2><p>No se encontró venta_recibos.js</p></div>`;
      break;
    case "venta_presupuesto":
      contenedor.innerHTML = `<div class="card"><h2>Ventas — Presupuestos</h2><p>Módulo en construcción.</p></div>`; break;

    // COMPRAS
    case "compra_facturas":
      if (typeof renderCompraFacturas === "function") renderCompraFacturas(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Compras — Facturas</h2><p>No se encontró compra_facturas.js</p></div>`;
      break;
    case "compra_ncredito":
      if (typeof renderCompraNCredito === "function") renderCompraNCredito(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Compras — N. Crédito</h2><p>No se encontró compra_ncredito.js</p></div>`;
      break;
    case "compra_recibos":
      if (typeof renderCompraRecibos === "function") renderCompraRecibos(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Compras — Recibos</h2><p>No se encontró compra_recibos.js</p></div>`;
      break;

    case "abm_vendedores":
      if (typeof renderAbmVendedores === "function") renderAbmVendedores(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Vendedores</h2><p>No se encontró abm_vendedores.js</p></div>`;
      break;

    case "abm_condiciones_iva":
      if (typeof renderAbmCondicionesIva === "function") renderAbmCondicionesIva(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Condición IVA</h2><p>No se encontró abm_condiciones_iva.js</p></div>`;
      break;

    case "abm_listas_precios":
      if (typeof renderAbmListasPrecios === "function") renderAbmListasPrecios(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Listas de Precios</h2><p>No se encontró abm_listas_precios.js</p></div>`;
      break;

    // CUENTAS
    case "cc_clientes":
      if (window.ingresoClienteSeleccionado) {
        window._ccCliRetorno = window.ingresoClienteSeleccionado;
        window.ingresoClienteSeleccionado = null;
      }
      if (typeof renderCCClientes === "function") renderCCClientes(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Cta. Cte. Clientes</h2><p>No se encontró cc_clientes.js</p></div>`;
      break;

    case "cc_proveedores":
      if (window.ingresoProveedorSeleccionado) {
        window._ccProvRetorno = window.ingresoProveedorSeleccionado;
        window.ingresoProveedorSeleccionado = null;
      }
      if (typeof renderCCProveedores === "function") renderCCProveedores(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Cta. Cte. Proveedores</h2><p>No se encontró cc_proveedores.js</p></div>`;
      break;

    case "cc_bancario":
      if (typeof renderCCBancario === "function") renderCCBancario(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Cta. Cte. Bancario</h2><p>No se encontró cc_bancario.js</p></div>`;
      break;

    case "abm_cuentas_bancarias":
      if (typeof renderAbmCuentasBancarias === "function") renderAbmCuentasBancarias(contenedor);
      else contenedor.innerHTML = `<div class="card"><h2>Cuentas Bancarias</h2><p>No se encontró abm_cuentas_bancarias.js</p></div>`;
      break;

    // MONEDAS
    case "monedas":
      if (typeof renderAbmMonedas === "function") {
        renderAbmMonedas(contenedor);
      } else {
        contenedor.innerHTML = `<div class="card"><h2>Monedas</h2><p>No se encontró <strong>abm_monedas.js</strong>.</p></div>`;
      }
      break;

    // Cualquier otra sección
    default: {
      let titulo = seccion ? seccion.replace(/_/g, " ") : "Sección";
      titulo = titulo.charAt(0).toUpperCase() + titulo.slice(1);
      contenedor.innerHTML = `
        <div class="card">
          <h2>${titulo}</h2>
          <p>Próximamente se configurará el módulo <strong>${titulo}</strong>.</p>
        </div>
      `;
      break;
    }
  }
}

// Exponer cargarSeccion para otros módulos
window.cargarSeccion = cargarSeccion;

// =============================
// Inicio
// =============================
document.addEventListener("DOMContentLoaded", async () => {
  await verificarSesion();
  inicializarMenu();
  initSidebarToggle();

  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", hacerLogout);
  }
});
