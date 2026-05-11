<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function cond_db() {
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
    $pdo    = cond_db();
    $action = $_GET['action'] ?? 'listar';

    switch ($action) {

        case 'listar':
            echo json_encode($pdo->query(
                "SELECT Codigo, Descripcion, Letra, Coeficiente FROM condicion_de_facturas ORDER BY Codigo ASC"
            )->fetchAll());
            break;

        case 'guardar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            $des = trim($d['Descripcion'] ?? '');
            if ($cod === '' || $des === '') throw new Exception('Código y Descripción son obligatorios');

            $chk = $pdo->prepare("SELECT COUNT(*) FROM condicion_de_facturas WHERE Codigo = ?");
            $chk->execute([$cod]);
            $existe = (int)$chk->fetchColumn() > 0;

            if ($existe) {
                $pdo->prepare("UPDATE condicion_de_facturas SET Descripcion=:des, Letra=:let, Coeficiente=:coe WHERE Codigo=:cod")
                    ->execute([':des'=>$des, ':let'=>substr(trim($d['Letra']??''),0,1), ':coe'=>(float)($d['Coeficiente']??0), ':cod'=>$cod]);
            } else {
                $pdo->prepare("INSERT INTO condicion_de_facturas (Codigo,Descripcion,Letra,Coeficiente) VALUES (:cod,:des,:let,:coe)")
                    ->execute([':cod'=>$cod, ':des'=>$des, ':let'=>substr(trim($d['Letra']??''),0,1), ':coe'=>(float)($d['Coeficiente']??0)]);
            }
            echo json_encode(['ok' => true]);
            break;

        case 'eliminar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            if ($cod === '') throw new Exception('Código inválido');
            $pdo->prepare("DELETE FROM condicion_de_facturas WHERE Codigo = ?")->execute([$cod]);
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
