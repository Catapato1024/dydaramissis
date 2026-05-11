<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function cc_db() {
    $cfg = @parse_ini_file('config.cfg', true);
    if ($cfg === false) { $host='localhost'; $db='MasterDD'; $u='root'; $p='4491'; }
    else { $s=$cfg['database']??$cfg; $host=$s['host']??'localhost'; $db=$s['dbname']??'MasterDD'; $u=$s['user']??'root'; $p=$s['password']??'4491'; }
    return new PDO("mysql:host={$host};dbname={$db};charset=utf8mb4", $u, $p, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

try {
    $pdo  = cc_db();
    $tipo = $_GET['tipo'] ?? 'clientes';

    $map = [
        'clientes'    => ['tabla' => 'cc_clientes',    'col' => 'cliente_cod'],
        'proveedores' => ['tabla' => 'cc_proveedores', 'col' => 'proveedor_cod'],
        'bancario'    => ['tabla' => 'cc_bancario',    'col' => 'cuenta_cod'],
    ];
    if (!isset($map[$tipo])) { http_response_code(400); echo json_encode(['error'=>'Tipo inválido']); exit; }

    $tabla = $map[$tipo]['tabla'];
    $col   = $map[$tipo]['col'];

    // ── Crear tablas base ──────────────────────────────────────────
    $pdo->exec("CREATE TABLE IF NOT EXISTS cc_clientes (
        id           INT AUTO_INCREMENT PRIMARY KEY,
        fecha        DATE          NOT NULL,
        cliente_cod  VARCHAR(25)   NOT NULL,
        tipo         VARCHAR(30)   DEFAULT '',
        moneda       VARCHAR(25)   DEFAULT '2',
        cotizacion   DECIMAL(14,6) DEFAULT 1.000000,
        comprobante  VARCHAR(30)   DEFAULT '',
        descripcion  VARCHAR(100)  DEFAULT '',
        debe         DECIMAL(14,2) DEFAULT 0,
        haber        DECIMAL(14,2) DEFAULT 0,
        debe_ars     DECIMAL(14,2) DEFAULT 0,
        haber_ars    DECIMAL(14,2) DEFAULT 0,
        saldo        DECIMAL(14,2) DEFAULT 0,
        created_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
        INDEX(cliente_cod)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cc_proveedores (
        id              INT AUTO_INCREMENT PRIMARY KEY,
        fecha           DATE          NOT NULL,
        proveedor_cod   VARCHAR(25)   NOT NULL,
        tipo            VARCHAR(30)   DEFAULT '',
        moneda          VARCHAR(25)   DEFAULT '2',
        cotizacion      DECIMAL(14,6) DEFAULT 1.000000,
        comprobante     VARCHAR(30)   DEFAULT '',
        descripcion     VARCHAR(100)  DEFAULT '',
        debe            DECIMAL(14,2) DEFAULT 0,
        haber           DECIMAL(14,2) DEFAULT 0,
        debe_ars        DECIMAL(14,2) DEFAULT 0,
        haber_ars       DECIMAL(14,2) DEFAULT 0,
        saldo           DECIMAL(14,2) DEFAULT 0,
        created_at      TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
        INDEX(proveedor_cod)
    )");
    $pdo->exec("CREATE TABLE IF NOT EXISTS cc_bancario (
        id           INT AUTO_INCREMENT PRIMARY KEY,
        fecha        DATE          NOT NULL,
        cuenta_cod   VARCHAR(10)   NOT NULL,
        tipo         VARCHAR(30)   DEFAULT '',
        descripcion  VARCHAR(100)  DEFAULT '',
        comprobante  VARCHAR(30)   DEFAULT '',
        debe         DECIMAL(14,2) DEFAULT 0,
        haber        DECIMAL(14,2) DEFAULT 0,
        saldo        DECIMAL(14,2) DEFAULT 0,
        created_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
        INDEX(cuenta_cod)
    )");

    // ── Historial de cotizaciones (snapshot por fecha) ─────────────
    $pdo->exec("CREATE TABLE IF NOT EXISTS cotizaciones_historial (
        fecha      DATE         NOT NULL,
        moneda     VARCHAR(25)  NOT NULL,
        cotizacion DECIMAL(14,6) NOT NULL DEFAULT 1,
        PRIMARY KEY (fecha, moneda)
    )");

    // ── Migraciones: ampliar columnas de código si son VARCHAR(10) ──
    $r = $pdo->query("SHOW COLUMNS FROM cc_clientes LIKE 'cliente_cod'")->fetch();
    if ($r && strpos($r['Type'], 'varchar(10)') !== false)
        $pdo->exec("ALTER TABLE cc_clientes MODIFY cliente_cod VARCHAR(25) NOT NULL");
    $r = $pdo->query("SHOW COLUMNS FROM cc_proveedores LIKE 'proveedor_cod'")->fetch();
    if ($r && strpos($r['Type'], 'varchar(10)') !== false)
        $pdo->exec("ALTER TABLE cc_proveedores MODIFY proveedor_cod VARCHAR(25) NOT NULL");

    // ── Migraciones: agregar columnas multimoneda si no existen ────
    foreach (['cc_clientes', 'cc_proveedores'] as $tbl) {
        $cols = array_column($pdo->query("SHOW COLUMNS FROM `{$tbl}`")->fetchAll(), 'Field');
        if (!in_array('moneda',     $cols)) $pdo->exec("ALTER TABLE `{$tbl}` ADD COLUMN moneda     VARCHAR(25)   DEFAULT '2'        AFTER tipo");
        if (!in_array('cotizacion', $cols)) $pdo->exec("ALTER TABLE `{$tbl}` ADD COLUMN cotizacion DECIMAL(14,6) DEFAULT 1.000000   AFTER moneda");
        if (!in_array('debe_ars',   $cols)) $pdo->exec("ALTER TABLE `{$tbl}` ADD COLUMN debe_ars   DECIMAL(14,2) DEFAULT 0          AFTER haber");
        if (!in_array('haber_ars',  $cols)) $pdo->exec("ALTER TABLE `{$tbl}` ADD COLUMN haber_ars  DECIMAL(14,2) DEFAULT 0          AFTER debe_ars");
    }

    $action = $_GET['action'] ?? 'listar';

    switch ($action) {

        case 'listar':
            $cod = trim($_GET['cod'] ?? '');
            if ($cod === '') { echo json_encode([]); break; }
            $stmt = $pdo->prepare("SELECT * FROM {$tabla} WHERE {$col} = ? ORDER BY fecha ASC, id ASC");
            $stmt->execute([$cod]);
            echo json_encode($stmt->fetchAll());
            break;

        case 'saldo':
            $cod = trim($_GET['cod'] ?? '');
            if ($cod === '') { echo json_encode(['saldo' => 0]); break; }
            $stmt = $pdo->prepare("SELECT saldo FROM {$tabla} WHERE {$col} = ? ORDER BY fecha DESC, id DESC LIMIT 1");
            $stmt->execute([$cod]);
            $row   = $stmt->fetch();
            $saldo = $row ? (float)$row['saldo'] : 0;
            if ($tipo === 'bancario' && !$row) {
                $s2 = $pdo->prepare("SELECT Saldo_Inicial FROM cuentas_bancarias WHERE Codigo=?");
                $s2->execute([$cod]);
                $r2    = $s2->fetch();
                $saldo = $r2 ? (float)$r2['Saldo_Inicial'] : 0;
            }
            echo json_encode(['saldo' => $saldo]);
            break;

        // ── Cotizaciones para una fecha (con fallback a monedas actuales) ──
        case 'cotizaciones':
            $fecha = trim($_GET['fecha'] ?? date('Y-m-d'));
            $hist  = $pdo->prepare("SELECT moneda, cotizacion FROM cotizaciones_historial WHERE fecha = ?");
            $hist->execute([$fecha]);
            $rows  = $hist->fetchAll();
            if (empty($rows)) {
                $rows = $pdo->query("SELECT Moneda AS moneda, Cotizacion AS cotizacion FROM monedas")->fetchAll();
            }
            // Incluir descripcion
            $descs = [];
            foreach ($pdo->query("SELECT Moneda, Descripcion FROM monedas")->fetchAll() as $m)
                $descs[$m['Moneda']] = $m['Descripcion'];
            foreach ($rows as &$r) $r['descripcion'] = $descs[$r['moneda']] ?? $r['moneda'];
            unset($r);
            echo json_encode($rows);
            break;

        case 'agregar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['cod'] ?? '');
            if ($cod === '') throw new Exception('Código de entidad obligatorio');

            $fecha  = $d['fecha'] ?? date('Y-m-d');
            $debe   = round((float)($d['debe']  ?? 0), 2);
            $haber  = round((float)($d['haber'] ?? 0), 2);

            // Moneda y cotización (solo para clientes/proveedores)
            $moneda     = trim($d['moneda']     ?? '2');
            $cotizacion = (float)($d['cotizacion'] ?? 0);

            if ($tipo !== 'bancario') {
                // Si no viene cotizacion, buscarla
                if ($cotizacion <= 0) {
                    $sc = $pdo->prepare("SELECT Cotizacion FROM monedas WHERE Moneda = ?");
                    $sc->execute([$moneda]);
                    $rc = $sc->fetch();
                    $cotizacion = $rc ? (float)$rc['Cotizacion'] : 1;
                }

                // Snapshot de TODAS las cotizaciones para esta fecha (si no existe aún)
                $chkHist = $pdo->prepare("SELECT COUNT(*) FROM cotizaciones_historial WHERE fecha = ?");
                $chkHist->execute([$fecha]);
                if ((int)$chkHist->fetchColumn() === 0) {
                    $insH = $pdo->prepare("INSERT IGNORE INTO cotizaciones_historial (fecha, moneda, cotizacion) VALUES (?, ?, ?)");
                    foreach ($pdo->query("SELECT Moneda, Cotizacion FROM monedas")->fetchAll() as $m)
                        $insH->execute([$fecha, $m['Moneda'], $m['Cotizacion']]);
                }
            } else {
                $cotizacion = 1;
            }

            $debe_ars  = round($debe  * $cotizacion, 2);
            $haber_ars = round($haber * $cotizacion, 2);

            // Saldo anterior (siempre en ARS)
            $stmt = $pdo->prepare("SELECT saldo FROM {$tabla} WHERE {$col} = ? ORDER BY fecha DESC, id DESC LIMIT 1");
            $stmt->execute([$cod]);
            $prev = $stmt->fetch();

            if ($prev) {
                $saldo_ant = (float)$prev['saldo'];
            } elseif ($tipo === 'bancario') {
                $s2 = $pdo->prepare("SELECT Saldo_Inicial FROM cuentas_bancarias WHERE Codigo=?");
                $s2->execute([$cod]);
                $r2 = $s2->fetch();
                $saldo_ant = $r2 ? (float)$r2['Saldo_Inicial'] : 0;
            } else {
                $saldo_ant = 0;
            }

            $nuevo_saldo = round($saldo_ant + $debe_ars - $haber_ars, 2);

            if ($tipo !== 'bancario') {
                $ins = $pdo->prepare(
                    "INSERT INTO {$tabla} ({$col}, fecha, tipo, moneda, cotizacion, comprobante, descripcion, debe, haber, debe_ars, haber_ars, saldo)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
                );
                $ins->execute([
                    $cod, $fecha,
                    trim($d['tipo'] ?? ''), $moneda, $cotizacion,
                    trim($d['comprobante'] ?? ''), trim($d['descripcion'] ?? ''),
                    $debe, $haber, $debe_ars, $haber_ars, $nuevo_saldo
                ]);
            } else {
                $ins = $pdo->prepare(
                    "INSERT INTO {$tabla} ({$col}, fecha, tipo, comprobante, descripcion, debe, haber, saldo)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                );
                $ins->execute([
                    $cod, $fecha,
                    trim($d['tipo'] ?? ''),
                    trim($d['comprobante'] ?? ''), trim($d['descripcion'] ?? ''),
                    $debe, $haber, $nuevo_saldo
                ]);
            }

            echo json_encode(['ok' => true, 'saldo' => $nuevo_saldo, 'id' => $pdo->lastInsertId()]);
            break;

        case 'eliminar':
            $d  = json_decode(file_get_contents('php://input'), true);
            $id = intval($d['id'] ?? 0);
            if ($id === 0) throw new Exception('ID inválido');

            $stmt = $pdo->prepare("SELECT * FROM {$tabla} WHERE id=?");
            $stmt->execute([$id]);
            $mov = $stmt->fetch();
            if (!$mov) throw new Exception('Movimiento no encontrado');

            $pdo->prepare("DELETE FROM {$tabla} WHERE id=?")->execute([$id]);

            // Recalcular saldos posteriores usando debe_ars/haber_ars (o debe/haber para bancario)
            $campoD = ($tipo !== 'bancario') ? 'debe_ars' : 'debe';
            $campoH = ($tipo !== 'bancario') ? 'haber_ars' : 'haber';

            $stmt2 = $pdo->prepare("SELECT id, {$campoD} AS d, {$campoH} AS h FROM {$tabla}
                WHERE {$col}=? AND (fecha > ? OR (fecha=? AND id>?)) ORDER BY fecha ASC, id ASC");
            $stmt2->execute([$mov[$col], $mov['fecha'], $mov['fecha'], $id]);
            $siguientes = $stmt2->fetchAll();

            $prev = $pdo->prepare("SELECT saldo FROM {$tabla}
                WHERE {$col}=? AND (fecha < ? OR (fecha=? AND id<?)) ORDER BY fecha DESC, id DESC LIMIT 1");
            $prev->execute([$mov[$col], $mov['fecha'], $mov['fecha'], $id]);
            $prevRow    = $prev->fetch();
            $saldo_base = $prevRow ? (float)$prevRow['saldo']
                        : ($tipo === 'bancario'
                            ? (float)($pdo->prepare("SELECT Saldo_Inicial FROM cuentas_bancarias WHERE Codigo=?")->execute([$mov[$col]]) ? $pdo->query("SELECT Saldo_Inicial FROM cuentas_bancarias WHERE Codigo='".addslashes($mov[$col])."'")->fetchColumn() : 0)
                            : 0);

            $upd = $pdo->prepare("UPDATE {$tabla} SET saldo=? WHERE id=?");
            foreach ($siguientes as $s) {
                $saldo_base = round($saldo_base + (float)$s['d'] - (float)$s['h'], 2);
                $upd->execute([$saldo_base, $s['id']]);
            }

            echo json_encode(['ok' => true]);
            break;

        default:
            http_response_code(400);
            echo json_encode(['error' => 'Acción no válida']);
    }

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => true, 'message' => $e->getMessage()]);
}
