// listado_comprobantes.js
let lc_todos  = [];
let lc_filtro = '';

function renderListadoVentas(contenedor) {
  lc_filtro = '';

  const tabStyle = active =>
    `padding:5px 16px;border-radius:6px;border:1px solid ${active?'#1e40af':'#d1d5db'};` +
    `background:${active?'#1e40af':'#f8fafc'};color:${active?'#fff':'#374151'};` +
    `font-size:.82rem;cursor:pointer;font-weight:${active?'600':'400'};`;

  contenedor.innerHTML = `
    <div class="card abm-card">
      <div class="abm-header" style="flex-wrap:wrap;gap:8px;">
        <div style="display:flex;gap:6px;align-items:center;">
          <button class="lc-tab" data-td=""         style="${tabStyle(true)} ">Todos</button>
          <button class="lc-tab" data-td="factura"  style="${tabStyle(false)}">Facturas</button>
          <button class="lc-tab" data-td="ncredito" style="${tabStyle(false)}">N. Crédito</button>
          <button class="lc-tab" data-td="recibo"   style="${tabStyle(false)}">Recibos</button>
        </div>
        <input type="text" id="lc-buscar" class="abm-buscar"
          placeholder="Buscar por N°, cliente..." style="width:260px;margin:0;">
      </div>

      <div class="abm-tabla-scroll">
        <table id="lc-tabla" style="min-width:800px;">
          <thead>
            <tr>
              <th style="width:110px;">Comprobante</th>
              <th style="width:70px;text-align:right;">N°</th>
              <th style="width:105px;">Fecha</th>
              <th>Cliente</th>
              <th style="width:120px;text-align:right;">Neto $</th>
              <th style="width:110px;text-align:right;">IVA $</th>
              <th style="width:130px;text-align:right;">Total $</th>
              <th style="width:75px;text-align:center;">Estado</th>
              <th style="width:38px;"></th>
            </tr>
          </thead>
          <tbody id="lc-tbody"></tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('lc-buscar').addEventListener('input', lc_renderTabla);

  document.querySelectorAll('.lc-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      lc_filtro = btn.dataset.td;
      document.querySelectorAll('.lc-tab').forEach(b =>
        b.style.cssText = tabStyle(b.dataset.td === lc_filtro)
      );
      lc_cargar();
    });
  });

  lc_cargar();
}

async function lc_cargar() {
  try {
    const qs = lc_filtro ? `&tipo_doc=${encodeURIComponent(lc_filtro)}` : '';
    const r  = await fetch('api_facturas.php?action=listar' + qs);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    lc_todos = await r.json();
    lc_renderTabla();
  } catch(e) { alert('Error al cargar comprobantes: ' + e.message); }
}

function lc_renderTabla() {
  const tbody = document.getElementById('lc-tbody');
  if (!tbody) return;
  const q   = (document.getElementById('lc-buscar')?.value || '').toLowerCase();
  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});

  const tdCfg = {
    factura:  { label:'Fact.',    bg:'#dbeafe', color:'#1e40af' },
    ncredito: { label:'N. Créd.', bg:'#fef3c7', color:'#b45309' },
    recibo:   { label:'Recibo',   bg:'#dcfce7', color:'#15803d' },
  };

  tbody.innerHTML = '';
  lc_todos.forEach(f => {
    const str = `${f.tipo}${f.numero} ${f.cliente_razon||''} ${f.tipo_doc||''}`.toLowerCase();
    if (q && !str.includes(q)) return;

    const activa = f.estado !== 'anulada';
    const td     = f.tipo_doc || 'factura';
    const cfg    = tdCfg[td] || tdCfg.factura;
    const label  = td === 'factura' ? `${cfg.label} ${f.tipo}` : cfg.label;

    const tr = document.createElement('tr');
    if (!activa) tr.style.opacity = '0.55';
    tr.style.cursor = 'pointer';
    tr.innerHTML = `
      <td>
        <span style="font-size:.75rem;padding:2px 8px;border-radius:10px;font-weight:600;
          background:${cfg.bg};color:${cfg.color};">${label}</span>
      </td>
      <td style="text-align:right;font-weight:600;">${String(f.numero).padStart(5,'0')}</td>
      <td>${f.fecha||''}</td>
      <td>${f.cliente_razon||''}</td>
      <td style="text-align:right;">${fmt(f.neto)}</td>
      <td style="text-align:right;">${fmt(f.iva_monto)}</td>
      <td style="text-align:right;font-weight:600;">${fmt(f.total)}</td>
      <td style="text-align:center;">
        <span style="font-size:.7rem;padding:2px 7px;border-radius:10px;
          background:${activa?'#dcfce7':'#fee2e2'};color:${activa?'#15803d':'#dc2626'};">
          ${activa?'Activa':'Anulada'}
        </span>
      </td>
      <td>
        <button class="btn-mini" title="Abrir" style="background:#eff6ff;color:#1e40af;border-color:#bfdbfe;">
          <i class="fa-solid fa-folder-open"></i>
        </button>
      </td>
    `;
    const abrir = () => lc_abrirComprobante(f.id);
    tr.querySelector('.btn-mini').onclick = e => { e.stopPropagation(); abrir(); };
    tr.ondblclick = abrir;
    tbody.appendChild(tr);
  });

  if (!tbody.children.length) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#94a3b8;padding:28px;">
      Sin comprobantes</td></tr>`;
  }
}

async function lc_abrirComprobante(id) {
  let f;
  try {
    const r = await fetch('api_facturas.php?action=obtener&id=' + id);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    f = await r.json();
    if (f.error) throw new Error(f.error);
  } catch(e) { alert('Error al cargar comprobante: ' + e.message); return; }

  const fmt = v => parseFloat(v||0).toLocaleString('es-AR', {minimumFractionDigits:2});
  const tdCfg = {
    factura:  { label:'Factura',   bg:'#dbeafe', color:'#1e40af' },
    ncredito: { label:'N. Créd.',  bg:'#fef3c7', color:'#b45309' },
    recibo:   { label:'Recibo',    bg:'#dcfce7', color:'#15803d' },
  };
  const cfg   = tdCfg[f.tipo_doc] || tdCfg.factura;
  const label = f.tipo_doc === 'factura' ? `Fact. ${f.tipo}` : cfg.label;
  const activa = f.estado !== 'anulada';

  const itemsHtml = (f.items || []).map(it => `
    <tr>
      <td style="padding:5px 8px;font-size:.82rem;">${it.codigo||''}</td>
      <td style="padding:5px 8px;font-size:.82rem;">${it.descripcion||''}</td>
      <td style="padding:5px 8px;text-align:right;font-size:.82rem;">${fmt(it.cantidad)}</td>
      <td style="padding:5px 8px;text-align:right;font-size:.82rem;">${fmt(it.precio_unitario)}</td>
      <td style="padding:5px 8px;text-align:right;font-size:.82rem;">${it.descuento_pct>0?it.descuento_pct+'%':''}</td>
      <td style="padding:5px 8px;text-align:right;font-size:.82rem;font-weight:600;">${fmt(it.subtotal)}</td>
    </tr>`).join('');

  const pagosHtml = (f.pagos || []).map(p => `
    <tr>
      <td style="padding:4px 8px;font-size:.82rem;">${p.forma_pago||''}</td>
      <td style="padding:4px 8px;text-align:right;font-size:.82rem;font-weight:600;">$ ${fmt(p.monto)}</td>
    </tr>`).join('');

  const overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:16px;';
  overlay.innerHTML = `
    <div style="background:#fff;border-radius:12px;max-width:760px;width:100%;max-height:90vh;overflow-y:auto;box-shadow:0 8px 32px rgba(0,0,0,.25);">
      <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid #e5e7eb;">
        <div style="display:flex;align-items:center;gap:12px;">
          <span style="font-size:.8rem;padding:3px 12px;border-radius:12px;font-weight:700;background:${cfg.bg};color:${cfg.color};">${label}</span>
          <span style="font-size:1.1rem;font-weight:700;color:#1e293b;">N° ${String(f.numero).padStart(5,'0')}</span>
          <span style="font-size:.85rem;color:#64748b;">${f.fecha||''}</span>
          <span style="font-size:.72rem;padding:2px 8px;border-radius:10px;background:${activa?'#dcfce7':'#fee2e2'};color:${activa?'#15803d':'#dc2626'};">
            ${activa?'Activa':'Anulada'}
          </span>
        </div>
        <button id="lc-modal-cerrar" style="background:none;border:none;font-size:1.4rem;cursor:pointer;color:#64748b;line-height:1;padding:4px 8px;">&times;</button>
      </div>

      <div style="padding:16px 20px;display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;border-bottom:1px solid #e5e7eb;">
        <div><span style="font-size:.72rem;color:#94a3b8;text-transform:uppercase;">Cliente</span>
          <div style="font-weight:600;font-size:.9rem;">${f.cliente_razon||'—'}</div></div>
        <div><span style="font-size:.72rem;color:#94a3b8;text-transform:uppercase;">CUIT</span>
          <div style="font-size:.88rem;">${f.cliente_cuit||'—'}</div></div>
        <div><span style="font-size:.72rem;color:#94a3b8;text-transform:uppercase;">Cond. IVA</span>
          <div style="font-size:.88rem;">${f.cliente_iva||'—'}</div></div>
        <div><span style="font-size:.72rem;color:#94a3b8;text-transform:uppercase;">Cond. Pago</span>
          <div style="font-size:.88rem;">${f.condicion_pago||'—'}</div></div>
        ${f.cliente_dir ? `<div style="grid-column:1/-1;"><span style="font-size:.72rem;color:#94a3b8;text-transform:uppercase;">Dirección</span>
          <div style="font-size:.88rem;">${f.cliente_dir}</div></div>` : ''}
      </div>

      <div style="padding:16px 20px;border-bottom:1px solid #e5e7eb;">
        <div style="font-size:.75rem;font-weight:600;color:#64748b;text-transform:uppercase;margin-bottom:8px;">Artículos</div>
        <table style="width:100%;border-collapse:collapse;">
          <thead>
            <tr style="background:#f8fafc;">
              <th style="padding:5px 8px;text-align:left;font-size:.75rem;color:#64748b;font-weight:600;">Código</th>
              <th style="padding:5px 8px;text-align:left;font-size:.75rem;color:#64748b;font-weight:600;">Descripción</th>
              <th style="padding:5px 8px;text-align:right;font-size:.75rem;color:#64748b;font-weight:600;">Cant.</th>
              <th style="padding:5px 8px;text-align:right;font-size:.75rem;color:#64748b;font-weight:600;">P. Unit.</th>
              <th style="padding:5px 8px;text-align:right;font-size:.75rem;color:#64748b;font-weight:600;">Desc.</th>
              <th style="padding:5px 8px;text-align:right;font-size:.75rem;color:#64748b;font-weight:600;">Subtotal</th>
            </tr>
          </thead>
          <tbody>${itemsHtml || '<tr><td colspan="6" style="text-align:center;padding:12px;color:#94a3b8;font-size:.82rem;">Sin ítems</td></tr>'}</tbody>
        </table>
      </div>

      <div style="padding:12px 20px;display:flex;justify-content:flex-end;gap:24px;border-bottom:1px solid #e5e7eb;background:#f8fafc;">
        <span style="font-size:.85rem;color:#64748b;">Neto: <strong>$ ${fmt(f.neto)}</strong></span>
        <span style="font-size:.85rem;color:#64748b;">IVA (${f.iva_pct||21}%): <strong>$ ${fmt(f.iva_monto)}</strong></span>
        <span style="font-size:1rem;color:#1e293b;font-weight:700;">Total: $ ${fmt(f.total)}</span>
      </div>

      ${pagosHtml ? `
      <div style="padding:12px 20px;">
        <div style="font-size:.75rem;font-weight:600;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Formas de Pago</div>
        <table style="width:300px;border-collapse:collapse;">
          <tbody>${pagosHtml}</tbody>
        </table>
      </div>` : ''}

      ${f.observacion ? `<div style="padding:8px 20px 16px;font-size:.82rem;color:#64748b;"><strong>Obs:</strong> ${f.observacion}</div>` : ''}
    </div>
  `;

  const cerrar = () => document.body.removeChild(overlay);
  overlay.addEventListener('click', e => { if (e.target === overlay) cerrar(); });
  overlay.querySelector('#lc-modal-cerrar').addEventListener('click', cerrar);
  document.body.appendChild(overlay);
}
