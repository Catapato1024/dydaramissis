// cc_bancario.js
let ccBan_movimientos  = [];
let ccBan_codActual    = '';
let ccBan_cuentasCache = null;

const ccBan_tipos = ['Depósito','Extracción','Transferencia Entrada','Transferencia Salida','Débito Automático','Crédito','Cheque','Ajuste'];

function renderCCBancario(contenedor) {
  contenedor.innerHTML = `
    <div class="card abm-card">

      <!-- SELECTOR DE CUENTA -->
      <div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:12px;">
        <div class="vf-field" style="width:260px;">
          <label style="font-size:.8rem;color:#64748b;">Cuenta Bancaria</label>
          <select id="ccBan-sel-cuenta" style="width:100%;height:34px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
            <option value="">-- Seleccionar cuenta --</option>
          </select>
        </div>
        <div class="vf-field" style="flex:1;min-width:180px;">
          <label style="font-size:.8rem;color:#64748b;">Número / CBU</label>
          <input type="text" id="ccBan-info" readonly style="background:#f8fafc;color:#374151;cursor:default;width:100%;">
        </div>
        <div style="padding:4px 16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;
             display:flex;flex-direction:column;align-items:center;min-width:150px;">
          <span style="font-size:.75rem;color:#64748b;">Saldo</span>
          <span id="ccBan-saldo-lbl" style="font-size:1.2rem;font-weight:700;color:#1e40af;">$ 0,00</span>
        </div>
      </div>

      <!-- BOTONES -->
      <div class="abm-header" style="margin-bottom:0;">
        <div style="display:flex;gap:6px;">
          <button type="button" id="ccBan-btn-nuevo" class="btn secundario btn-sm" disabled>
            <i class="fa-solid fa-plus"></i> Nuevo Movimiento
          </button>
        </div>
        <input type="text" id="ccBan-buscar" class="abm-buscar" placeholder="Buscar..." style="width:220px;margin:0;">
      </div>

      <!-- FORMULARIO DE MOVIMIENTO (oculto) -->
      <div id="ccBan-form-panel" style="display:none;background:#f8fafc;border:1px solid #e2e8f0;
           border-radius:8px;padding:14px;margin:10px 0;">
        <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">
          <div class="ing-field" style="width:145px;">
            <label>Fecha</label>
            <input type="date" id="ccBan-fecha">
          </div>
          <div class="ing-field" style="width:190px;">
            <label>Tipo</label>
            <select id="ccBan-tipo" style="width:100%;height:32px;border:1px solid #d1d5db;border-radius:6px;padding:0 8px;">
              ${ccBan_tipos.map(t => `<option value="${t}">${t}</option>`).join('')}
            </select>
          </div>
          <div class="ing-field" style="width:130px;">
            <label>Comprobante</label>
            <input type="text" id="ccBan-comprobante" maxlength="30">
          </div>
          <div class="ing-field" style="flex:1;min-width:160px;">
            <label>Descripción</label>
            <input type="text" id="ccBan-descripcion" maxlength="100">
          </div>
          <div class="ing-field" style="width:120px;">
            <label>Debe (Entrada)</label>
            <input type="number" id="ccBan-debe" step="0.01" min="0" value="0" style="text-align:right;">
          </div>
          <div class="ing-field" style="width:120px;">
            <label>Haber (Salida)</label>
            <input type="number" id="ccBan-haber" step="0.01" min="0" value="0" style="text-align:right;">
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" id="ccBan-btn-guardar-mov" class="btn primario btn-sm">
              <i class="fa-solid fa-floppy-disk"></i> Guardar
            </button>
            <button type="button" id="ccBan-btn-cancelar-mov" class="btn btn-sm">Cancelar</button>
          </div>
        </div>
      </div>

      <!-- TABLA -->
      <div class="abm-tabla-scroll">
        <table id="tabla-ccBan" style="min-width:700px;">
          <thead>
            <tr>
              <th style="width:105px;">Fecha</th>
              <th style="width:170px;">Tipo</th>
              <th style="width:110px;">Comprobante</th>
              <th>Descripción</th>
              <th style="width:120px;text-align:right;">Debe</th>
              <th style="width:120px;text-align:right;">Haber</th>
              <th style="width:130px;text-align:right;">Saldo</th>
              <th style="width:36px;"></th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>

    </div>
  `;

  document.getElementById('ccBan-fecha').value = new Date().toISOString().slice(0,10);

  document.getElementById('ccBan-sel-cuenta').addEventListener('change', ccBan_alCambiarCuenta);
  document.getElementById('ccBan-btn-nuevo').onclick        = ccBan_abrirFormMov;
  document.getElementById('ccBan-btn-guardar-mov').onclick  = ccBan_guardarMov;
  document.getElementById('ccBan-btn-cancelar-mov').onclick = () => {
    document.getElementById('ccBan-form-panel').style.display = 'none';
  };
  document.getElementById('ccBan-buscar').addEventListener('input', ccBan_renderTabla);

  // Autocompletar tipo → debe/haber
  document.getElementById('ccBan-tipo').addEventListener('change', ccBan_sugerirDebeHaber);

  ccBan_cargarCuentas();
}

async function ccBan_cargarCuentas() {
  try {
    const r = await fetch('api_cuentas_bancarias.php?action=listar');
    ccBan_cuentasCache = await r.json();
    const sel = document.getElementById('ccBan-sel-cuenta');
    if (!sel) return;
    sel.innerHTML = '<option value="">-- Seleccionar cuenta --</option>';
    ccBan_cuentasCache.forEach(c => {
      const opt = document.createElement('option');
      opt.value       = c.Codigo;
      opt.textContent = `${c.Banco}${c.Tipo ? ' - ' + c.Tipo : ''}${c.Numero_Cuenta ? ' · ' + c.Numero_Cuenta : ''}`;
      sel.appendChild(opt);
    });
  } catch(e) { alert('Error al cargar cuentas: ' + e.message); }
}

function ccBan_alCambiarCuenta() {
  const cod = document.getElementById('ccBan-sel-cuenta').value;
  if (!cod) {
    document.getElementById('ccBan-info').value = '';
    document.getElementById('ccBan-btn-nuevo').disabled = true;
    ccBan_limpiarTabla();
    return;
  }
  const cuenta = ccBan_cuentasCache?.find(c => c.Codigo === cod);
  if (cuenta) {
    const info = [cuenta.Numero_Cuenta, cuenta.CBU, cuenta.Alias].filter(Boolean).join('  |  ');
    document.getElementById('ccBan-info').value = info;
  }
  ccBan_codActual = cod;
  document.getElementById('ccBan-btn-nuevo').disabled = false;
  ccBan_cargarMovimientos();
}

async function ccBan_cargarMovimientos() {
  if (!ccBan_codActual) return;
  try {
    const r = await fetch(`api_cc.php?tipo=bancario&action=listar&cod=${encodeURIComponent(ccBan_codActual)}`);
    ccBan_movimientos = await r.json();
    ccBan_renderTabla();
    ccBan_actualizarSaldo();
  } catch(e) { alert('Error al cargar movimientos: ' + e.message); }
}

function ccBan_actualizarSaldo() {
  const lbl = document.getElementById('ccBan-saldo-lbl');
  if (!lbl) return;
  const ultimo = ccBan_movimientos[ccBan_movimientos.length - 1];
  let saldo;
  if (ultimo) {
    saldo = parseFloat(ultimo.saldo);
  } else {
    const cuenta = ccBan_cuentasCache?.find(c => c.Codigo === ccBan_codActual);
    saldo = cuenta ? parseFloat(cuenta.Saldo_Inicial || 0) : 0;
  }
  lbl.textContent = '$ ' + saldo.toLocaleString('es-AR', {minimumFractionDigits:2});
  lbl.style.color = saldo < 0 ? '#dc2626' : saldo > 0 ? '#1e40af' : '#374151';
}

function ccBan_sugerirDebeHaber() {
  const tipo  = document.getElementById('ccBan-tipo').value;
  const entra = ['Depósito','Transferencia Entrada','Crédito'];
  const sale  = ['Extracción','Transferencia Salida','Débito Automático','Cheque'];
  if (entra.includes(tipo)) {
    document.getElementById('ccBan-haber').value = '0';
    document.getElementById('ccBan-debe').focus();
  } else if (sale.includes(tipo)) {
    document.getElementById('ccBan-debe').value = '0';
    document.getElementById('ccBan-haber').focus();
  }
}

function ccBan_abrirFormMov() {
  document.getElementById('ccBan-form-panel').style.display = '';
  document.getElementById('ccBan-debe').value  = '0';
  document.getElementById('ccBan-haber').value = '0';
  document.getElementById('ccBan-comprobante').value = '';
  document.getElementById('ccBan-descripcion').value = '';
  document.getElementById('ccBan-fecha').value = new Date().toISOString().slice(0,10);
  document.getElementById('ccBan-tipo').focus();
}

async function ccBan_guardarMov() {
  if (!ccBan_codActual) return;
  const debe  = parseFloat(document.getElementById('ccBan-debe').value  || 0);
  const haber = parseFloat(document.getElementById('ccBan-haber').value || 0);
  if (debe === 0 && haber === 0) { alert('Ingresá un monto en Debe o Haber.'); return; }
  const datos = {
    cod:         ccBan_codActual,
    fecha:       document.getElementById('ccBan-fecha').value,
    tipo:        document.getElementById('ccBan-tipo').value,
    comprobante: document.getElementById('ccBan-comprobante').value.trim(),
    descripcion: document.getElementById('ccBan-descripcion').value.trim(),
    debe, haber,
  };
  try {
    const r = await fetch('api_cc.php?tipo=bancario&action=agregar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(datos)
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al guardar');
    document.getElementById('ccBan-form-panel').style.display = 'none';
    await ccBan_cargarMovimientos();
  } catch(e) { alert('Error: ' + e.message); }
}

async function ccBan_eliminarMov(id) {
  if (!confirm('¿Eliminar este movimiento? Se recalcularán los saldos posteriores.')) return;
  try {
    const r = await fetch('api_cc.php?tipo=bancario&action=eliminar', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({id})
    });
    const d = await r.json();
    if (!r.ok || d.error) throw new Error(d.message || 'Error al eliminar');
    await ccBan_cargarMovimientos();
  } catch(e) { alert('Error: ' + e.message); }
}

function ccBan_limpiarTabla() {
  ccBan_movimientos = [];
  ccBan_codActual   = '';
  ccBan_renderTabla();
  const lbl = document.getElementById('ccBan-saldo-lbl');
  if (lbl) { lbl.textContent = '$ 0,00'; lbl.style.color = '#374151'; }
}

function ccBan_renderTabla() {
  const tbody = document.querySelector('#tabla-ccBan tbody');
  if (!tbody) return;
  const q   = (document.getElementById('ccBan-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  tbody.innerHTML = '';
  ccBan_movimientos.forEach(m => {
    const str = `${m.fecha} ${m.tipo} ${m.comprobante} ${m.descripcion}`.toLowerCase();
    if (q && !str.includes(q)) return;
    const saldo = parseFloat(m.saldo);
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${m.fecha || ''}</td>
      <td>${m.tipo || ''}</td>
      <td>${m.comprobante || ''}</td>
      <td>${m.descripcion || ''}</td>
      <td style="text-align:right;color:#16a34a;">${parseFloat(m.debe||0) > 0 ? fmt(m.debe) : ''}</td>
      <td style="text-align:right;color:#dc2626;">${parseFloat(m.haber||0) > 0 ? fmt(m.haber) : ''}</td>
      <td style="text-align:right;font-weight:600;color:${saldo<0?'#dc2626':saldo>0?'#1e40af':'#374151'}">
        ${fmt(saldo)}
      </td>
      <td style="text-align:center;">
        <button class="btn-mini ccBan-del" data-id="${m.id}"
          style="background:#fee2e2;color:#dc2626;border-color:#fca5a5;">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </td>
    `;
    tr.querySelector('.ccBan-del').onclick = e => {
      e.stopPropagation();
      ccBan_eliminarMov(parseInt(e.currentTarget.dataset.id));
    };
    tbody.appendChild(tr);
  });
}
