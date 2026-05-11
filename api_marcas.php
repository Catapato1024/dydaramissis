<?php
// api_marcas.php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');

$action = $_GET['action'] ?? 'listar';

function get_db_marcas()
{
    $cfg = @parse_ini_file('config.cfg', true);
    if ($cfg === false) {
        $host   = 'localhost';
        $dbname = 'MasterDD';
        $user   = 'root';
        $pass   = '4491';
    } else {
        $db     = isset($cfg['database']) ? $cfg['database'] : $cfg;
        $host   = $db['host']     ?? 'localhost';
        $dbname = $db['dbname']   ?? 'MasterDD';
        $user   = $db['user']     ?? 'root';
        $pass   = $db['password'] ?? '4491';
    }

    $dsn = "mysql:host={$host};dbname={$dbname};charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    return $pdo;
}

try {
    switch ($action) {

        // ------------------------------------------
        // LISTAR: para el ABM
        // ------------------------------------------
        case 'listar':
            $pdo = get_db_marcas();
            $sql = "
                SELECT
                    Codigo,
                    Marca
                FROM marcas
                ORDER BY Marca
            ";
            $stm = $pdo->query($sql);
            echo json_encode($stm->fetchAll());
            break;

        // ------------------------------------------
        // OBTENER: por código (para Ingreso)
        // GET api_marcas.php?action=obtener&codigo=XX
        // ------------------------------------------
        case 'obtener':
            if (empty($_GET['codigo'])) {
                echo json_encode([]);
                break;
            }
            $codigo = $_GET['codigo'];

            $pdo = get_db_marcas();
            $sql = "
                SELECT
                    Codigo,
                    Marca
                FROM marcas
                WHERE Codigo = :codigo
                LIMIT 1
            ";
            $stm = $pdo->prepare($sql);
            $stm->execute([':codigo' => $codigo]);
            $row = $stm->fetch();

            if (!$row) {
                echo json_encode([]);
            } else {
                echo json_encode($row);
            }
            break;

        // ------------------------------------------
        // GUARDAR: inserta o actualiza
        // Body JSON: { Codigo, Marca }
        // ------------------------------------------
        case 'guardar':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data)) {
                throw new Exception('JSON inválido');
            }

            $codigo = trim($data['Codigo'] ?? '');
            $marca  = trim($data['Marca']  ?? '');

            if ($codigo === '' || $marca === '') {
                throw new Exception('Código y Marca son obligatorios.');
            }

            $pdo = get_db_marcas();

            // ¿Existe ya?
            $stm = $pdo->prepare("SELECT * FROM marcas WHERE Codigo = :codigo LIMIT 1");
            $stm->execute([':codigo' => $codigo]);
            $existe = $stm->fetch();

            if ($existe) {
                // UPDATE
                $sql = "
                    UPDATE marcas SET
                        Marca = :Marca
                    WHERE Codigo = :Codigo
                ";
                $stmt = $pdo->prepare($sql);
                $stmt->execute([
                    ':Marca'  => $marca,
                    ':Codigo' => $codigo,
                ]);

                echo json_encode([
                    'ok'      => true,
                    'message' => 'Marca actualizada',
                    'Codigo'  => $codigo,
                ]);
            } else {
                // INSERT
                $sql = "
                    INSERT INTO marcas (Codigo, Marca)
                    VALUES (:Codigo, :Marca)
                ";
                $stmt = $pdo->prepare($sql);
                $stmt->execute([
                    ':Codigo' => $codigo,
                    ':Marca'  => $marca,
                ]);

                echo json_encode([
                    'ok'      => true,
                    'message' => 'Marca creada',
                    'Codigo'  => $codigo,
                ]);
            }
            break;

        // ------------------------------------------
        // ELIMINAR
        // Body JSON: { "Codigo": "..." }
        // ------------------------------------------
        case 'eliminar':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data) || empty($data['Codigo'])) {
                throw new Exception('Falta Código');
            }
            $codigo = $data['Codigo'];

            $pdo = get_db_marcas();
            $stmt = $pdo->prepare("DELETE FROM marcas WHERE Codigo = :Codigo");
            $stmt->execute([':Codigo' => $codigo]);

            echo json_encode([
                'ok'      => true,
                'message' => 'Marca eliminada',
            ]);
            break;

        default:
            throw new Exception('Acción no soportada');
    }
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'error'   => true,
        'message' => $e->getMessage(),
    ]);
}
