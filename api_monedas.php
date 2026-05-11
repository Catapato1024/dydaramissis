<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { exit; }

function mon_db() {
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
    $pdo = mon_db();

    $action = $_GET['action'] ?? '';

    switch ($action) {

        case 'listar':
            echo json_encode($pdo->query(
                "SELECT Moneda, Descripcion, Cotizacion FROM monedas ORDER BY Moneda ASC"
            )->fetchAll());
            break;

        case 'guardar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $mon = trim($d['Moneda']      ?? '');
            $des = trim($d['Descripcion'] ?? '');
            if ($mon === '' || $des === '') throw new Exception('Moneda y Descripción son obligatorios');

            $nuevaCot = floatval($d['Cotizacion'] ?? 1);

            $chk = $pdo->prepare("SELECT COUNT(*) FROM monedas WHERE Moneda = ?");
            $chk->execute([$mon]);
            $existe = (int)$chk->fetchColumn() > 0;

            if ($existe) {
                $pdo->prepare(
                    "UPDATE monedas SET Descripcion=:des, Cotizacion=:cot WHERE Moneda=:mon"
                )->execute(['des' => $des, 'cot' => $nuevaCot, 'mon' => $mon]);
            } else {
                $pdo->prepare(
                    "INSERT INTO monedas (Moneda, Descripcion, Cotizacion) VALUES (:mon, :des, :cot)"
                )->execute(['mon' => $mon, 'des' => $des, 'cot' => $nuevaCot]);
            }

            // Recalcular artículos que usan esta moneda
            $artActualizados = 0;
            $colCheck = $pdo->query("SHOW COLUMNS FROM articulos LIKE 'Moneda_Costo'")->fetchAll();
            if (!empty($colCheck)) {
                $arts = $pdo->prepare(
                    "SELECT Codigo_Unico, Costo, Porcentaje_Ganacia
                     FROM articulos WHERE Moneda_Costo = ?"
                );
                $arts->execute([$mon]);
                $artRows = $arts->fetchAll();

                if (!empty($artRows)) {
                    $upd = $pdo->prepare(
                        "UPDATE articulos SET Precio_Final=?, Ganacia=? WHERE Codigo_Unico=?"
                    );
                    foreach ($artRows as $a) {
                        $costoPesos  = floatval($a['Costo']) * $nuevaCot;
                        $pgan        = floatval($a['Porcentaje_Ganacia']);
                        $precioFinal = round($costoPesos * (1 + $pgan / 100), 2);
                        $ganacia     = round($precioFinal - $costoPesos, 2);
                        $upd->execute([$precioFinal, $ganacia, $a['Codigo_Unico']]);
                        $artActualizados++;
                    }
                }
            }

            echo json_encode(['ok' => true, 'Moneda' => $mon, 'articulos_actualizados' => $artActualizados]);
            break;

        case 'eliminar':
            $d   = json_decode(file_get_contents('php://input'), true);
            $mon = trim($d['Moneda'] ?? '');
            if ($mon === '') throw new Exception('Moneda inválida');
            $pdo->prepare("DELETE FROM monedas WHERE Moneda = ?")->execute([$mon]);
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
