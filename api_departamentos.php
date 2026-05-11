<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function dep_db() {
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
    $pdo = dep_db();

    $pdo->exec("CREATE TABLE IF NOT EXISTS departamentos (
        Codigo      VARCHAR(10)  NOT NULL PRIMARY KEY,
        Descripcion VARCHAR(50)  NOT NULL DEFAULT ''
    )");

    $action = $_GET['action'] ?? '';

    switch ($action) {

        case 'listar':
            $rows = $pdo->query("SELECT Codigo, Descripcion FROM departamentos ORDER BY Descripcion ASC")->fetchAll();
            echo json_encode($rows);
            break;

        case 'guardar':
            $d    = json_decode(file_get_contents('php://input'), true);
            $cod  = trim($d['Codigo']      ?? '');
            $desc = trim($d['Descripcion'] ?? '');
            if ($cod === '' || $desc === '') throw new Exception('Código y Descripción son obligatorios');

            $chk = $pdo->prepare("SELECT COUNT(*) FROM departamentos WHERE Codigo = ?");
            $chk->execute([$cod]);
            $existe = (int)$chk->fetchColumn() > 0;

            if ($existe) {
                $pdo->prepare("UPDATE departamentos SET Descripcion=? WHERE Codigo=?")->execute([$desc, $cod]);
            } else {
                $pdo->prepare("INSERT INTO departamentos (Codigo, Descripcion) VALUES (?,?)")->execute([$cod, $desc]);
            }
            echo json_encode(['ok' => true, 'Codigo' => $cod]);
            break;

        case 'eliminar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            if ($cod === '') throw new Exception('Código inválido');
            $pdo->prepare("DELETE FROM departamentos WHERE Codigo = ?")->execute([$cod]);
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
