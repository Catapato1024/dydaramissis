<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function imp_db() {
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
    $pdo = imp_db();

    $pdo->exec("CREATE TABLE IF NOT EXISTS impuestos (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        porcentaje  DECIMAL(5,2) NOT NULL,
        descripcion VARCHAR(50)  DEFAULT ''
    )");

    // Poblar valores por defecto si la tabla está vacía
    $count = (int)$pdo->query("SELECT COUNT(*) FROM impuestos")->fetchColumn();
    if ($count === 0) {
        $ins = $pdo->prepare("INSERT INTO impuestos (porcentaje, descripcion) VALUES (?, ?)");
        $ins->execute([21,   'IVA 21%']);
        $ins->execute([10.5, 'IVA 10,5%']);
        $ins->execute([0,    'Exento / No gravado']);
    }

    $action = $_GET['action'] ?? '';

    switch ($action) {
        case 'listar':
            echo json_encode($pdo->query("SELECT * FROM impuestos ORDER BY porcentaje DESC")->fetchAll());
            break;

        case 'guardar':
            $d    = json_decode(file_get_contents('php://input'), true);
            $pct  = floatval($d['porcentaje']  ?? 0);
            $desc = trim($d['descripcion'] ?? '');
            if (!empty($d['id'])) {
                $pdo->prepare("UPDATE impuestos SET porcentaje=?, descripcion=? WHERE id=?")
                    ->execute([$pct, $desc, (int)$d['id']]);
            } else {
                $pdo->prepare("INSERT INTO impuestos (porcentaje, descripcion) VALUES (?,?)")
                    ->execute([$pct, $desc]);
            }
            echo json_encode(['ok' => true]);
            break;

        case 'eliminar':
            $d = json_decode(file_get_contents('php://input'), true);
            $pdo->prepare("DELETE FROM impuestos WHERE id=?")->execute([(int)($d['id'] ?? 0)]);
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
