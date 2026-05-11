// cc_clientes.js
let ccCli_movimientos  = [];
let ccCli_codActual    = '';
let ccCli_cache        = null;

const ccCli_tipos = ['Factura','N. Crédito','Recibo Cobro','Ajuste Débito','Ajuste Crédito','Apertura'];

function renderCCClientes(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">

      <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px;">
        <div class="vf-field" style="width:130px;">
          <label style="font-size:.8rem;color:#64748b;">Código Cliente</label>
          <div class="vf-input-btn-group">
            <input type="text" id="ccCli-cod" maxlength="10" style="width:80px;">
            <button type="button" id="ccCli-btn-buscar" class="btn secundario btn-sm" title="Buscar cliente">
              <i class="fa-solid fa-magnifying-glass"></i>
            </button>
          </div>
        </div>
        <div class="vf-field" style="flex:1;min-width:200px;">
          <label style="font-size:.8rem;color:#64748b;">Razón Social</label>
          <input type="text" id="ccCli-razon" readonly style="background:#f8fafc;color:#374151;cursor:default;width:100%;">
        </div>
        <div style="padding:4px 16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;
             display:flex;flex-direction:column;align-items:center;min-width:150px;">
          <span style="font-size:.75rem;color:#64748b;">Saldo</span>
          <span id="ccCli-saldo-lbl" style="font-size:1.15rem;font-weight:700;color:#1e40af;">0,00</span>
        </div>
      </div>

      <div class="abm-header" style="margin-bottom:0;">
        <div style="display:flex;gap:6px;">
          <button type="button" id="ccCli-btn-nuevo" class="btn secundario btn-sm" disabled>
            <i class="fa-solid fa-plus"></i> Nuevo Movimiento
          </button>
        </div>
        <input type="text" id="ccCli-buscar" class="abm-buscar" placeholder="Buscar..." style="width:220px;margin:0;">
      </div>

      <!-- FORMULARIO -->
      <div id="ccCli-form-panel" style="display:none;background:#f8fafc;border:1px solid #e2e8f0;
           border-radius:8px;padding:14px;margin:10px 0;">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
          <div class="ing-field" style="width:145px;">
            <label>Fecha</label>
            <input type="date" id="ccCli-fecha">
          </div>
          <div class="ing-field" style="width:170px;">
            <label>Tipo</label>
            <select id="ccCli-tipo" style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
              ${ccCli_tipos.map(t=>`<option value="${t}">${t}</option>`).join('')}
            </select>
          </div>
          <div class="ing-field" style="width:120px;">
            <label>Debe</label>
            <input type="number" id="ccCli-debe" step="0.01" min="0" value="0" style="text-align:right;">
          </div>
          <div class="ing-field" style="width:120px;">
            <label>Haber</label>
            <input type="number" id="ccCli-haber" step="0.01" min="0" value="0" style="text-align:right;">
          </div>
          <div class="ing-field" style="width:130px;">
            <label>Comprobante</label>
            <input type="text" id="ccCli-comprobante" maxlength="30">
          </div>
          <div class="ing-field" style="flex:1;min-width:160px;">
            <label>Descripción</label>
            <input type="text" id="ccCli-descripcion" maxlength="100">
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" id="ccCli-btn-guardar-mov" class="btn primario btn-sm">
              <i class="fa-solid fa-floppy-disk"></i> Guardar
            </button>
            <button type="button" id="ccCli-btn-cancelar-mov" class="btn btn-sm">Cancelar</button>
          </div>
        </div>
      </div>

      <!-- TABLA -->
      <div class="abm-tabla-scroll">
        <table id="tabla-ccCli" style="min-width:700px;font-size:.83rem;">
          <thead>
            <tr>
              <th style="width:100px;">Fecha</th>
              <th style="width:120px;">Tipo</th>
              <th style="width:95px;">Comprobante</th>
              <th>Descripción</th>
              <th style="width:120px;text-align:right;">Debe</th>
              <th style="width:120px;text-align:right;">Haber</th>
              <th style="width:140px;text-align:right;font-weight:700;">Saldo</th>
              <th style="width:36px;"></th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>

    </div>
  `;

  document.getElementById('ccCli-fecha').value = new Date().toISOString().slice(0,10);

  document.getElementById('ccCli-btn-buscar').onclick      = ccCli_irABuscarCliente;
  document.getElementById('ccCli-btn-nuevo').onclick       = ccCli_abrirFormMov;
  document.getElementById('ccCli-btn-guardar-mov').onclick = ccCli_guardarMov;
  document.getElementById('ccCli-btn-cancelar-mov').onclick = () => {
    document.getElementById('ccCli-form-panel').style.display = 'none';
  };
  document.getElementById('ccCli-buscar').addEventListener('input', ccCli_renderTabla);

  document.getElementById('ccCli-cod').addEventListener('keydown', e => {
    if (e.key === 'Enter') ccCli_cargarPorCodigo(document.getElementById('ccCli-cod').value.trim());
  });
  document.getElementById('ccCli-cod').addEventListener('blur', () => {
    const cod = document.getElementById('ccCli-cod').value.trim();
    if (cod) ccCli_cargarPorCodigo(cod);
  });

  if (window._ccCliRetorno) {
    const cli = window._ccCliRetorno;
    window._ccCliRetorno = null;
    ccCli_tomarCliente(cli);
  }
}

function ccCli_irABuscarCliente() {
  window.modoSeleccionCliente        = true;
  window.modoSeleccionClienteRetorno = 'cc_clientes';
  window.cargarSeccion('abm_clientes');
}

async function ccCli_cargarPorCodigo(cod) {
  if (!ccCli_cache) {
    try { const r = await fetch('api_clientes.php?action=listar'); ccCli_cache = await r.json(); }
    catch(_) { return; }
  }
  const cli = ccCli_cache.find(x => String(x.Codigo).toLowerCase() === cod.toLowerCase());
  if (cli) ccCli_tomarCliente(cli);
  else { document.getElementById('ccCli-razon').value = '(no encontrado)'; ccCli_limpiarTabla(); }
}

function ccCli_tomarCliente(cli) {
  ccCli_codActual = String(cli.Codigo);
  document.getElementById('ccCli-cod').value   = cli.Codigo       || '';
  document.getElementById('ccCli-razon').value = cli.Razon_Social || '';
  document.getElementById('ccCli-btn-nuevo').disabled = false;
  ccCli_cargarMovimientos();
}

async function ccCli_cargarMovimientos() {
  if (!ccCli_codActual) return;
  try {
    const r = await fetch(`api_cc.php?tipo=clientes&action=listar&cod=${encodeURIComponent(ccCli_codActual)}`);
    ccCli_movimientos = await r.json();
    ccCli_renderTabla();
    ccCli_actualizarSaldo();
  } catch(e) { alert('Error al cargar movimientos: ' + e.message); }
}

function ccCli_actualizarSaldo() {
  const lbl = document.getElementById('ccCli-saldo-lbl');
  if (!lbl) return;
  const ult   = ccCli_movimientos[ccCli_movimientos.length - 1];
  const saldo = ult ? parseFloat(ult.saldo) : 0;
  lbl.textContent = saldo.toLocaleString('es-AR', {minimumFractionDigits:2});
  lbl.style.color = saldo < 0 ? '#dc2626' : saldo > 0 ? '#1e40af' : '#374151';
}

function ccCli_abrirFormMov() {
  document.getElementById('ccCli-form-panel').style.display = '';
  document.getElementById('ccCli-debe').value        = '0';
  document.getElementById('ccCli-haber').value       = '0';
  document.getElementById('ccCli-comprobante').value = '';
  document.getElementById('ccCli-descripcion').value = '';
  document.getElementById('ccCli-fecha').value       = new Date().toISOString().slice(0,10);
}

async function ccCli_guardarMov() {
  if (!ccCli_codActual) return;
  const debe  = parseFloat(document.getElementById('ccCli-debe').value  || 0);
  const haber = parseFloat(document.getElementById('ccCli-haber').value || 0);
  if (debe === 0 && haber === 0) { alert('Ingresá un monto en Debe o Haber.'); return; }
  const datos = {
    cod:         ccCli_codActual,
    fecha:       document.getElementById('ccCli-fecha').value,
    tipo:        document.getElementById('ccCli-tipo').value,
    moneda:      'ARS',
    cotizacion:  1,
    comprobante: document.getElementById('ccCli-comprobante').value.trim(),
    descripcion: document.getElementById('ccCli-descripcion').value.trim(),
    debe, haber,
  };
  try {
    const r = await fetch('api_cc.php?tipo=clientes&action=agregar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos)
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    document.getElementById('ccCli-form-panel').style.display = 'none';
    await ccCli_cargarMovimientos();
  } catch(e) { alert('Error: ' + e.message); }
}

async function ccCli_eliminarMov(id) {
  if (!confirm('¿Eliminar este movimiento? Se recalcularán los saldos posteriores.')) return;
  try {
    const r = await fetch('api_cc.php?tipo=clientes&action=eliminar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id})
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await ccCli_cargarMovimientos();
  } catch(e) { alert('Error: ' + e.message); }
}

function ccCli_limpiarTabla() {
  ccCli_movimientos = [];
  ccCli_codActual   = '';
  ccCli_renderTabla();
  const lbl = document.getElementById('ccCli-saldo-lbl');
  if (lbl) { lbl.textContent = '0,00'; lbl.style.color = '#374151'; }
}

function ccCli_renderTabla() {
  const tbody = document.querySelector('#tabla-ccCli tbody');
  if (!tbody) return;
  const q   = (document.getElementById('ccCli-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';

  ccCli_movimientos.forEach(m => {
    const str = `${m.fecha} ${m.tipo} ${m.comprobante} ${m.descripcion}`.toLowerCase();
    if (q && !str.includes(q)) return;
    const saldo = parseFloat(m.saldo);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${m.fecha || ''}</td>
      <td>${m.tipo || ''}</td>
      <td>${m.comprobante || ''}</td>
      <td>${m.descripcion || ''}</td>
      <td style="text-align:right;">${parseFloat(m.debe||0) > 0 ? fmt(m.debe) : ''}</td>
      <td style="text-align:right;">${parseFloat(m.haber||0) > 0 ? fmt(m.haber) : ''}</td>
      <td style="text-align:right;font-weight:700;color:${saldo<0?'#dc2626':saldo>0?'#1e40af':'#374151'}">
        ${fmt(saldo)}
      </td>
      <td style="text-align:center;">
        <button class="btn-mini ccCli-del" data-id="${m.id}"
          style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </td>
    `;
    tr.querySelector('.ccCli-del').onclick = e => {
      e.stopPropagation();
      ccCli_eliminarMov(parseInt(e.currentTarget.dataset.id));
    };
    tbody.appendChild(tr);
  });
}
