<?php
// api_articulos.php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');

$action = $_GET['action'] ?? 'listar';

function get_db() {
    $cfg = @parse_ini_file('config.cfg', true);
    if ($cfg === false) {
        $host = 'localhost'; $dbname = 'MasterDD'; $user = 'root'; $pass = '4491';
    } else {
        $db   = isset($cfg['database']) ? $cfg['database'] : $cfg;
        $host = $db['host']     ?? 'localhost';
        $dbname = $db['dbname'] ?? 'MasterDD';
        $user = $db['user']     ?? 'root';
        $pass = $db['password'] ?? '4491';
    }
    return new PDO("mysql:host={$host};dbname={$dbname};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

try {
    $pdo = get_db();

    $pdo->exec("CREATE TABLE IF NOT EXISTS articulos (
        Codigo_Unico       VARCHAR(25)    NOT NULL PRIMARY KEY,
        Descripcion        VARCHAR(70)    NOT NULL DEFAULT '',
        Departamento       VARCHAR(25)    DEFAULT '',
        Proveedor          VARCHAR(25)    DEFAULT '',
        Unidad_de_Medida   VARCHAR(1)     DEFAULT 'U',
        Cantidad_por_Caja  DECIMAL(10,2)  DEFAULT 0,
        Costo              DECIMAL(14,2)  DEFAULT 0,
        Costo_USD          DECIMAL(14,4)  DEFAULT 0,
        Impuesto           DECIMAL(5,2)   DEFAULT 0,
        Porcentaje_Ganacia DECIMAL(5,2)   DEFAULT 0,
        Ganacia            DECIMAL(14,2)  DEFAULT 0,
        Precio_Final       DECIMAL(14,2)  DEFAULT 0,
        Stock              DECIMAL(10,2)  DEFAULT 0,
        Stock_Minimo       DECIMAL(10,2)  DEFAULT 0,
        Stock_Pendiente    DECIMAL(10,2)  DEFAULT 0,
        Foto_Producto      VARCHAR(150)   DEFAULT '',
        Observacion        VARCHAR(100)   DEFAULT '',
        Moneda_Costo       VARCHAR(25)    DEFAULT 'ARS'
    )");

    // Migraciones de columnas opcionales
    $existCols = array_column($pdo->query("SHOW COLUMNS FROM articulos")->fetchAll(), 'Field');
    if (!in_array('Moneda_Costo', $existCols))
        $pdo->exec("ALTER TABLE articulos ADD COLUMN Moneda_Costo VARCHAR(25) DEFAULT 'ARS' AFTER Costo_USD");
    if (!in_array('Stock_Pendiente', $existCols))
        $pdo->exec("ALTER TABLE articulos ADD COLUMN Stock_Pendiente DECIMAL(10,2) DEFAULT 0 AFTER Stock_Minimo");

    switch ($action) {

        case 'listar':
            $rows = $pdo->query("
                SELECT Codigo_Unico, Descripcion, Departamento,
                       Costo, Moneda_Costo, Impuesto, Porcentaje_Ganacia, Ganacia, Precio_Final,
                       Cantidad_por_Caja, Unidad_de_Medida,
                       Stock, Stock_Minimo, Stock_Pendiente, Proveedor, Observacion
                FROM articulos
                ORDER BY Descripcion ASC
            ")->fetchAll();
            echo json_encode($rows);
            break;

        case 'guardar':
            $d = json_decode(file_get_contents('php://input'), true);
            if (!is_array($d)) throw new Exception('JSON inválido');

            $cod  = trim($d['Codigo_Unico'] ?? '');
            $desc = trim($d['Descripcion']  ?? '');
            if ($cod === '' || $desc === '') throw new Exception('Código y Descripción son obligatorios');

            $existe = (int)$pdo->prepare("SELECT COUNT(*) FROM articulos WHERE Codigo_Unico = :cod")
                          ->execute([':cod' => $cod]) && false;
            $chk = $pdo->prepare("SELECT COUNT(*) FROM articulos WHERE Codigo_Unico = :cod");
            $chk->execute([':cod' => $cod]);
            $existe = (int)$chk->fetchColumn() > 0;

            $params = [
                ':cod'   => $cod,
                ':desc'  => $desc,
                ':depto' => trim($d['Departamento']      ?? ''),
                ':costo'    => (float)($d['Costo']        ?? 0),
                ':moneda'   => trim($d['Moneda_Costo']   ?? 'ARS'),
                ':imp'   => (float)($d['Impuesto']       ?? 0),
                ':pgan'  => (float)($d['Porcentaje_Ganacia'] ?? 0),
                ':gan'   => (float)($d['Ganacia']        ?? 0),
                ':pf'    => (float)($d['Precio_Final']   ?? 0),
                ':cpcj'  => (float)($d['Cantidad_por_Caja'] ?? 0),
                ':um'    => substr(trim($d['Unidad_de_Medida'] ?? ''), 0, 1),
                ':stk'   => (float)($d['Stock']          ?? 0),
                ':stkm'  => (float)($d['Stock_Minimo']   ?? 0),
                ':stkp'  => (float)($d['Stock_Pendiente'] ?? 0),
                ':prov'  => trim($d['Proveedor']         ?? ''),
                ':obs'   => trim($d['Observacion']       ?? ''),
            ];

            if ($existe) {
                $stm = $pdo->prepare("
                    UPDATE articulos SET
                        Descripcion=:desc, Departamento=:depto,
                        Costo=:costo, Moneda_Costo=:moneda, Impuesto=:imp,
                        Porcentaje_Ganacia=:pgan, Ganacia=:gan, Precio_Final=:pf,
                        Cantidad_por_Caja=:cpcj, Unidad_de_Medida=:um,
                        Stock=:stk, Stock_Minimo=:stkm, Stock_Pendiente=:stkp,
                        Proveedor=:prov, Observacion=:obs
                    WHERE Codigo_Unico=:cod
                ");
            } else {
                $stm = $pdo->prepare("
                    INSERT INTO articulos
                        (Codigo_Unico, Descripcion, Departamento,
                         Costo, Moneda_Costo, Impuesto, Porcentaje_Ganacia, Ganacia, Precio_Final,
                         Cantidad_por_Caja, Unidad_de_Medida,
                         Stock, Stock_Minimo, Stock_Pendiente, Proveedor, Observacion)
                    VALUES
                        (:cod, :desc, :depto,
                         :costo, :moneda, :imp, :pgan, :gan, :pf,
                         :cpcj, :um,
                         :stk, :stkm, :stkp, :prov, :obs)
                ");
            }
            $stm->execute($params);
            echo json_encode(['ok' => true, 'Codigo_Unico' => $cod]);
            break;

        case 'eliminar':
            $d = json_decode(file_get_contents('php://input'), true);
            $cod = trim($d['Codigo_Unico'] ?? '');
            if ($cod === '') throw new Exception('Código inválido');
            $pdo->prepare("DELETE FROM articulos WHERE Codigo_Unico = :cod")->execute([':cod' => $cod]);
            echo json_encode(['ok' => true]);
            break;

        default:
            throw new Exception('Acción no soportada: ' . $action);
    }

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => true, 'message' => $e->getMessage()]);
}
