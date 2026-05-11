// caja_diaria.js
let cajaMov = [];
let cajaPeriodoActual = 1;

const CAJA_COLGROUP = `
  <col style="width:88px">
  <col style="width:150px">
  <col>
  <col style="width:110px">
  <col style="width:84px">
  <col style="width:84px">
  <col style="width:84px">
  <col style="width:84px">
  <col style="width:84px">
  <col style="width:84px">
  <col style="width:84px">
  <col style="width:84px">
  <col style="width:40px">
`;

function renderCajaDiaria(contenedor) {
  contenedor.innerHTML = `
    <div class="card caja-card">

      <!-- HEADER AZUL -->
      <div style="display:flex;justify-content:space-between;align-items:center;
                  background:linear-gradient(90deg,#1e3a8a,#2563eb);border-radius:7px;
                  padding:7px 14px;margin-bottom:8px;flex-shrink:0;">
        <div style="display:flex;align-items:center;gap:14px;">
          <span style="font-size:1.05rem;font-weight:700;color:#fff;">Caja Diaria</span>
          <span id="caja-periodo-lbl" style="background:rgba(255,255,255,0.18);color:#fff;
                border-radius:10px;padding:1px 10px;font-size:.78rem;font-weight:600;"></span>
        </div>
        <div style="display:flex;gap:6px;">
          <button id="btn-caja-gr"        class="btn btn-sm"
            style="background:rgba(255,255,255,0.20);color:#fff;border:1px solid rgba(255,255,255,0.4);font-weight:600;">
            Gastos / Retiros
          </button>
          <button id="btn-caja-cierre"    class="btn btn-sm"
            style="background:rgba(255,255,255,0.15);color:#fff;border:1px solid rgba(255,255,255,0.3);">
            &#x2713; Cierre
          </button>
          <button id="btn-caja-historial" class="btn btn-sm"
            style="background:rgba(255,255,255,0.10);color:#fff;border:1px solid rgba(255,255,255,0.3);">
            Historial
          </button>
        </div>
      </div>

      <!-- TABLA DE DATOS -->
      <div class="caja-tabla-wrap">
        <table class="caja-tabla" id="tabla-caja">
          <colgroup>${CAJA_COLGROUP}</colgroup>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Cliente</th>
              <th>Descripción</th>
              <th class="nt">Costo</th>
              <th class="nt">Efectivo</th>
              <th class="nt">Transfer.</th>
              <th class="nt">Tarjetas</th>
              <th class="nt">Cta. Cte.</th>
              <th class="nt">Gastos</th>
              <th class="nt">Retiros</th>
              <th class="nt" style="background:#dcfce7;color:#166534;">Ganancias</th>
              <th class="nt" style="background:#bae6fd;color:#0369a1;">Saldo</th>
              <th></th>
            </tr>
          </thead>
          <tbody id="caja-tbody"></tbody>
          <tfoot id="caja-tfoot"></tfoot>
        </table>
      </div>

      <!-- MODAL GASTOS / RETIROS -->
      <div id="modal-gr" class="modal-overlay" style="display:none;">
        <div class="modal-box" style="width:400px;">
          <div class="modal-header">
            <h3>Gasto / Retiro</h3>
            <button id="btn-modal-gr-close" class="btn-modal-close">&#x2715;</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px;margin-top:4px;">
            <div style="display:flex;gap:10px;">
              <div class="ing-field" style="width:145px;">
                <label>Fecha</label>
                <input type="date" id="gr-fecha" style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
              </div>
              <div class="ing-field" style="flex:1;">
                <label>Tipo</label>
                <select id="gr-tipo" style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
                  <option value="gasto">Gasto</option>
                  <option value="retiro">Retiro</option>
                </select>
              </div>
            </div>
            <div class="ing-field">
              <label>Descripción</label>
              <input type="text" id="gr-descripcion" maxlength="120" placeholder="Detalle del gasto o retiro..."
                style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
            </div>
            <div style="display:flex;gap:10px;">
              <div class="ing-field" style="width:140px;">
                <label>Importe</label>
                <input type="number" id="gr-importe" step="0.01" min="0" placeholder="0,00"
                  style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;text-align:right;">
              </div>
              <div class="ing-field" style="flex:1;">
                <label>Forma de pago</label>
                <select id="gr-forma-pago" style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                  <option value="tarjetas">Tarjetas</option>
                </select>
              </div>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px;">
            <button id="btn-gr-cancelar" class="btn btn-sm">Cancelar</button>
            <button id="btn-gr-guardar"  class="btn primario btn-sm">Guardar</button>
          </div>
        </div>
      </div>

      <div id="caja-historial-panel" style="display:none;margin-top:10px;">
        <h3 class="caja-hist-titulo">Historial de períodos cerrados</h3>
        <div class="caja-tabla-wrap" style="max-height:230px;">
          <table class="caja-tabla">
            <thead>
              <tr>
                <th>Per.</th><th>Desde</th><th>Cierre</th>
                <th class="nt">Efectivo</th><th class="nt">Transfer.</th>
                <th class="nt">Tarjetas</th><th class="nt">Gastos</th>
                <th class="nt">Retiros</th><th class="nt">USD</th>
              </tr>
            </thead>
            <tbody id="hist-tbody"></tbody>
          </table>
        </div>
      </div>

    </div>
  `;

  document.getElementById("btn-caja-gr").onclick        = caja_abrirModalGR;
  document.getElementById("btn-caja-cierre").onclick    = caja_confirmarCierre;
  document.getElementById("btn-caja-historial").onclick = caja_toggleHistorial;
  document.getElementById("btn-modal-gr-close").onclick = caja_cerrarModalGR;
  document.getElementById("btn-gr-cancelar").onclick    = caja_cerrarModalGR;
  document.getElementById("btn-gr-guardar").onclick     = caja_guardarGR;
  document.getElementById("modal-gr").addEventListener("click", e => {
    if (e.target === document.getElementById("modal-gr")) caja_cerrarModalGR();
  });
  document.getElementById("btn-gr-guardar").addEventListener("keydown", e => {
    if (e.key === "Enter") caja_guardarGR();
  });

  caja_cargar();
}

// =====================
// Utilidades
// =====================
function hoyISO() { return new Date().toISOString().slice(0, 10); }

function fmtNum(n) {
  const v = parseFloat(n) || 0;
  if (v === 0) return "";
  return v.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtFecha(f) {
  if (!f) return "";
  const [y, m, d] = String(f).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

// =====================
// Cargar movimientos
// =====================
async function caja_cargar() {
  try {
    const res  = await fetch("api_caja.php?action=listar");
    const data = await res.json();
    if (!data.ok) throw new Error(data.message || "Error al cargar");
    cajaMov           = data.movimientos;
    cajaPeriodoActual = data.periodo;
    const lbl = document.getElementById("caja-periodo-lbl");
    if (lbl) lbl.textContent = "Período " + cajaPeriodoActual;
    caja_renderFilas();
  } catch (err) {
    alert("Error caja: " + err.message);
  }
}

// =====================
// Renderizar filas
// =====================
function caja_renderFilas() {
  const tbody = document.getElementById("caja-tbody");
  if (!tbody) return;

  Array.from(tbody.querySelectorAll("tr.caja-data-row")).forEach(r => r.remove());

  let totCostoArs = 0;
  let totEf = 0, totTr = 0, totTar = 0, totCC = 0, totGas = 0, totRet = 0, totGan = 0;
  let ultimoSaldo = 0;

  cajaMov.forEach(m => {
    const esCierre = m.es_cierre == 1;
    const costoArs = parseFloat(m.costo_ars)        || 0;
    const ef       = parseFloat(m.efectivo)         || 0;
    const tr       = parseFloat(m.transferencia)    || 0;
    const tar      = parseFloat(m.tarjetas)         || 0;
    const cc       = parseFloat(m.cuenta_corriente) || 0;
    const gas      = parseFloat(m.gastos)           || 0;
    const ret      = parseFloat(m.retiros)          || 0;
    const sal      = parseFloat(m.saldo)            || 0;
    const cotiz    = parseFloat(m.cotizacion)       || 1;
    const costoUsd = parseFloat(m.importe_usd)     || 0;
    const income   = ef + tr + tar;
    const gan      = income > 0 ? income - (costoArs + costoUsd * cotiz) : 0;

    if (!esCierre) {
      totCostoArs += costoArs;
      totEf += ef; totTr += tr; totTar += tar; totCC += cc;
      totGas += gas; totRet += ret; totGan += gan;
    }
    ultimoSaldo = sal;

    const tr_ = document.createElement("tr");
    tr_.className = "caja-data-row" + (esCierre ? " caja-cierre-row" : "");
    tr_.dataset.id = m.id;

    const accHtml = esCierre ? "" : `
      <button class="btn-accion delete" title="Eliminar" data-id="${m.id}">&#x2715;</button>`;

    tr_.innerHTML = `
      <td>${fmtFecha(m.fecha)}</td>
      <td style="font-size:.8rem;">${m.cliente_razon || ""}</td>
      <td>${m.descripcion || ""}</td>
      <td class="nt" style="color:#dc2626;">${fmtNum(costoArs)}${costoUsd > 0 && cotiz !== 1 ? `<span style="font-size:.68rem;color:#94a3b8;margin-left:2px;">(${cotiz.toLocaleString('es-AR',{minimumFractionDigits:2})})</span>` : ''}</td>
      <td class="nt">${fmtNum(ef)}</td>
      <td class="nt">${fmtNum(tr)}</td>
      <td class="nt">${fmtNum(tar)}</td>
      <td class="nt" style="color:#7c3aed;">${fmtNum(cc)}</td>
      <td class="nt">${fmtNum(gas)}</td>
      <td class="nt">${fmtNum(ret)}</td>
      <td class="nt" style="color:#166534;">${fmtNum(gan)}</td>
      <td class="nt saldo-cel" style="background:#f0f9ff;color:${sal<0?'#dc2626':sal>0?'#0369a1':'#374151'};">${fmtNum(sal)}</td>
      <td class="acciones-cel">${accHtml}</td>
    `;

    if (!esCierre) {
      tr_.querySelector(".btn-accion.delete")?.addEventListener("click", e => {
        e.stopPropagation(); caja_eliminar(m.id, m.descripcion);
      });
    }

    tbody.appendChild(tr_);
  });

  const tfoot = document.getElementById("caja-tfoot");
  if (tfoot) {
    tfoot.innerHTML = `
      <tr class="caja-totales">
        <td colspan="3">TOTALES DEL PERÍODO</td>
        <td class="nt" style="color:#dc2626;">${fmtNum(totCostoArs)}</td>
        <td class="nt">${fmtNum(totEf)}</td>
        <td class="nt">${fmtNum(totTr)}</td>
        <td class="nt">${fmtNum(totTar)}</td>
        <td class="nt" style="color:#7c3aed;">${fmtNum(totCC)}</td>
        <td class="nt">${fmtNum(totGas)}</td>
        <td class="nt">${fmtNum(totRet)}</td>
        <td class="nt" style="color:#166534;font-weight:700;">${fmtNum(totGan)}</td>
        <td class="nt saldo-total" style="background:#e0f2fe;color:#0369a1;">${fmtNum(ultimoSaldo)}</td>
        <td></td>
      </tr>
    `;
  }
}

// =====================
// Eliminar
// =====================
async function caja_eliminar(id, desc) {
  if (!confirm(`¿Eliminar "${desc}"?`)) return;
  try {
    const res  = await fetch("api_caja.php?action=eliminar", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.message || "Error");
    await caja_cargar();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

// =====================
// Cierre
// =====================
async function caja_confirmarCierre() {
  const cotiz = prompt("Cotización USD al cierre ($ por dólar):", "1");
  if (cotiz === null) return;
  if (!confirm(`¿Cerrar el período ${cajaPeriodoActual}?\nSe registrará el CIERRE y comenzará un período nuevo.`)) return;
  try {
    const res  = await fetch("api_caja.php?action=cierre", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cotizacion: parseFloat(cotiz) || 1 }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.message || "Error en cierre");
    alert(`Período ${data.periodo} cerrado.`);
    await caja_cargar();
  } catch (err) {
    alert("Error: " + err.message);
  }
}

// =====================
// Historial
// =====================
async function caja_toggleHistorial() {
  const panel = document.getElementById("caja-historial-panel");
  if (!panel) return;
  if (panel.style.display !== "none") { panel.style.display = "none"; return; }
  panel.style.display = "";
  try {
    const res  = await fetch("api_caja.php?action=historial");
    const data = await res.json();
    if (!data.ok) throw new Error(data.message || "Error");
    const tbody = document.getElementById("hist-tbody");
    tbody.innerHTML = "";
    data.periodos.forEach(p => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td style="text-align:center;">${p.periodo_id}</td>
        <td>${fmtFecha(p.fecha_inicio)}</td>
        <td>${fmtFecha(p.fecha_cierre)}</td>
        <td class="nt">${fmtNum(Math.abs(p.efectivo))}</td>
        <td class="nt">${fmtNum(Math.abs(p.transferencia))}</td>
        <td class="nt">${fmtNum(Math.abs(p.tarjetas))}</td>
        <td class="nt">${fmtNum(Math.abs(p.gastos))}</td>
        <td class="nt">${fmtNum(Math.abs(p.retiros))}</td>
        <td class="nt">${fmtNum(Math.abs(p.importe_usd))}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    alert("Error historial: " + err.message);
  }
}

// =====================
// Modal Gastos / Retiros
// =====================
function caja_abrirModalGR() {
  document.getElementById("gr-fecha").value       = hoyISO();
  document.getElementById("gr-tipo").value        = "gasto";
  document.getElementById("gr-descripcion").value = "";
  document.getElementById("gr-importe").value     = "";
  document.getElementById("gr-forma-pago").value  = "efectivo";
  document.getElementById("modal-gr").style.display = "flex";
  document.getElementById("gr-descripcion").focus();
}

function caja_cerrarModalGR() {
  document.getElementById("modal-gr").style.display = "none";
}

async function caja_guardarGR() {
  const desc    = document.getElementById("gr-descripcion").value.trim();
  const importe = parseFloat(document.getElementById("gr-importe").value) || 0;
  const tipo    = document.getElementById("gr-tipo").value;
  const forma   = document.getElementById("gr-forma-pago").value;

  if (!desc)       { alert("Ingresá una descripción."); document.getElementById("gr-descripcion").focus(); return; }
  if (importe <= 0){ alert("Ingresá un importe mayor a 0.");  document.getElementById("gr-importe").focus(); return; }

  const colPago = { efectivo: "efectivo", transferencia: "transferencia", tarjetas: "tarjetas" };

  const payload = {
    fecha:            document.getElementById("gr-fecha").value || hoyISO(),
    descripcion:      desc,
    gastos:           tipo === "gasto"  ? importe : 0,
    retiros:          tipo === "retiro" ? importe : 0,
    efectivo:         forma === "efectivo"      ? -importe : 0,
    transferencia:    forma === "transferencia" ? -importe : 0,
    tarjetas:         forma === "tarjetas"      ? -importe : 0,
    cuenta_corriente: 0,
    costo_ars:        0,
    cotizacion:       1,
    ganancias:        0,
  };

  try {
    const res  = await fetch("api_caja.php?action=guardar", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.message || "Error al guardar");
    caja_cerrarModalGR();
    await caja_cargar();
  } catch (err) {
    alert("Error: " + err.message);
  }
}
