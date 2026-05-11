<?php
// api_auth.php
session_start();

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Credentials: true');

$action = $_GET['action'] ?? 'me';

function get_db_auth()
{
    // Mismo esquema que el resto de tu sistema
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

        // ==========================
        // LOGIN
        // ==========================
        case 'login':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data)) {
                echo json_encode([
                    'error'   => true,
                    'message' => 'JSON inválido',
                ]);
                exit;
            }

            $usuario = trim($data['usuario'] ?? '');
            $clave   = trim($data['clave']   ?? '');

            if ($usuario === '' || $clave === '') {
                echo json_encode([
                    'error'   => true,
                    'message' => 'Usuario y clave son obligatorios.',
                    'debug'   => [
                        'usuario_input' => $usuario,
                        'clave_input'   => $clave,
                    ]
                ]);
                exit;
            }

            $pdo = get_db_auth();
            $sql = "
                SELECT 
                    Codigo,
                    Nombre_Usuario,
                    Pass,
                    Nombre_Completo,
                    Puesto,
                    Gerararquia,
                    Plantilla_de_Programas
                FROM usuarios
                WHERE Nombre_Usuario = :usuario
                LIMIT 1
            ";
            $stm = $pdo->prepare($sql);
            $stm->execute([':usuario' => $usuario]);
            $row = $stm->fetch();

            // ▶ DEBUG: mostrar qué encontró (o no) en la base
            if (!$row) {
                echo json_encode([
                    'error'   => true,
                    'message' => 'Usuario o clave incorrectos.',
                ]);
                exit;
            }

            $passBD = isset($row['Pass']) ? trim($row['Pass']) : '';

            if ($passBD !== $clave) {
                echo json_encode([
                    'error'   => true,
                    'message' => 'Usuario o clave incorrectos.',
                ]);
                exit;
            }

            // Login OK → guardamos en sesión
            $_SESSION['usuario_codigo'] = $row['Codigo'];
            $_SESSION['usuario']        = $row['Nombre_Usuario'];
            $_SESSION['nombre']         = $row['Nombre_Completo'];
            $_SESSION['puesto']         = $row['Puesto'];
            $_SESSION['gerararquia']    = $row['Gerararquia'];
            $_SESSION['plantilla']      = $row['Plantilla_de_Programas'];

            echo json_encode([
                'ok'         => true,
                'codigo'     => $row['Codigo'],
                'usuario'    => $row['Nombre_Usuario'],
                'nombre'     => $row['Nombre_Completo'],
                'puesto'     => $row['Puesto'],
                'gerararquia'=> $row['Gerararquia'],
                'plantilla'  => $row['Plantilla_de_Programas'],
            ]);
            exit;

        // ==========================
        // DATOS DEL USUARIO ACTUAL
        // ==========================
        case 'me':
            if (!empty($_SESSION['usuario'])) {
                echo json_encode([
                    'logged'      => true,
                    'codigo'      => $_SESSION['usuario_codigo'],
                    'usuario'     => $_SESSION['usuario'],
                    'nombre'      => $_SESSION['nombre'],
                    'puesto'      => $_SESSION['puesto'],
                    'gerararquia' => $_SESSION['gerararquia'],
                    'plantilla'   => $_SESSION['plantilla'],
                ]);
            } else {
                echo json_encode([
                    'logged' => false,
                ]);
            }
            break;

        // ==========================
        // LOGOUT
        // ==========================
        case 'logout':
            session_unset();
            session_destroy();
            echo json_encode(['ok' => true, 'message' => 'Sesión cerrada']);
            break;

        default:
            throw new Exception('Acción no soportada');
    }

} catch (Throwable $e) {
    http_response_code(400);
    echo json_encode([
        'error'   => true,
        'message' => $e->getMessage(),
    ]);
}
