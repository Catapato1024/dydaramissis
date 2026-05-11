<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function lp_db() {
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
    $pdo    = lp_db();
    $action = $_GET['action'] ?? '';

    switch ($action) {

        case 'listar':
            echo json_encode($pdo->query(
                "SELECT Codigos AS Codigo, Descripcion, Coeficiente FROM listas_de_precios ORDER BY Descripcion ASC"
            )->fetchAll());
            break;

        case 'guardar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            $des = trim($d['Descripcion'] ?? '');
            if ($cod === '' || $des === '') throw new Exception('Código y Descripción son obligatorios');

            $chk = $pdo->prepare("SELECT COUNT(*) FROM listas_de_precios WHERE Codigos = ?");
            $chk->execute([$cod]);
            $existe = (int)$chk->fetchColumn() > 0;

            if ($existe) {
                $pdo->prepare("UPDATE listas_de_precios SET Descripcion=:des, Coeficiente=:coe WHERE Codigos=:cod")
                    ->execute([':des'=>$des, ':coe'=>(float)($d['Coeficiente']??0), ':cod'=>$cod]);
            } else {
                $pdo->prepare("INSERT INTO listas_de_precios (Codigos,Descripcion,Coeficiente) VALUES (:cod,:des,:coe)")
                    ->execute([':cod'=>$cod, ':des'=>$des, ':coe'=>(float)($d['Coeficiente']??0)]);
            }
            echo json_encode(['ok' => true]);
            break;

        case 'eliminar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            if ($cod === '') throw new Exception('Código inválido');
            $pdo->prepare("DELETE FROM listas_de_precios WHERE Codigos = ?")->execute([$cod]);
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
