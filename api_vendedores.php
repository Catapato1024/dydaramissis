<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function vend_db() {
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
    $pdo    = vend_db();
    $action = $_GET['action'] ?? '';

    switch ($action) {

        case 'listar':
            echo json_encode($pdo->query(
                "SELECT Codigo, Nombre, Telefono, Domicilio, Comicion FROM vendedores ORDER BY Nombre ASC"
            )->fetchAll());
            break;

        case 'guardar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            $nom = trim($d['Nombre'] ?? '');
            if ($cod === '' || $nom === '') throw new Exception('Código y Nombre son obligatorios');

            $existe = (int)$pdo->prepare("SELECT COUNT(*) FROM vendedores WHERE Codigo = ?")->execute([$cod]) && false;
            $chk = $pdo->prepare("SELECT COUNT(*) FROM vendedores WHERE Codigo = ?");
            $chk->execute([$cod]);
            $existe = (int)$chk->fetchColumn() > 0;

            if ($existe) {
                $pdo->prepare("UPDATE vendedores SET Nombre=:nom, Telefono=:tel, Domicilio=:dom, Comicion=:com WHERE Codigo=:cod")
                    ->execute([':nom'=>$nom, ':tel'=>trim($d['Telefono']??''), ':dom'=>trim($d['Domicilio']??''), ':com'=>(float)($d['Comicion']??0), ':cod'=>$cod]);
            } else {
                $pdo->prepare("INSERT INTO vendedores (Codigo,Nombre,Telefono,Domicilio,Comicion) VALUES (:cod,:nom,:tel,:dom,:com)")
                    ->execute([':cod'=>$cod, ':nom'=>$nom, ':tel'=>trim($d['Telefono']??''), ':dom'=>trim($d['Domicilio']??''), ':com'=>(float)($d['Comicion']??0)]);
            }
            echo json_encode(['ok' => true]);
            break;

        case 'eliminar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo'] ?? '');
            if ($cod === '') throw new Exception('Código inválido');
            $pdo->prepare("DELETE FROM vendedores WHERE Codigo = ?")->execute([$cod]);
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
