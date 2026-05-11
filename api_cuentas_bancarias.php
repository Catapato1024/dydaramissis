<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function cb_db() {
    $cfg = @parse_ini_file('config.cfg', true);
    if ($cfg === false) { $host='localhost'; $db='MasterDD'; $u='root'; $p='4491'; }
    else { $s=$cfg['database']??$cfg; $host=$s['host']??'localhost'; $db=$s['dbname']??'MasterDD'; $u=$s['user']??'root'; $p=$s['password']??'4491'; }
    return new PDO("mysql:host={$host};dbname={$db};charset=utf8mb4", $u, $p, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

try {
    $pdo = cb_db();
    $pdo->exec("CREATE TABLE IF NOT EXISTS cuentas_bancarias (
        Codigo        VARCHAR(10)   NOT NULL PRIMARY KEY,
        Banco         VARCHAR(70)   DEFAULT '',
        Sucursal      VARCHAR(50)   DEFAULT '',
        Tipo          VARCHAR(30)   DEFAULT '',
        Moneda        VARCHAR(10)   DEFAULT '',
        Numero_Cuenta VARCHAR(30)   DEFAULT '',
        CBU           VARCHAR(22)   DEFAULT '',
        Alias         VARCHAR(30)   DEFAULT '',
        Saldo_Inicial DECIMAL(14,2) DEFAULT 0
    )");

    $action = $_GET['action'] ?? 'listar';

    switch ($action) {

        case 'listar':
            echo json_encode($pdo->query(
                "SELECT * FROM cuentas_bancarias ORDER BY Banco, Codigo"
            )->fetchAll());
            break;

        case 'guardar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            if ($cod === '') throw new Exception('Código obligatorio');
            $existe = (int)$pdo->prepare("SELECT COUNT(*) FROM cuentas_bancarias WHERE Codigo=?")->execute([$cod]) && (int)$pdo->query("SELECT COUNT(*) FROM cuentas_bancarias WHERE Codigo='".addslashes($cod)."'")->fetchColumn() > 0;
            $chk = $pdo->prepare("SELECT COUNT(*) FROM cuentas_bancarias WHERE Codigo=?");
            $chk->execute([$cod]);
            if ((int)$chk->fetchColumn() > 0) {
                $pdo->prepare("UPDATE cuentas_bancarias SET Banco=?,Sucursal=?,Tipo=?,Moneda=?,Numero_Cuenta=?,CBU=?,Alias=?,Saldo_Inicial=? WHERE Codigo=?")
                    ->execute([$d['Banco']??'',$d['Sucursal']??'',$d['Tipo']??'',$d['Moneda']??'',$d['Numero_Cuenta']??'',$d['CBU']??'',$d['Alias']??'',(float)($d['Saldo_Inicial']??0),$cod]);
            } else {
                $pdo->prepare("INSERT INTO cuentas_bancarias (Codigo,Banco,Sucursal,Tipo,Moneda,Numero_Cuenta,CBU,Alias,Saldo_Inicial) VALUES (?,?,?,?,?,?,?,?,?)")
                    ->execute([$cod,$d['Banco']??'',$d['Sucursal']??'',$d['Tipo']??'',$d['Moneda']??'',$d['Numero_Cuenta']??'',$d['CBU']??'',$d['Alias']??'',(float)($d['Saldo_Inicial']??0)]);
            }
            echo json_encode(['ok' => true]);
            break;

        case 'eliminar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            if ($cod === '') throw new Exception('Código inválido');
            $pdo->prepare("DELETE FROM cuentas_bancarias WHERE Codigo=?")->execute([$cod]);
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
