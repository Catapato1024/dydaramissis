<?php
// api_tablas.php — devuelve listas de vendedores, listas_de_precios, formas_de_pago
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

function tablas_db() {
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
    $pdo  = tablas_db();

    // Migración: agregar columna categoria a formas_de_pago
    try {
        $cols = array_column($pdo->query("SHOW COLUMNS FROM `formas_de_pago`")->fetchAll(), 'Field');
        if (!in_array('categoria', $cols)) {
            $pdo->exec("ALTER TABLE `formas_de_pago` ADD COLUMN categoria VARCHAR(30) NOT NULL DEFAULT 'efectivo'");
        }
    } catch (Throwable $_) {}

    $tipo = $_GET['tipo'] ?? '';

    switch ($tipo) {
        case 'vendedores':
            echo json_encode($pdo->query(
                "SELECT Codigo, Nombre FROM vendedores ORDER BY Nombre ASC"
            )->fetchAll());
            break;

        case 'listas_precios':
            echo json_encode($pdo->query(
                "SELECT Codigos AS Codigo, Descripcion FROM listas_de_precios ORDER BY Descripcion ASC"
            )->fetchAll());
            break;

        case 'formas_pago':
            echo json_encode($pdo->query(
                "SELECT Codigo, Forma_de_Pago AS Descripcion, categoria FROM formas_de_pago ORDER BY Forma_de_Pago ASC"
            )->fetchAll());
            break;

        default:
            http_response_code(400);
            echo json_encode(['error' => 'Tipo no válido. Usar: vendedores, listas_precios, formas_pago']);
    }
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => true, 'message' => $e->getMessage()]);
}
