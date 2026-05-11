<?php
// api_tipos_equipos.php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');

$action = $_GET['action'] ?? 'listar';

function get_db_tipos()
{
    // Mismo esquema que api_ingreso.php / api_clientes.php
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
            $pdo = get_db_tipos();
            $sql = "
                SELECT
                    Codigo,
                    Descripcion
                FROM tipos_de_equipos
                ORDER BY Descripcion
            ";
            $stm = $pdo->query($sql);
            echo json_encode($stm->fetchAll());
            break;

        // ------------------------------------------
        // OBTENER: por código (para Ingreso)
        // GET api_tipos_equipos.php?action=obtener&codigo=XXX
        // ------------------------------------------
        case 'obtener':
            if (empty($_GET['codigo'])) {
                echo json_encode([]);
                break;
            }
            $codigo = $_GET['codigo'];

            $pdo = get_db_tipos();
            $sql = "
                SELECT
                    Codigo,
                    Descripcion
                FROM tipos_de_equipos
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
        // Body JSON: { Codigo, Descripcion }
        // ------------------------------------------
        case 'guardar':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data)) {
                throw new Exception('JSON inválido');
            }

            $codigo = trim($data['Codigo']      ?? '');
            $desc   = trim($data['Descripcion'] ?? '');

            if ($codigo === '' || $desc === '') {
                throw new Exception('Código y Descripción son obligatorios.');
            }

            $pdo = get_db_tipos();

            // ¿Existe ya?
            $stm = $pdo->prepare("SELECT * FROM tipos_de_equipos WHERE Codigo = :codigo LIMIT 1");
            $stm->execute([':codigo' => $codigo]);
            $existe = $stm->fetch();

            if ($existe) {
                // UPDATE
                $sql = "
                    UPDATE tipos_de_equipos SET
                        Descripcion = :Descripcion
                    WHERE Codigo = :Codigo
                ";
                $stmt = $pdo->prepare($sql);
                $stmt->execute([
                    ':Descripcion' => $desc,
                    ':Codigo'      => $codigo,
                ]);

                echo json_encode([
                    'ok'      => true,
                    'message' => 'Tipo de equipo actualizado',
                    'Codigo'  => $codigo,
                ]);
            } else {
                // INSERT
                $sql = "
                    INSERT INTO tipos_de_equipos (Codigo, Descripcion)
                    VALUES (:Codigo, :Descripcion)
                ";
                $stmt = $pdo->prepare($sql);
                $stmt->execute([
                    ':Codigo'      => $codigo,
                    ':Descripcion' => $desc,
                ]);

                echo json_encode([
                    'ok'      => true,
                    'message' => 'Tipo de equipo creado',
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

            $pdo = get_db_tipos();
            $stmt = $pdo->prepare("DELETE FROM tipos_de_equipos WHERE Codigo = :Codigo");
            $stmt->execute([':Codigo' => $codigo]);

            echo json_encode([
                'ok'      => true,
                'message' => 'Tipo de equipo eliminado',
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
