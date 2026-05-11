<?php
// api_clientes.php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');

$action = $_GET['action'] ?? 'listar';

function get_db_clientes() {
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
    // Ampliar Zona si todavía es varchar(4)
    $pdo0 = get_db_clientes();
    $col = $pdo0->query("SHOW COLUMNS FROM clientes LIKE 'Zona'")->fetch();
    if ($col && preg_match('/varchar\(([0-9]+)\)/', $col['Type'], $m) && (int)$m[1] < 80) {
        $pdo0->exec("ALTER TABLE clientes MODIFY COLUMN Zona VARCHAR(80) DEFAULT ''");
    }

    switch ($action) {

        // =========================
        // LISTAR
        // =========================
        case 'listar':
            $pdo = get_db_clientes();
            $sql = "
                SELECT
                    Codigo_Unico          AS Codigo,
                    Razon_Social,
                    Contact               AS Contacto,
                    Telefono,
                    Mail,
                    Domicilio             AS Direccion,
                    Zona,
                    Condicion_de_Iva,
                    Numero_de_Cuit,
                    Credito,
                    Vendedor,
                    Lista_de_Precios,
                    Condicion_de_Pago,
                    Observaciones,
                    Sertificacion_de_Firma,
                    Debe,
                    Haber,
                    Saldo,
                    Ctrl_A,
                    Ctrl_B
                FROM clientes
                ORDER BY Razon_Social
            ";
            $stm = $pdo->query($sql);
            echo json_encode($stm->fetchAll());
            break;

        // =========================
        // OBTENER POR CÓDIGO
        // =========================
        case 'obtener':
            if (empty($_GET['codigo'])) {
                echo json_encode([]);
                break;
            }
            $codigo = $_GET['codigo'];

            $pdo = get_db_clientes();
            $sql = "
                SELECT
                    Codigo_Unico          AS Codigo,
                    Razon_Social,
                    Contact               AS Contacto,
                    Telefono,
                    Mail,
                    Domicilio             AS Direccion,
                    Zona,
                    Condicion_de_Iva,
                    Numero_de_Cuit,
                    Credito,
                    Vendedor,
                    Lista_de_Precios,
                    Condicion_de_Pago,
                    Observaciones,
                    Sertificacion_de_Firma,
                    Debe,
                    Haber,
                    Saldo,
                    Ctrl_A,
                    Ctrl_B
                FROM clientes
                WHERE Codigo_Unico = :codigo
                LIMIT 1
            ";
            $stm = $pdo->prepare($sql);
            $stm->execute([':codigo' => $codigo]);
            $cli = $stm->fetch();

            echo json_encode($cli ?: []);
            break;

        // =========================
        // GUARDAR (INSERT / UPDATE)
        // =========================
        case 'guardar':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data)) {
                throw new Exception('JSON inválido');
            }

            $codigo    = trim($data['Codigo']        ?? '');
            $razon     = trim($data['Razon_Social']  ?? '');
            $contacto  = trim($data['Contacto']      ?? '');
            $telefono  = trim($data['Telefono']      ?? '');
            $mail      = trim($data['Mail']          ?? '');
            $direccion = trim($data['Direccion']     ?? '');
            $zona      = trim($data['Zona']          ?? '');
            $iva       = trim($data['Condicion_de_Iva'] ?? '');
            $cuit      = trim($data['Numero_de_Cuit']    ?? '');
            $credito   = trim($data['Credito']       ?? '');
            $vendedor  = trim($data['Vendedor']      ?? '');
            $lista     = trim($data['Lista_de_Precios'] ?? '');
            $condPago  = trim($data['Condicion_de_Pago'] ?? '');
            $observ    = trim($data['Observaciones'] ?? '');
            $certif    = trim($data['Sertificacion_de_Firma'] ?? '');
            $debe      = trim($data['Debe']          ?? '');
            $haber     = trim($data['Haber']         ?? '');
            $saldo     = trim($data['Saldo']         ?? '');
            $ctrlA     = trim($data['Ctrl_A']        ?? '');
            $ctrlB     = trim($data['Ctrl_B']        ?? '');

            if ($codigo === '' || $razon === '') {
                throw new Exception('Código y Razón Social son obligatorios.');
            }

            $pdo = get_db_clientes();

            // ¿Existe ya el cliente?
            $stm = $pdo->prepare("SELECT * FROM clientes WHERE Codigo_Unico = :codigo LIMIT 1");
            $stm->execute([':codigo' => $codigo]);
            $existe = $stm->fetch();

            if ($existe) {
                // UPDATE: si un campo viene vacío, se conserva el valor anterior
                $val = $existe;

                $val['Razon_Social']       = ($razon     !== '') ? $razon     : $existe['Razon_Social'];
                $val['Contact']            = ($contacto  !== '') ? $contacto  : $existe['Contact'];
                $val['Telefono']           = ($telefono  !== '') ? $telefono  : $existe['Telefono'];
                $val['Mail']               = ($mail      !== '') ? $mail      : ($existe['Mail']        ?? '');
                $val['Domicilio']          = ($direccion !== '') ? $direccion : $existe['Domicilio'];
                $val['Zona']               = ($zona      !== '') ? $zona      : ($existe['Zona']        ?? '');
                $val['Condicion_de_Iva']   = ($iva       !== '') ? $iva       : ($existe['Condicion_de_Iva'] ?? '');
                $val['Numero_de_Cuit']     = ($cuit      !== '') ? $cuit      : ($existe['Numero_de_Cuit']   ?? 0);
                $val['Credito']            = ($credito   !== '') ? $credito   : ($existe['Credito']     ?? 0);
                $val['Vendedor']           = ($vendedor  !== '') ? $vendedor  : ($existe['Vendedor']    ?? '');
                $val['Lista_de_Precios']   = ($lista     !== '') ? $lista     : ($existe['Lista_de_Precios'] ?? '');
                $val['Condicion_de_Pago']  = ($condPago  !== '') ? $condPago  : ($existe['Condicion_de_Pago'] ?? '');
                $val['Observaciones']      = ($observ    !== '') ? $observ    : ($existe['Observaciones'] ?? '');
                $val['Sertificacion_de_Firma'] = ($certif !== '') ? $certif   : ($existe['Sertificacion_de_Firma'] ?? '');
                $val['Debe']               = ($debe      !== '') ? $debe      : ($existe['Debe']        ?? 0);
                $val['Haber']              = ($haber     !== '') ? $haber     : ($existe['Haber']       ?? 0);
                $val['Saldo']              = ($saldo     !== '') ? $saldo     : ($existe['Saldo']       ?? 0);
                $val['Ctrl_A']             = ($ctrlA     !== '') ? $ctrlA     : ($existe['Ctrl_A']      ?? '');
                $val['Ctrl_B']             = ($ctrlB     !== '') ? $ctrlB     : ($existe['Ctrl_B']      ?? '');

                $sql = "
                    UPDATE clientes SET
                        Razon_Social        = :Razon_Social,
                        Contact             = :Contact,
                        Telefono            = :Telefono,
                        Mail                = :Mail,
                        Domicilio           = :Domicilio,
                        Zona                = :Zona,
                        Condicion_de_Iva    = :Condicion_de_Iva,
                        Numero_de_Cuit      = :Numero_de_Cuit,
                        Credito             = :Credito,
                        Vendedor            = :Vendedor,
                        Lista_de_Precios    = :Lista_de_Precios,
                        Condicion_de_Pago   = :Condicion_de_Pago,
                        Observaciones       = :Observaciones,
                        Sertificacion_de_Firma = :Sertificacion_de_Firma,
                        Debe                = :Debe,
                        Haber               = :Haber,
                        Saldo               = :Saldo,
                        Ctrl_A              = :Ctrl_A,
                        Ctrl_B              = :Ctrl_B
                    WHERE Codigo_Unico = :Codigo_Unico
                ";

                $params = [
                    ':Codigo_Unico'        => $codigo,
                    ':Razon_Social'        => $val['Razon_Social'],
                    ':Contact'             => $val['Contact'],
                    ':Telefono'            => $val['Telefono'],
                    ':Mail'                => $val['Mail'],
                    ':Domicilio'           => $val['Domicilio'],
                    ':Zona'                => $val['Zona'],
                    ':Condicion_de_Iva'    => $val['Condicion_de_Iva'],
                    ':Numero_de_Cuit'      => $val['Numero_de_Cuit'],
                    ':Credito'             => $val['Credito'],
                    ':Vendedor'            => $val['Vendedor'],
                    ':Lista_de_Precios'    => $val['Lista_de_Precios'],
                    ':Condicion_de_Pago'   => $val['Condicion_de_Pago'],
                    ':Observaciones'       => $val['Observaciones'],
                    ':Sertificacion_de_Firma' => $val['Sertificacion_de_Firma'],
                    ':Debe'                => $val['Debe'],
                    ':Haber'               => $val['Haber'],
                    ':Saldo'               => $val['Saldo'],
                    ':Ctrl_A'              => $val['Ctrl_A'],
                    ':Ctrl_B'              => $val['Ctrl_B'],
                ];

                $stmt = $pdo->prepare($sql);
                $stmt->execute($params);

                echo json_encode([
                    'ok'      => true,
                    'message' => 'Cliente actualizado',
                    'Codigo'  => $codigo,
                ]);

            } else {
                // INSERT nuevo: valores por defecto si vienen vacíos
                $sql = "
                    INSERT INTO clientes (
                        Codigo_Unico,
                        Razon_Social,
                        Contact,
                        Telefono,
                        Mail,
                        Domicilio,
                        Zona,
                        Condicion_de_Iva,
                        Numero_de_Cuit,
                        Credito,
                        Vendedor,
                        Lista_de_Precios,
                        Condicion_de_Pago,
                        Observaciones,
                        Sertificacion_de_Firma,
                        Debe,
                        Haber,
                        Saldo,
                        Ctrl_A,
                        Ctrl_B
                    ) VALUES (
                        :Codigo_Unico,
                        :Razon_Social,
                        :Contact,
                        :Telefono,
                        :Mail,
                        :Domicilio,
                        :Zona,
                        :Condicion_de_Iva,
                        :Numero_de_Cuit,
                        :Credito,
                        :Vendedor,
                        :Lista_de_Precios,
                        :Condicion_de_Pago,
                        :Observaciones,
                        :Sertificacion_de_Firma,
                        :Debe,
                        :Haber,
                        :Saldo,
                        :Ctrl_A,
                        :Ctrl_B
                    )
                ";

                $stmt = $pdo->prepare($sql);
                $stmt->execute([
                    ':Codigo_Unico'        => $codigo,
                    ':Razon_Social'        => $razon,
                    ':Contact'             => $contacto,
                    ':Telefono'            => $telefono,
                    ':Mail'                => $mail,
                    ':Domicilio'           => $direccion,
                    ':Zona'                => $zona,
                    ':Condicion_de_Iva'    => $iva,
                    ':Numero_de_Cuit'      => $cuit ?: 0,
                    ':Credito'             => $credito !== '' ? $credito : 0,
                    ':Vendedor'            => $vendedor,
                    ':Lista_de_Precios'    => $lista,
                    ':Condicion_de_Pago'   => $condPago,
                    ':Observaciones'       => $observ,
                    ':Sertificacion_de_Firma' => $certif,
                    ':Debe'                => $debe !== '' ? $debe : 0,
                    ':Haber'               => $haber !== '' ? $haber : 0,
                    ':Saldo'               => $saldo !== '' ? $saldo : 0,
                    ':Ctrl_A'              => $ctrlA,
                    ':Ctrl_B'              => $ctrlB,
                ]);

                echo json_encode([
                    'ok'      => true,
                    'message' => 'Cliente creado',
                    'Codigo'  => $codigo,
                ]);
            }
            break;

        // =========================
        // ELIMINAR
        // =========================
        case 'eliminar':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data) || empty($data['Codigo'])) {
                throw new Exception('Falta Código');
            }

            $codigo = $data['Codigo'];

            $pdo = get_db_clientes();
            $stmt = $pdo->prepare("DELETE FROM clientes WHERE Codigo_Unico = :codigo");
            $stmt->execute([':codigo' => $codigo]);

            echo json_encode([
                'ok'      => true,
                'message' => 'Cliente eliminado',
            ]);
            break;

        default:
            throw new Exception('Acción no soportada: ' . $action);
    }
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'error'   => true,
        'message' => $e->getMessage(),
    ]);
}
