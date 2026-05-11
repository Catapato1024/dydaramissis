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

$pdo->exec("CREATE TABLE IF NOT EXISTS compras (
    id                INT AUTO_INCREMENT PRIMARY KEY,
    tipo_doc          VARCHAR(15)   NOT NULL DEFAULT 'factura',
    tipo              CHAR(1)       NOT NULL DEFAULT 'A',
    numero            INT           NOT NULL DEFAULT 1,
    fecha             DATE          NOT NULL,
    numero_remito     VARCHAR(30)   DEFAULT '',
    sucursal          TINYINT       DEFAULT 1,
    proveedor_codigo  VARCHAR(25)   DEFAULT '',
    proveedor_razon   VARCHAR(70)   DEFAULT '',
    proveedor_cuit    VARCHAR(20)   DEFAULT '',
    proveedor_iva     VARCHAR(30)   DEFAULT '',
    proveedor_dir     VARCHAR(100)  DEFAULT '',
    condicion_pago    VARCHAR(30)   DEFAULT '',
    neto              DECIMAL(14,2) DEFAULT 0,
    iva_pct           DECIMAL(5,2)  DEFAULT 21,
    iva_monto         DECIMAL(14,2) DEFAULT 0,
    total             DECIMAL(14,2) DEFAULT 0,
    observacion       VARCHAR(200)  DEFAULT '',
    estado            VARCHAR(20)   DEFAULT 'activa',
    terminal          INT           DEFAULT 1,
    created_at        TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
)");

$pdo->exec("CREATE TABLE IF NOT EXISTS compras_items (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    compra_id        INT           NOT NULL,
    codigo           VARCHAR(25)   DEFAULT '',
    descripcion      VARCHAR(70)   DEFAULT '',
    cantidad         DECIMAL(10,2) DEFAULT 1,
    precio_unitario  DECIMAL(14,2) DEFAULT 0,
    descuento_pct    DECIMAL(5,2)  DEFAULT 0,
    impuesto_pct     DECIMAL(5,2)  DEFAULT 0,
    subtotal         DECIMAL(14,2) DEFAULT 0,
    FOREIGN KEY (compra_id) REFERENCES compras(id) ON DELETE CASCADE
)");

$pdo->exec("CREATE TABLE IF NOT EXISTS compras_pagos (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    compra_id   INT           NOT NULL,
    forma_pago  VARCHAR(60)   DEFAULT '',
    monto       DECIMAL(14,2) DEFAULT 0,
    FOREIGN KEY (compra_id) REFERENCES compras(id) ON DELETE CASCADE
)");

$action = $_GET['action'] ?? '';

switch ($action) {

    case 'listar':
        $td   = trim($_GET['tipo_doc'] ?? '');
        $sql  = "SELECT id, tipo_doc, tipo, numero, fecha, numero_remito, sucursal,
                        proveedor_codigo, proveedor_razon, neto, iva_monto, total, estado
                 FROM compras";
        $params = [];
        if ($td) { $sql .= " WHERE tipo_doc = ?"; $params[] = $td; }
        $sql .= " ORDER BY fecha DESC, id DESC";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        echo json_encode($stmt->fetchAll());
        break;

    case 'obtener':
        $id = intval($_GET['id'] ?? 0);
        $stmt = $pdo->prepare("SELECT * FROM compras WHERE id = ?");
        $stmt->execute([$id]);
        $f = $stmt->fetch();
        if (!$f) { http_response_code(404); echo json_encode(['error' => 'No encontrada']); break; }
        $stmt2 = $pdo->prepare("SELECT * FROM compras_items WHERE compra_id = ? ORDER BY id");
        $stmt2->execute([$id]);
        $f['items'] = $stmt2->fetchAll();
        $stmt3 = $pdo->prepare("SELECT forma_pago, monto FROM compras_pagos WHERE compra_id = ? ORDER BY id");
        $stmt3->execute([$id]);
        $f['pagos'] = $stmt3->fetchAll();
        echo json_encode($f);
        break;

    case 'siguiente_numero':
        $tipo     = strtoupper(trim($_GET['tipo']     ?? 'A'));
        $tipo_doc = trim($_GET['tipo_doc'] ?? 'factura');
        $stmt = $pdo->prepare("SELECT COALESCE(MAX(numero),0)+1 AS siguiente FROM compras WHERE tipo = ? AND tipo_doc = ?");
        $stmt->execute([$tipo, $tipo_doc]);
        echo json_encode($stmt->fetch());
        break;

    case 'guardar':
        $d        = json_decode(file_get_contents('php://input'), true);
        $tipo_doc = trim($d['tipo_doc'] ?? 'factura');
        $tipo     = strtoupper(trim($d['tipo'] ?? 'A'));
        $fecha    = $d['fecha'] ?? date('Y-m-d');
        $neto     = round(floatval($d['neto']      ?? 0), 2);
        $ipct     = round(floatval($d['iva_pct']   ?? 21), 2);
        $imon     = round(floatval($d['iva_monto'] ?? 0),  2);
        $tot      = round(floatval($d['total']     ?? 0),  2);
        $items    = $d['items'] ?? [];

        if (!empty($d['id'])) {
            $id = intval($d['id']);
            $pdo->prepare(
                "UPDATE compras SET tipo_doc=?,tipo=?,fecha=?,numero_remito=?,sucursal=?,
                 proveedor_codigo=?,proveedor_razon=?,proveedor_cuit=?,proveedor_iva=?,proveedor_dir=?,
                 condicion_pago=?,neto=?,iva_pct=?,iva_monto=?,total=?,observacion=?,estado=? WHERE id=?"
            )->execute([
                $tipo_doc, $tipo, $fecha,
                $d['numero_remito'] ?? '', intval($d['sucursal'] ?? 1),
                $d['proveedor_codigo'] ?? '', $d['proveedor_razon'] ?? '',
                $d['proveedor_cuit'] ?? '', $d['proveedor_iva'] ?? '', $d['proveedor_dir'] ?? '',
                $d['condicion_pago'] ?? '',
                $neto, $ipct, $imon, $tot,
                $d['observacion'] ?? '', $d['estado'] ?? 'activa',
                $id
            ]);
            $pdo->prepare("DELETE FROM compras_items WHERE compra_id=?")->execute([$id]);
        } else {
            $stmt = $pdo->prepare("SELECT COALESCE(MAX(numero),0)+1 AS sig FROM compras WHERE tipo=? AND tipo_doc=?");
            $stmt->execute([$tipo, $tipo_doc]);
            $auto_numero = intval($stmt->fetch()['sig']);
            $numero = (isset($d['numero']) && $d['numero'] !== '') ? intval($d['numero']) : $auto_numero;
            $pdo->prepare(
                "INSERT INTO compras (tipo_doc,tipo,numero,fecha,numero_remito,sucursal,
                 proveedor_codigo,proveedor_razon,proveedor_cuit,proveedor_iva,proveedor_dir,
                 condicion_pago,neto,iva_pct,iva_monto,total,observacion,estado)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)"
            )->execute([
                $tipo_doc, $tipo, $numero, $fecha,
                $d['numero_remito'] ?? '', intval($d['sucursal'] ?? 1),
                $d['proveedor_codigo'] ?? '', $d['proveedor_razon'] ?? '',
                $d['proveedor_cuit'] ?? '', $d['proveedor_iva'] ?? '', $d['proveedor_dir'] ?? '',
                $d['condicion_pago'] ?? '',
                $neto, $ipct, $imon, $tot,
                $d['observacion'] ?? '', 'activa'
            ]);
            $id = $pdo->lastInsertId();
        }

        $ins = $pdo->prepare(
            "INSERT INTO compras_items (compra_id,codigo,descripcion,cantidad,precio_unitario,descuento_pct,impuesto_pct,subtotal)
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

        $pdo->prepare("DELETE FROM compras_pagos WHERE compra_id=?")->execute([$id]);
        $insPago = $pdo->prepare("INSERT INTO compras_pagos (compra_id,forma_pago,monto) VALUES (?,?,?)");
        foreach ($d['pagos'] ?? [] as $p) {
            $fp = trim($p['forma_pago'] ?? '');
            $mp = round(floatval($p['monto'] ?? 0), 2);
            if ($fp !== '') $insPago->execute([$id, $fp, $mp]);
        }

        // Sumar stock en articulos (solo compras nuevas)
        if (empty($d['id'])) {
            try {
                $updStk = $pdo->prepare("UPDATE articulos SET Stock = Stock + ? WHERE Codigo_Unico = ?");
                foreach ($items as $it) {
                    $cod  = trim($it['codigo'] ?? '');
                    $cant = floatval($it['cantidad'] ?? 1);
                    if ($cod !== '') $updStk->execute([$cant, $cod]);
                }
            } catch (Throwable $eStk) {}
        }

        $stmt = $pdo->prepare("SELECT * FROM compras WHERE id=?"); $stmt->execute([$id]);
        $comp = $stmt->fetch();
        echo json_encode(['ok' => true, 'compra' => $comp]);
        break;

    case 'anular':
        $d  = json_decode(file_get_contents('php://input'), true);
        $id = intval($d['id'] ?? 0);
        $pdo->prepare("UPDATE compras SET estado='anulada' WHERE id=?")->execute([$id]);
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
