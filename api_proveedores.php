<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function prov_db() {
    $cfg = @parse_ini_file('config.cfg', true);
    if ($cfg === false) {
        $host = 'localhost'; $dbname = 'MasterDD'; $user = 'root'; $pass = '4491';
    } else {
        $db     = isset($cfg['database']) ? $cfg['database'] : $cfg;
        $host   = $db['host']     ?? 'localhost';
        $dbname = $db['dbname']   ?? 'MasterDD';
        $user   = $db['user']     ?? 'root';
        $pass   = $db['password'] ?? '4491';
    }
    return new PDO("mysql:host={$host};dbname={$dbname};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

try {
    $pdo = prov_db();

    // Migración: columna Moneda
    try {
        $cols = array_column($pdo->query("SHOW COLUMNS FROM proveedores")->fetchAll(), 'Field');
        if (!in_array('Moneda', $cols))
            $pdo->exec("ALTER TABLE proveedores ADD COLUMN Moneda VARCHAR(10) DEFAULT 'ARS'");
    } catch (Throwable $_) {}

    $action = $_GET['action'] ?? '';

    switch ($action) {

        case 'buscar':
            $cod  = trim($_GET['codigo'] ?? '');
            if ($cod === '') { echo json_encode(null); break; }
            $stmt = $pdo->prepare("SELECT Codigo_Unico, Razon_Social FROM proveedores WHERE Codigo_Unico = ?");
            $stmt->execute([$cod]);
            $row = $stmt->fetch();
            echo json_encode($row ?: null);
            break;

        case 'listar':
            $rows = $pdo->query(
                "SELECT Codigo_Unico, Razon_Social, Contact, Telefono, Mail,
                        Domicilio, Zona, Condicion_de_Iva, Numero_de_Cuit,
                        Credito, Vendedor, Lista_de_Precios, Condicion_de_Pago,
                        Observaciones, Debe, Haber, Saldo, Moneda
                 FROM proveedores ORDER BY Razon_Social ASC"
            )->fetchAll();
            echo json_encode($rows);
            break;

        case 'guardar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo_Unico'] ?? '');
            $raz = trim($d['Razon_Social'] ?? '');
            if ($cod === '' || $raz === '') throw new Exception('Código y Razón Social son obligatorios');

            $chk = $pdo->prepare("SELECT COUNT(*) FROM proveedores WHERE Codigo_Unico = ?");
            $chk->execute([$cod]);
            $existe = (int)$chk->fetchColumn() > 0;

            $p = [
                'raz'   => $raz,
                'con'   => trim($d['Contact']             ?? ''),
                'tel'   => trim($d['Telefono']            ?? ''),
                'mail'  => trim($d['Mail']                ?? ''),
                'dom'   => trim($d['Domicilio']           ?? ''),
                'zona'  => trim($d['Zona']                ?? ''),
                'iva'   => trim($d['Condicion_de_Iva']    ?? ''),
                'cuit'  => trim($d['Numero_de_Cuit']      ?? ''),
                'cred'  => (float)($d['Credito']          ?? 0),
                'vend'  => trim($d['Vendedor']            ?? ''),
                'lista' => trim($d['Lista_de_Precios']    ?? ''),
                'cpago' => trim($d['Condicion_de_Pago']   ?? ''),
                'obs'   => trim($d['Observaciones']       ?? ''),
                'debe'  => (float)($d['Debe']             ?? 0),
                'haber' => (float)($d['Haber']            ?? 0),
                'saldo' => (float)($d['Saldo']            ?? 0),
                'mon'   => trim($d['Moneda']              ?? 'ARS'),
                'cod'   => $cod,
            ];

            if ($existe) {
                $pdo->prepare(
                    "UPDATE proveedores SET
                        Razon_Social=:raz, Contact=:con, Telefono=:tel, Mail=:mail,
                        Domicilio=:dom, Zona=:zona, Condicion_de_Iva=:iva,
                        Numero_de_Cuit=:cuit, Credito=:cred, Vendedor=:vend,
                        Lista_de_Precios=:lista, Condicion_de_Pago=:cpago,
                        Observaciones=:obs, Debe=:debe, Haber=:haber, Saldo=:saldo,
                        Moneda=:mon
                     WHERE Codigo_Unico=:cod"
                )->execute($p);
            } else {
                $pdo->prepare(
                    "INSERT INTO proveedores
                        (Codigo_Unico, Razon_Social, Contact, Telefono, Mail,
                         Domicilio, Zona, Condicion_de_Iva, Numero_de_Cuit, Credito,
                         Vendedor, Lista_de_Precios, Condicion_de_Pago,
                         Observaciones, Debe, Haber, Saldo, Moneda,
                         Sertificacion_de_Firma, Ctrl_A, Ctrl_B)
                     VALUES
                        (:cod, :raz, :con, :tel, :mail,
                         :dom, :zona, :iva, :cuit, :cred,
                         :vend, :lista, :cpago,
                         :obs, :debe, :haber, :saldo, :mon,
                         '', '', '')"
                )->execute($p);
            }
            echo json_encode(['ok' => true, 'Codigo_Unico' => $cod]);
            break;

        case 'eliminar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo_Unico'] ?? '');
            if ($cod === '') throw new Exception('Código inválido');
            $pdo->prepare("DELETE FROM proveedores WHERE Codigo_Unico = ?")->execute([$cod]);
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
