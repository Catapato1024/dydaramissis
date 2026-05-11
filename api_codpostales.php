<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');

function cp_db() {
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
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_NUM,
    ]);
}

function cp_parse($row) {
    $parts = explode("\t", $row[1] ?? '');
    return [
        'Cod'       => (int)$row[0],
        'Localidad' => trim($parts[0] ?? ''),
        'Provincia' => trim($parts[1] ?? ''),
    ];
}

try {
    $pdo    = cp_db();
    $action = $_GET['action'] ?? 'buscar';

    if ($action === 'buscar') {
        $cod = trim($_GET['cod'] ?? '');
        $q   = strtolower(trim($_GET['q'] ?? ''));

        if ($cod !== '') {
            // Búsqueda exacta por código
            $st = $pdo->prepare("SELECT * FROM cod_postales WHERE Cod = ? LIMIT 1");
            $st->execute([(int)$cod]);
            $row = $st->fetch();
            echo $row ? json_encode(cp_parse($row)) : json_encode(null);

        } elseif ($q !== '') {
            // Búsqueda por texto: carga todo y filtra en PHP (682 registros)
            $all = $pdo->query("SELECT * FROM cod_postales ORDER BY Cod ASC")->fetchAll();
            $results = [];
            foreach ($all as $row) {
                $parts     = explode("\t", $row[1] ?? '');
                $localidad = strtolower(trim($parts[0] ?? ''));
                $provincia = strtolower(trim($parts[1] ?? ''));
                $codStr    = (string)$row[0];
                if (str_contains($localidad, $q) || str_contains($provincia, $q) || str_starts_with($codStr, $q)) {
                    $results[] = cp_parse($row);
                    if (count($results) >= 20) break;
                }
            }
            echo json_encode(array_values($results));

        } else {
            echo json_encode([]);
        }

    } else {
        http_response_code(400);
        echo json_encode(['error' => 'Acción no válida']);
    }

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => true, 'message' => $e->getMessage()]);
}
