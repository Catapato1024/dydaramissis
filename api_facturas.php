<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

try {
$pdo = new PDO('mysql:host=localhost;dbname=MasterDD;charset=utf8mb4', 'root', '4491', [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

// Crear tablas si no existen
$pdo->exec("CREATE TABLE IF NOT EXISTS facturas (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    tipo            CHAR(1)       NOT NULL DEFAULT 'B',
    numero          INT           NOT NULL DEFAULT 1,
    fecha           DATE          NOT NULL,
    cliente_codigo  VARCHAR(25)   DEFAULT '',
    cliente_razon   VARCHAR(70)   DEFAULT '',
    cliente_cuit    VARCHAR(20)   DEFAULT '',
    cliente_iva     VARCHAR(30)   DEFAULT '',
    cliente_dir     VARCHAR(100)  DEFAULT '',
    condicion_pago  VARCHAR(30)   DEFAULT '',
    neto            DECIMAL(14,2) DEFAULT 0,
    iva_pct         DECIMAL(5,2)  DEFAULT 21,
    iva_monto       DECIMAL(14,2) DEFAULT 0,
    total           DECIMAL(14,2) DEFAULT 0,
    observacion     VARCHAR(200)  DEFAULT '',
    estado          VARCHAR(20)   DEFAULT 'activa',
    terminal        INT           DEFAULT 1,
    usuario         VARCHAR(30)   DEFAULT '',
    created_at      TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
)");

$pdo->exec("CREATE TABLE IF NOT EXISTS facturas_pagos (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    factura_id  INT           NOT NULL,
    forma_pago  VARCHAR(60)   DEFAULT '',
    monto       DECIMAL(14,2) DEFAULT 0,
    FOREIGN KEY (factura_id) REFERENCES facturas(id) ON DELETE CASCADE
)");

$pdo->exec("CREATE TABLE IF NOT EXISTS facturas_items (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    factura_id       INT           NOT NULL,
    codigo           VARCHAR(25)   DEFAULT '',
    descripcion      VARCHAR(70)   DEFAULT '',
    cantidad         DECIMAL(10,2) DEFAULT 1,
    precio_unitario  DECIMAL(14,2) DEFAULT 0,
    descuento_pct    DECIMAL(5,2)  DEFAULT 0,
    impuesto_pct     DECIMAL(5,2)  DEFAULT 0,
    subtotal         DECIMAL(14,2) DEFAULT 0,
    FOREIGN KEY (factura_id) REFERENCES facturas(id) ON DELETE CASCADE
)");

// Migrar: agregar impuesto_pct si la tabla ya existía sin esa columna
$cols = $pdo->query("SHOW COLUMNS FROM facturas_items LIKE 'impuesto_pct'")->fetchAll();
if (empty($cols)) {
    $pdo->exec("ALTER TABLE facturas_items ADD COLUMN impuesto_pct DECIMAL(5,2) DEFAULT 0 AFTER descuento_pct");
}
// Migrar: agregar tipo_doc (factura / ncredito / recibo)
$cols2 = $pdo->query("SHOW COLUMNS FROM facturas LIKE 'tipo_doc'")->fetchAll();
if (empty($cols2)) {
    $pdo->exec("ALTER TABLE facturas ADD COLUMN tipo_doc VARCHAR(15) NOT NULL DEFAULT 'factura' AFTER id");
}
// Migrar: ampliar cliente_codigo a VARCHAR(25)
$colCod = $pdo->query("SHOW COLUMNS FROM facturas LIKE 'cliente_codigo'")->fetch();
if ($colCod && stripos($colCod['Type'], 'varchar(10)') !== false) {
    $pdo->exec("ALTER TABLE facturas MODIFY COLUMN cliente_codigo VARCHAR(25) DEFAULT ''");
}

$action = $_GET['action'] ?? '';

switch ($action) {

    case 'listar':
        $td = trim($_GET['tipo_doc'] ?? '');
        if ($td) {
            $stmt = $pdo->prepare(
                "SELECT id, tipo_doc, tipo, numero, fecha, cliente_codigo, cliente_razon,
                        neto, iva_monto, total, estado
                 FROM facturas WHERE tipo_doc = ? ORDER BY fecha DESC, id DESC"
            );
            $stmt->execute([$td]);
        } else {
            $stmt = $pdo->query(
                "SELECT id, tipo_doc, tipo, numero, fecha, cliente_codigo, cliente_razon,
                        neto, iva_monto, total, estado
                 FROM facturas ORDER BY fecha DESC, id DESC"
            );
        }
        echo json_encode($stmt->fetchAll());
        break;

    case 'obtener':
        $id = intval($_GET['id'] ?? 0);
        $stmt = $pdo->prepare("SELECT * FROM facturas WHERE id = ?");
        $stmt->execute([$id]);
        $f = $stmt->fetch();
        if (!$f) { http_response_code(404); echo json_encode(['error' => 'No encontrada']); break; }
        $stmt2 = $pdo->prepare("SELECT * FROM facturas_items WHERE factura_id = ? ORDER BY id");
        $stmt2->execute([$id]);
        $f['items'] = $stmt2->fetchAll();
        $stmt3 = $pdo->prepare("SELECT forma_pago, monto FROM facturas_pagos WHERE factura_id = ? ORDER BY id");
        $stmt3->execute([$id]);
        $f['pagos'] = $stmt3->fetchAll();
        echo json_encode($f);
        break;

    case 'siguiente_numero':
        $tipo     = strtoupper(trim($_GET['tipo']     ?? 'B'));
        $tipo_doc = trim($_GET['tipo_doc'] ?? 'factura');
        $stmt = $pdo->prepare("SELECT COALESCE(MAX(numero),0)+1 AS siguiente FROM facturas WHERE tipo = ? AND tipo_doc = ?");
        $stmt->execute([$tipo, $tipo_doc]);
        echo json_encode($stmt->fetch());
        break;

    case 'guardar':
        $d = json_decode(file_get_contents('php://input'), true);
        $tipo_doc = trim($d['tipo_doc'] ?? 'factura');
        $tipo  = strtoupper(trim($d['tipo']  ?? 'B'));
        $fecha = $d['fecha'] ?? date('Y-m-d');
        $neto  = round(floatval($d['neto']     ?? 0), 2);
        $ipct  = round(floatval($d['iva_pct']  ?? 21), 2);
        $imon  = round(floatval($d['iva_monto']?? 0), 2);
        $tot   = round(floatval($d['total']    ?? 0), 2);
        $items = $d['items'] ?? [];

        if (!empty($d['id'])) {
            $id = intval($d['id']);
            $pdo->prepare(
                "UPDATE facturas SET tipo_doc=?,tipo=?,fecha=?,cliente_codigo=?,cliente_razon=?,
                 cliente_cuit=?,cliente_iva=?,cliente_dir=?,condicion_pago=?,
                 neto=?,iva_pct=?,iva_monto=?,total=?,observacion=?,estado=? WHERE id=?"
            )->execute([
                $tipo_doc,$tipo,$fecha,
                $d['cliente_codigo']??'',$d['cliente_razon']??'',
                $d['cliente_cuit']??'',$d['cliente_iva']??'',$d['cliente_dir']??'',
                $d['condicion_pago']??'',
                $neto,$ipct,$imon,$tot,
                $d['observacion']??'',$d['estado']??'activa',
                $id
            ]);
            $pdo->prepare("DELETE FROM facturas_items WHERE factura_id=?")->execute([$id]);
        } else {
            $stmt = $pdo->prepare("SELECT COALESCE(MAX(numero),0)+1 AS sig FROM facturas WHERE tipo=? AND tipo_doc=?");
            $stmt->execute([$tipo, $tipo_doc]);
            $numero = intval($stmt->fetch()['sig']);
            $pdo->prepare(
                "INSERT INTO facturas (tipo_doc,tipo,numero,fecha,cliente_codigo,cliente_razon,
                 cliente_cuit,cliente_iva,cliente_dir,condicion_pago,
                 neto,iva_pct,iva_monto,total,observacion,estado)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
            )->execute([
                $tipo_doc,$tipo,$numero,$fecha,
                $d['cliente_codigo']??'',$d['cliente_razon']??'',
                $d['cliente_cuit']??'',$d['cliente_iva']??'',$d['cliente_dir']??'',
                $d['condicion_pago']??'',
                $neto,$ipct,$imon,$tot,
                $d['observacion']??'','activa'
            ]);
            $id = $pdo->lastInsertId();
        }

        $ins = $pdo->prepare(
            "INSERT INTO facturas_items (factura_id,codigo,descripcion,cantidad,precio_unitario,descuento_pct,impuesto_pct,subtotal)
             VALUES (?,?,?,?,?,?,?,?)"
        );
        foreach ($items as $it) {
            $cant = floatval($it['cantidad']        ?? 1);
            $pu   = floatval($it['precio_unitario'] ?? 0);
            $dp   = floatval($it['descuento_pct']   ?? 0);
            $ivap = floatval($it['impuesto_pct']    ?? 0);
            $sub  = round($cant * $pu * (1 - $dp/100), 2);
            $ins->execute([$id, $it['codigo']??'', $it['descripcion']??'', $cant, $pu, $dp, $ivap, $sub]);
        }

        $pdo->prepare("DELETE FROM facturas_pagos WHERE factura_id=?")->execute([$id]);
        $insPago = $pdo->prepare("INSERT INTO facturas_pagos (factura_id,forma_pago,monto) VALUES (?,?,?)");
        foreach ($d['pagos'] ?? [] as $p) {
            $fp = trim($p['forma_pago'] ?? '');
            $mp = round(floatval($p['monto'] ?? 0), 2);
            if ($fp !== '') $insPago->execute([$id, $fp, $mp]);
        }

        // Descontar stock y calcular costos (solo facturas nuevas)
        $alertas_stock = [];
        $costo_ars     = 0;
        $costo_usd     = 0;
        if (empty($d['id']) && $tipo_doc === 'factura') {
            try {
                $updStk = $pdo->prepare("UPDATE articulos SET Stock = Stock - ? WHERE Codigo_Unico = ?");
                $chkStk = $pdo->prepare("SELECT Descripcion, Stock, Stock_Minimo, Costo, Moneda_Costo FROM articulos WHERE Codigo_Unico = ?");
                foreach ($items as $it) {
                    $cod  = trim($it['codigo'] ?? '');
                    if ($cod === '') continue;
                    $cant = floatval($it['cantidad'] ?? 1);
                    $updStk->execute([$cant, $cod]);
                    $chkStk->execute([$cod]);
                    $row = $chkStk->fetch();
                    if ($row) {
                        // Acumular costo en la moneda del artículo
                        $costoUnit = floatval($row['Costo']);
                        if (strtoupper(trim($row['Moneda_Costo'])) === 'USD') {
                            $costo_usd += round($cant * $costoUnit, 2);
                        } else {
                            $costo_ars += round($cant * $costoUnit, 2);
                        }
                        // Alertas de stock
                        $stk  = floatval($row['Stock']);
                        $stkm = floatval($row['Stock_Minimo']);
                        if ($stk < 0) {
                            $alertas_stock[] = ['codigo' => $cod, 'descripcion' => $row['Descripcion'],
                                                'stock' => $stk, 'stock_minimo' => $stkm, 'tipo' => 'negativo'];
                        } elseif ($stk < $stkm) {
                            $alertas_stock[] = ['codigo' => $cod, 'descripcion' => $row['Descripcion'],
                                                'stock' => $stk, 'stock_minimo' => $stkm, 'tipo' => 'minimo'];
                        }
                    }
                }
            } catch (Throwable $eStk) {
                // Si la tabla articulos no existe aún, no bloqueamos el guardado
            }
        }

        // Entregar remitos de taller incluidos en la factura
        $contadores_ingreso = array_filter(array_map('intval', $d['contadores_ingreso'] ?? []));
        if (!empty($contadores_ingreso) && empty($d['id'])) {
            try {
                $ph = implode(',', array_fill(0, count($contadores_ingreso), '?'));
                // Cambiar estado a entregado
                $pdo->prepare("UPDATE Ingreso_de_Equipos SET Estado = 'entregado' WHERE Contador IN ($ph)")
                    ->execute($contadores_ingreso);
                // Descontar Stock_Pendiente por cada repuesto
                $reps = $pdo->prepare(
                    "SELECT articulo_codigo, cantidad FROM ingreso_repuestos WHERE Contador IN ($ph)"
                );
                $reps->execute($contadores_ingreso);
                $updPend = $pdo->prepare(
                    "UPDATE articulos SET Stock_Pendiente = GREATEST(0, Stock_Pendiente - ?) WHERE Codigo_Unico = ?"
                );
                foreach ($reps->fetchAll() as $rr) {
                    if ($rr['articulo_codigo'] !== '') {
                        $updPend->execute([$rr['cantidad'], $rr['articulo_codigo']]);
                    }
                }
            } catch (Throwable $eTaller) {
                // No bloquear el guardado si falla la actualización del taller
            }
        }

        $stmt = $pdo->prepare("SELECT * FROM facturas WHERE id=?"); $stmt->execute([$id]);
        $fac = $stmt->fetch();
        $stmt2 = $pdo->prepare("SELECT * FROM facturas_items WHERE factura_id=? ORDER BY id"); $stmt2->execute([$id]);
        $fac['items'] = $stmt2->fetchAll();
        echo json_encode(['ok' => true, 'factura' => $fac, 'alertas_stock' => $alertas_stock,
                          'costo_ars' => $costo_ars, 'costo_usd' => $costo_usd]);
        break;

    case 'anular':
        $d  = json_decode(file_get_contents('php://input'), true);
        $id = intval($d['id'] ?? 0);
        $pdo->prepare("UPDATE facturas SET estado='anulada' WHERE id=?")->execute([$id]);
        echo json_encode(['ok' => true]);
        break;

    default:
        http_response_code(400);
        echo json_encode(['error' => 'Acción no válida: ' . $action]);
}
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => true, 'message' => $e->getMessage()]);
}
