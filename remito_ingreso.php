<?php
// remito_ingreso.php
session_start();

$contador = isset($_GET['contador']) ? (int)$_GET['contador'] : 0;
if ($contador <= 0) { die('<p style="font-family:sans-serif;padding:20px;">Contador inválido.</p>'); }

$loggedIn   = !empty($_SESSION['usuario']);
$loggedUser = $loggedIn ? ($_SESSION['nombre'] ?? $_SESSION['usuario']) : '';

function get_db() {
    $cfg = @parse_ini_file('config.cfg', true);
    if ($cfg === false) {
        $host = 'localhost'; $dbname = 'MasterDD'; $user = 'root'; $pass = '4491';
    } else {
        $db = isset($cfg['database']) ? $cfg['database'] : $cfg;
        $host = $db['host'] ?? 'localhost'; $dbname = $db['dbname'] ?? 'MasterDD';
        $user = $db['user'] ?? 'root'; $pass = $db['password'] ?? '4491';
    }
    return new PDO("mysql:host={$host};dbname={$dbname};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

try {
    $pdo = get_db();
    $stm = $pdo->prepare("
        SELECT ie.*,
            COALESCE(c.Razon_Social, ie.Cliente)       AS Razon_Social,
            COALESCE(c.Telefono,     '')                AS ClienteTelefono,
            COALESCE(c.Domicilio,    '')                AS ClienteDomicilio,
            COALESCE(te.Descripcion, ie.Tipo_de_Equipo) AS TipoDesc,
            COALESCE(m.Marca,        ie.Marca)           AS MarcaDesc
        FROM Ingreso_de_Equipos ie
        LEFT JOIN clientes         c  ON c.Codigo_Unico = ie.Cliente
        LEFT JOIN tipos_de_equipos te ON te.Codigo      = ie.Tipo_de_Equipo
        LEFT JOIN marcas           m  ON m.Codigo       = ie.Marca
        WHERE ie.Contador = :c LIMIT 1
    ");
    $stm->execute([':c' => $contador]);
    $r = $stm->fetch();
    if (!$r) { die('<p style="font-family:sans-serif;padding:20px;">Ingreso no encontrado.</p>'); }
} catch (Throwable $e) {
    die('<p style="font-family:sans-serif;padding:20px;">Error: ' . htmlspecialchars($e->getMessage()) . '</p>');
}

// Guardar cambios si viene POST y está logueado
if ($loggedIn && $_SERVER['REQUEST_METHOD'] === 'POST') {
    try {
        $upd = $pdo->prepare("
            UPDATE Ingreso_de_Equipos
            SET Tecnico=:tec, Falla_detectada=:fd, Obsebaciones=:obs,
                Presupuesto=:pre, Importe=:imp
            WHERE Contador=:cnt
        ");
        $upd->execute([
            ':tec' => trim($_POST['Tecnico']         ?? ''),
            ':fd'  => trim($_POST['Falla_detectada'] ?? ''),
            ':obs' => trim($_POST['Obsebaciones']    ?? ''),
            ':pre' => floatval($_POST['Presupuesto'] ?? 0),
            ':imp' => floatval($_POST['Importe']     ?? 0),
            ':cnt' => $contador,
        ]);
        $stm->execute([':c' => $contador]);
        $r = $stm->fetch();
    } catch (Throwable $e) { /* silencioso */ }
}

function e($v) { return htmlspecialchars((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8'); }

$numContador = str_pad((int)$r['Contador'], 15, '0', STR_PAD_LEFT);
$numAciento  = str_pad((int)$r['Aciento'],  15, '0', STR_PAD_LEFT);
$fecha = $r['Fecha'] ? date('d/m/Y', strtotime($r['Fecha'])) : '';

// Repuestos del ingreso
$stmRep = $pdo->prepare("SELECT * FROM ingreso_repuestos WHERE Contador = :c ORDER BY id");
$stmRep->execute([':c' => $contador]);
$repuestos = $stmRep->fetchAll();

$protocol = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$qrUrl    = $protocol . '://' . $_SERVER['HTTP_HOST']
          . strtok($_SERVER['REQUEST_URI'], '?')
          . '?contador=' . $contador;
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Remito de Ingreso <?= e($numContador) ?></title>
<script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
<style>
@page { size: A4 portrait; margin: 8mm 10mm; }

*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: Arial, Helvetica, sans-serif;
  font-size: 11px;
  color: #000;
  background: #fff;
}

/* ---- BARRA ACCIONES (solo pantalla) ---- */
#barra-acciones {
  background: #1e3a8a;
  color: #fff;
  padding: 8px 16px;
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
#barra-acciones .ba-titulo { font-size: 0.88rem; font-weight: 700; flex: 1; }
#barra-acciones button {
  padding: 5px 14px; border: none; border-radius: 4px;
  font-size: 0.82rem; cursor: pointer; font-weight: 600;
}
.btn-print  { background: #fff; color: #1e3a8a; }
.btn-edit   { background: #f59e0b; color: #000; }
@media print { #barra-acciones { display: none !important; } }

/* ---- PANEL EDICIÓN (solo pantalla, solo logueado) ---- */
#panel-edicion {
  background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 6px;
  padding: 12px 16px; margin: 12px auto; max-width: 794px; display: none;
}
#panel-edicion h3 { font-size: 0.8rem; color: #0369a1; margin-bottom: 8px; font-weight: 700; text-transform: uppercase; }
.ed-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 16px; }
.ed-field { display: flex; flex-direction: column; }
.ed-field label { font-size: 0.7rem; font-weight: 600; color: #475569; margin-bottom: 2px; text-transform: uppercase; }
.ed-field input, .ed-field textarea {
  padding: 4px 7px; border: 1px solid #cbd5e1; border-radius: 4px;
  font-size: 0.83rem; font-family: inherit;
}
.ed-field textarea { resize: vertical; }
.ed-span2 { grid-column: span 2; }
@media print { #panel-edicion { display: none !important; } }

/* ---- BOTÓN IMPRIMIR standalone ---- */
#btn-print-solo {
  display: block; margin: 10px auto; padding: 8px 24px;
  background: #1e3a8a; color: #fff; border: none;
  border-radius: 4px; font-size: 14px; cursor: pointer;
}
@media print { #btn-print-solo { display: none; } }

/* ---- COPIA ---- */
.copia {
  width: 100%;
  border: 1.5px solid #000;
  page-break-inside: avoid;
}

/* Logo */
.enc-logo-img { border-bottom: 1.5px solid #000; line-height: 0; }
.enc-logo-img img { width: 100%; display: block; }

/* Título */
.titulo-row {
  display: flex; align-items: center;
  border-bottom: 1.5px solid #000; padding: 5px 8px;
}
.titulo-row .titulo {
  flex: 1; text-align: center;
  font-size: 15px; font-weight: bold; letter-spacing: 1px;
}
.titulo-row .num-rem {
  border: 1px solid #000; padding: 2px 8px;
  font-size: 10px; font-weight: bold; white-space: nowrap;
}
.titulo-row .num-terminal {
  border: 1px solid #000; padding: 2px 8px;
  font-size: 10px; font-weight: bold; white-space: nowrap;
}

/* Número + Fecha */
.fila-num {
  display: flex; border-bottom: 1px solid #ccc; align-items: center;
}
.fila-num .lbl {
  background: #f0f0f0; border-right: 1px solid #ccc;
  padding: 4px 7px; font-weight: bold; white-space: nowrap;
}
.fila-num .val-aciento { padding: 4px 8px; flex: 1; font-weight: bold; font-size: 12px; }
.fila-num .val-fecha   { border-left: 1px solid #ccc; padding: 4px 10px; font-weight: bold; white-space: nowrap; }

/* Cliente */
.seccion-cliente { border-bottom: 1px solid #ccc; }
.cli-row { display: flex; border-bottom: 1px solid #e8e8e8; align-items: center; }
.cli-row:last-child { border-bottom: none; }
.cli-lbl {
  background: #f0f0f0; border-right: 1px solid #ccc;
  padding: 4px 7px; font-weight: bold; width: 72px;
  flex-shrink: 0; white-space: nowrap;
}
.cli-cod { border-right: 1px solid #ccc; padding: 4px 7px; width: 80px; flex-shrink: 0; font-weight: bold; }
.cli-val { padding: 4px 7px; flex: 1; }

/* Equipo */
.seccion-equipo { padding: 6px 10px 7px; border-bottom: 1px solid #ccc; }
.eq-row { display: flex; margin-bottom: 3px; align-items: baseline; }
.eq-lbl { width: 110px; flex-shrink: 0; font-weight: bold; font-size: 10px; }
.eq-val { flex: 1; }

/* Falla + QR */
.falla-wrap {
  display: flex; align-items: stretch; margin-top: 4px; gap: 0;
}
.falla-lbl {
  width: 110px; flex-shrink: 0; font-weight: bold;
  font-size: 10px; padding-top: 2px;
}
.falla-box {
  flex: 1; border: 1px solid #aaa;
  min-height: 52px; padding: 4px 6px;
  font-size: 10px; line-height: 1.5;
}
.qr-wrap {
  flex-shrink: 0;
  border: 1px solid #aaa; border-left: none;
  padding: 4px;
  display: flex; align-items: center; justify-content: center;
  background: #fff;
}
.qr-wrap canvas, .qr-wrap img { display: block; }

/* Repuestos */
.seccion-repuestos { border-bottom: 1px solid #ccc; padding: 5px 10px 6px; }
.rep-titulo { font-size: 9.5px; font-weight: bold; text-transform: uppercase;
              letter-spacing: .5px; color: #374151; margin-bottom: 4px; }
.rep-tabla { width: 100%; border-collapse: collapse; font-size: 10px; }
.rep-tabla th { background: #f0f0f0; border: 1px solid #ccc; padding: 3px 5px;
                text-align: left; font-size: 9.5px; }
.rep-tabla td { border: 1px solid #ddd; padding: 3px 5px; }
.rep-tabla td.r { text-align: right; }
.rep-total { text-align: right; font-size: 10px; font-weight: bold;
             padding: 4px 5px 0; }

/* Términos */
.terminos {
  padding: 7px 10px;
  font-size: 8.5px; line-height: 1.5;
  border-top: 1px solid #ccc;
}
.terminos p { margin-bottom: 4px; }

/* Separador entre copias */
.separador { border: none; border-top: 2px dashed #888; margin: 5mm 0; }
</style>
</head>
<body>

<!-- BARRA ACCIONES -->
<div id="barra-acciones">
  <span class="ba-titulo">Remito N° <?= e($numContador) ?> — <?= e($r['Razon_Social']) ?></span>
  <?php if ($loggedIn): ?>
    <span style="font-size:.78rem;opacity:.85;">&#x1F512; <?= e($loggedUser) ?></span>
    <button class="btn-edit" onclick="toggleEdicion()">&#9998; Editar</button>
  <?php else: ?>
    <span style="font-size:.78rem;opacity:.75;">Solo vista — iniciá sesión para editar</span>
  <?php endif; ?>
  <button class="btn-print" onclick="window.print()">&#128438; Imprimir / PDF</button>
</div>

<!-- PANEL EDICIÓN -->
<?php if ($loggedIn): ?>
<form method="POST" action="remito_ingreso.php?contador=<?= $contador ?>">
<div id="panel-edicion">
  <h3>&#9998; Editar datos internos</h3>
  <div class="ed-grid">
    <div class="ed-field">
      <label>Técnico asignado</label>
      <input type="text" name="Tecnico" value="<?= e($r['Tecnico'] ?? '') ?>" maxlength="30">
    </div>
    <div class="ed-field">
      <label>Presupuesto $</label>
      <input type="number" name="Presupuesto" value="<?= e($r['Presupuesto'] ?? 0) ?>" step="0.01">
    </div>
    <div class="ed-field">
      <label>Importe cobrado $</label>
      <input type="number" name="Importe" value="<?= e($r['Importe'] ?? 0) ?>" step="0.01">
    </div>
    <div class="ed-field ed-span2">
      <label>Falla detectada</label>
      <textarea name="Falla_detectada" rows="2" maxlength="200"><?= e($r['Falla_detectada'] ?? '') ?></textarea>
    </div>
    <div class="ed-field ed-span2">
      <label>Observaciones internas</label>
      <textarea name="Obsebaciones" rows="2" maxlength="200"><?= e($r['Obsebaciones'] ?? '') ?></textarea>
    </div>
  </div>
  <div style="margin-top:10px;display:flex;gap:8px;">
    <button type="submit" style="padding:6px 18px;background:#16a34a;color:#fff;border:none;border-radius:4px;font-size:.85rem;cursor:pointer;font-weight:700;">&#10003; Guardar</button>
    <button type="button" onclick="toggleEdicion()" style="padding:6px 14px;background:#64748b;color:#fff;border:none;border-radius:4px;font-size:.85rem;cursor:pointer;">Cancelar</button>
  </div>
</div>
</form>
<?php endif; ?>

<?php
function renderCopia($r, $numContador, $numAciento, $fecha, $qrId, $conTerminos, $repuestos) {
    $e = fn($v) => htmlspecialchars((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8');
?>
<div class="copia">

  <div class="enc-logo-img">
    <img src="img/Logodd.jpg" alt="D&amp;D Computers">
  </div>

  <div class="titulo-row">
    <div class="num-terminal">Terminal <?= $e(str_pad((int)$r['Sucursal'], 2, '0', STR_PAD_LEFT)) ?></div>
    <div class="titulo">REMITO DE INGRESO</div>
    <div class="num-rem"><?= $e($numContador) ?></div>
  </div>

  <div class="fila-num">
    <div class="lbl">Numero</div>
    <div class="val-aciento"><?= $e($numAciento) ?></div>
    <div class="val-fecha"><?= $e($fecha) ?></div>
  </div>

  <div class="seccion-cliente">
    <div class="cli-row">
      <div class="cli-lbl">Cliente</div>
      <div class="cli-cod"><?= $e($r['Cliente']) ?></div>
      <div class="cli-val"><?= $e($r['Razon_Social']) ?></div>
    </div>
    <div class="cli-row">
      <div class="cli-lbl">Teléfono</div>
      <div class="cli-val" style="padding-left:7px;"><?= $e($r['ClienteTelefono']) ?></div>
    </div>
    <div class="cli-row">
      <div class="cli-lbl">Domicilio</div>
      <div class="cli-val" style="padding-left:7px;"><?= $e($r['ClienteDomicilio']) ?></div>
    </div>
  </div>

  <div class="seccion-equipo">
    <div class="eq-row"><span class="eq-lbl">Tipo de Equipo</span><span class="eq-val"><?= $e($r['TipoDesc']) ?></span></div>
    <div class="eq-row"><span class="eq-lbl">Marca</span><span class="eq-val"><?= $e($r['MarcaDesc']) ?></span></div>
    <div class="eq-row"><span class="eq-lbl">Modelo</span><span class="eq-val"><?= $e($r['Modelo']) ?></span></div>
    <div class="eq-row"><span class="eq-lbl">N° Serie</span><span class="eq-val"><?= $e($r['Serie']) ?></span></div>
    <div class="eq-row"><span class="eq-lbl">Accesorios</span><span class="eq-val"><?= $e($r['Accesorios']) ?></span></div>
    <div class="falla-wrap">
      <span class="falla-lbl">Falla Reportada</span>
      <div class="falla-box"><?= $e($r['Falla_Reportada']) ?></div>
      <div class="qr-wrap" id="<?= $e($qrId) ?>"></div>
    </div>
  </div>

  <?php if (!empty($repuestos)): ?>
  <div class="seccion-repuestos">
    <div class="rep-titulo">Repuestos / Materiales</div>
    <table class="rep-tabla">
      <thead>
        <tr>
          <th style="width:70px;">Código</th>
          <th>Descripción</th>
          <th style="width:40px;text-align:right;">Cant.</th>
          <th style="width:70px;text-align:right;">Costo</th>
          <th style="width:50px;text-align:right;font-size:8.5px;">En $</th>
          <th style="width:65px;text-align:right;">Subtotal $</th>
        </tr>
      </thead>
      <tbody>
        <?php
        $totalRep = 0;
        foreach ($repuestos as $rep):
            $mon    = $rep['moneda'] ?? 'ARS';
            $cMon   = floatval($rep['costo_moneda'] ?? 0);
            $cPesos = floatval($rep['costo_pesos']  ?? 0);
            $sub    = floatval($rep['cantidad']) * $cPesos;
            $totalRep += $sub;
            $costoLabel = $mon === 'ARS'
                ? '$ ' . number_format($cMon, 2, ',', '.')
                : $mon . ' ' . number_format($cMon, 4, ',', '.');
        ?>
        <tr>
          <td><?= $e($rep['articulo_codigo']) ?></td>
          <td><?= $e($rep['descripcion']) ?></td>
          <td class="r"><?= number_format($rep['cantidad'], 2, ',', '.') ?></td>
          <td class="r"><?= $e($costoLabel) ?></td>
          <td class="r" style="color:#6b7280;font-size:9px;">$ <?= number_format($cPesos, 2, ',', '.') ?></td>
          <td class="r">$ <?= number_format($sub, 2, ',', '.') ?></td>
        </tr>
        <?php endforeach; ?>
      </tbody>
    </table>
    <div class="rep-total">Total costo repuestos: $ <?= number_format($totalRep, 2, ',', '.') ?></div>
  </div>
  <?php endif; ?>

  <?php if ($conTerminos): ?>
  <div class="terminos">
    <p>- Todo aparato dejado en el laboratorio a efectos de ser reparado y/o confeccionar presupuesto, deberá ser retirado dentro de los 90 días a partir de la fecha, reparado o no, caso contrario se considerará abandonado por su dueño, Art 2525 y 2526 del Código Civil, por lo que D&amp;D Computer's dispondrá del aparato como crea conveniente, inclusive venderlo, renunciando el propietario a exigir suma alguna en concepto de compensación y/o indemnización.</p>
    <p>- A partir de los 30 días desde la fecha se generará un cargo por guarda con un valor de cinco pesos ($5,00) por día, el cual deberá ser abonado por el propietario juntamente con el retiro del aparato.</p>
    <p>- Las garantías por reparación de hardware son válidas por 90 días a partir de la fecha de entrega. Las reparaciones por software serán válidas por 3 días a partir de la fecha de entrega.</p>
  </div>
  <?php endif; ?>

</div>
<?php } ?>

<!-- COPIA TALLER -->
<?php renderCopia($r, $numContador, $numAciento, $fecha, 'qr1', true,  $repuestos); ?>

<hr class="separador">

<!-- COPIA CLIENTE -->
<?php renderCopia($r, $numContador, $numAciento, $fecha, 'qr2', false, $repuestos); ?>

<script>
const QR_URL = <?= json_encode($qrUrl) ?>;

function makeQR(id) {
  const el = document.getElementById(id);
  if (!el || typeof QRCode === 'undefined') return;
  new QRCode(el, {
    text:         QR_URL,
    width:        72,
    height:       72,
    colorDark:    '#000000',
    colorLight:   '#ffffff',
    correctLevel: QRCode.CorrectLevel.M
  });
}

makeQR('qr1');
makeQR('qr2');

function toggleEdicion() {
  const p = document.getElementById('panel-edicion');
  if (p) p.style.display = p.style.display === 'none' ? 'block' : 'none';
}
</script>

</body>
</html>
