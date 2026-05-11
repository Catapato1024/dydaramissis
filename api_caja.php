<?php
// api_caja.php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');

$action = $_GET['action'] ?? 'listar';

function get_db() {
    $cfg = @parse_ini_file('config.cfg', true);
    if ($cfg === false) {
        $host = 'localhost'; $dbname = 'MasterDD'; $user = 'root'; $pass = '4491';
    } else {
        $db = isset($cfg['database']) ? $cfg['database'] : $cfg;
        $host = $db['host'] ?? 'localhost'; $dbname = $db['dbname'] ?? 'MasterDD';
        $user = $db['user'] ?? 'root'; $pass = $db['password'] ?? '4491';
    }
    return new PDO("mysql:host={$host};dbname={$dbname};charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
}

try {
    $pdo = get_db();

    // Migraciones de columnas nuevas
    try {
        $cols = array_column($pdo->query("SHOW COLUMNS FROM cajadiaria")->fetchAll(), 'Field');
        if (!in_array('costo_ars', $cols))
            $pdo->exec("ALTER TABLE cajadiaria ADD COLUMN costo_ars DECIMAL(14,2) DEFAULT 0 AFTER importe_usd");
        if (!in_array('cliente_razon', $cols))
            $pdo->exec("ALTER TABLE cajadiaria ADD COLUMN cliente_razon VARCHAR(70) DEFAULT '' AFTER descripcion");
        if (!in_array('cuenta_corriente', $cols))
            $pdo->exec("ALTER TABLE cajadiaria ADD COLUMN cuenta_corriente DECIMAL(14,2) DEFAULT 0 AFTER tarjetas");
        if (!in_array('moneda_costo', $cols))
            $pdo->exec("ALTER TABLE cajadiaria ADD COLUMN moneda_costo VARCHAR(10) DEFAULT 'ARS' AFTER costo_ars");
    } catch (Throwable $_) {}

    switch ($action) {

        // --------------------------------------------------
        // LISTAR periodo actual (desde el último cierre)
        // --------------------------------------------------
        case 'listar':
            // Buscar el periodo_id del último cierre
            $ult = $pdo->query("SELECT MAX(periodo_id) AS ultimo FROM cajadiaria WHERE es_cierre = 1")->fetch();
            $periodoActual = ($ult['ultimo'] ?? 0) + 1;

            $stm = $pdo->prepare("
                SELECT id, fecha, descripcion, efectivo, transferencia, tarjetas,
                       gastos, retiros, cotizacion, importe_usd, ganancias, es_cierre
                FROM cajadiaria
                WHERE periodo_id = :pid OR (periodo_id IS NULL AND es_cierre = 0
                      AND fecha >= IFNULL((SELECT MAX(fecha) FROM cajadiaria WHERE es_cierre = 1), '2000-01-01'))
                ORDER BY id ASC
            ");
            // Simpler: traer todo lo que tenga periodo_id = actual o sin periodo asignado aún
            $stm2 = $pdo->query("
                SELECT id, fecha, cliente_razon, descripcion, efectivo, transferencia, tarjetas,
                       cuenta_corriente, gastos, retiros, cotizacion, importe_usd, costo_ars, moneda_costo, ganancias, es_cierre, periodo_id
                FROM cajadiaria
                WHERE periodo_id = $periodoActual
                   OR (periodo_id IS NULL AND es_cierre = 0)
                ORDER BY id ASC
            ");
            $rows = $stm2->fetchAll();

            // Calcular saldo acumulado
            $saldo = 0;
            foreach ($rows as &$r) {
                $ingreso = (float)$r['efectivo'] + (float)$r['transferencia'] + (float)$r['tarjetas'];
                $egreso  = (float)$r['gastos']   + (float)$r['retiros'];
                $saldo  += $ingreso - $egreso;
                $r['saldo'] = $saldo;
            }
            unset($r);

            echo json_encode(['ok' => true, 'periodo' => $periodoActual, 'movimientos' => $rows]);
            break;

        // --------------------------------------------------
        // GUARDAR un movimiento nuevo o editarlo
        // --------------------------------------------------
        case 'guardar':
            $d = json_decode(file_get_contents('php://input'), true);
            if (!is_array($d)) throw new Exception('JSON inválido');

            $id   = isset($d['id']) && $d['id'] !== '' ? (int)$d['id'] : null;
            $ult  = $pdo->query("SELECT MAX(periodo_id) AS ultimo FROM cajadiaria WHERE es_cierre = 1")->fetch();
            $pid  = ($ult['ultimo'] ?? 0) + 1;

            $fecha         = $d['fecha']           ?? date('Y-m-d');
            $cliente_razon = trim($d['cliente_razon'] ?? '');
            $descripcion   = trim($d['descripcion']   ?? '');
            $efectivo         = (float)($d['efectivo']          ?? 0);
            $transferencia    = (float)($d['transferencia']     ?? 0);
            $tarjetas         = (float)($d['tarjetas']          ?? 0);
            $cuenta_corriente = (float)($d['cuenta_corriente']  ?? 0);
            $gastos           = (float)($d['gastos']            ?? 0);
            $retiros          = (float)($d['retiros']           ?? 0);
            $cotizacion       = (float)($d['cotizacion']        ?? 1);
            $importe_usd      = (float)($d['importe_usd']       ?? 0);
            $costo_ars        = (float)($d['costo_ars']         ?? 0);
            $moneda_costo     = trim($d['moneda_costo']         ?? 'ARS');
            $ganancias        = (float)($d['ganancias']         ?? 0);

            if ($descripcion === '') throw new Exception('La descripción es obligatoria');

            if ($id === null) {
                $stm = $pdo->prepare("
                    INSERT INTO cajadiaria
                        (fecha, cliente_razon, descripcion, efectivo, transferencia, tarjetas,
                         cuenta_corriente, gastos, retiros, cotizacion, importe_usd, costo_ars, moneda_costo, ganancias,
                         es_cierre, periodo_id,
                         stock_pesos, stock_usd, stock_banco, lista, medio_pago)
                    VALUES
                        (:fecha, :cliente_razon, :descripcion, :efectivo, :transferencia, :tarjetas,
                         :cuenta_corriente, :gastos, :retiros, :cotizacion, :importe_usd, :costo_ars, :moneda_costo, :ganancias,
                         0, :pid,
                         1, 1, 1, 1, 1)
                ");
            } else {
                $stm = $pdo->prepare("
                    UPDATE cajadiaria SET
                        fecha=:fecha, cliente_razon=:cliente_razon, descripcion=:descripcion,
                        efectivo=:efectivo, transferencia=:transferencia, tarjetas=:tarjetas,
                        cuenta_corriente=:cuenta_corriente,
                        gastos=:gastos, retiros=:retiros,
                        cotizacion=:cotizacion, importe_usd=:importe_usd, costo_ars=:costo_ars, moneda_costo=:moneda_costo, ganancias=:ganancias
                    WHERE id=:id
                ");
            }

            $params = [
                ':fecha'          => $fecha,
                ':cliente_razon'  => $cliente_razon,
                ':descripcion'    => $descripcion,
                ':efectivo'      => $efectivo,
                ':transferencia' => $transferencia,
                ':tarjetas'          => $tarjetas,
                ':cuenta_corriente'  => $cuenta_corriente,
                ':gastos'            => $gastos,
                ':retiros'       => $retiros,
                ':cotizacion'    => $cotizacion,
                ':importe_usd'   => $importe_usd,
                ':costo_ars'     => $costo_ars,
                ':moneda_costo'  => $moneda_costo,
                ':ganancias'     => $ganancias,
            ];
            if ($id === null) $params[':pid'] = $pid;
            else              $params[':id']  = $id;

            $stm->execute($params);
            $newId = $id ?? $pdo->lastInsertId();
            echo json_encode(['ok' => true, 'id' => $newId]);
            break;

        // --------------------------------------------------
        // ELIMINAR un movimiento
        // --------------------------------------------------
        case 'eliminar':
            $d = json_decode(file_get_contents('php://input'), true);
            $id = (int)($d['id'] ?? 0);
            if (!$id) throw new Exception('ID inválido');
            $pdo->prepare("DELETE FROM cajadiaria WHERE id = :id AND es_cierre = 0")->execute([':id' => $id]);
            echo json_encode(['ok' => true]);
            break;

        // --------------------------------------------------
        // CIERRE del período actual
        // --------------------------------------------------
        case 'cierre':
            $d = json_decode(file_get_contents('php://input'), true);

            $ult = $pdo->query("SELECT MAX(periodo_id) AS ultimo FROM cajadiaria WHERE es_cierre = 1")->fetch();
            $pid = ($ult['ultimo'] ?? 0) + 1;

            // Totales del período
            $tot = $pdo->query("
                SELECT
                    SUM(efectivo)      AS t_efectivo,
                    SUM(transferencia) AS t_transferencia,
                    SUM(tarjetas)      AS t_tarjetas,
                    SUM(gastos)        AS t_gastos,
                    SUM(retiros)       AS t_retiros,
                    SUM(importe_usd)   AS t_usd,
                    SUM(ganancias)     AS t_ganancias
                FROM cajadiaria
                WHERE (periodo_id = $pid OR periodo_id IS NULL) AND es_cierre = 0
            ")->fetch();

            if (!$tot || ($tot['t_efectivo'] == 0 && $tot['t_transferencia'] == 0 && $tot['t_tarjetas'] == 0)) {
                throw new Exception('No hay movimientos en el período actual para cerrar');
            }

            // Asignar periodo_id a todos los movimientos sin él
            $pdo->exec("UPDATE cajadiaria SET periodo_id = $pid WHERE periodo_id IS NULL AND es_cierre = 0");

            // Insertar registro de cierre
            $cotiz = (float)($d['cotizacion'] ?? 1);
            $stm = $pdo->prepare("
                INSERT INTO cajadiaria
                    (fecha, descripcion, efectivo, transferencia, tarjetas,
                     gastos, retiros, cotizacion, importe_usd, ganancias,
                     es_cierre, periodo_id, stock_pesos, stock_usd, stock_banco, lista, medio_pago)
                VALUES
                    (:fecha, 'CIERRE', :ef, :tr, :mp,
                     :ga, :re, :cot, :usd, :gan,
                     1, :pid, 1, 1, 1, 1, 1)
            ");
            $stm->execute([
                ':fecha' => date('Y-m-d'),
                ':ef'    => -(float)$tot['t_efectivo'],
                ':tr'    => -(float)$tot['t_transferencia'],
                ':mp'    => -(float)$tot['t_tarjetas'],
                ':ga'    => -(float)$tot['t_gastos'],
                ':re'    => -(float)$tot['t_retiros'],
                ':cot'   => $cotiz,
                ':usd'   => -(float)$tot['t_usd'],
                ':gan'   => -(float)$tot['t_ganancias'],
                ':pid'   => $pid,
            ]);

            echo json_encode([
                'ok'      => true,
                'periodo' => $pid,
                'totales' => $tot,
            ]);
            break;

        // --------------------------------------------------
        // HISTORIAL de períodos cerrados
        // --------------------------------------------------
        case 'historial':
            $stm = $pdo->query("
                SELECT
                    c.periodo_id,
                    c.fecha AS fecha_cierre,
                    c.efectivo, c.transferencia, c.tarjetas,
                    c.gastos, c.retiros, c.importe_usd, c.ganancias,
                    (SELECT MIN(fecha) FROM cajadiaria WHERE periodo_id = c.periodo_id AND es_cierre = 0) AS fecha_inicio
                FROM cajadiaria c
                WHERE c.es_cierre = 1
                ORDER BY c.periodo_id DESC
                LIMIT 52
            ");
            echo json_encode(['ok' => true, 'periodos' => $stm->fetchAll()]);
            break;

        default:
            throw new Exception('Acción no soportada: ' . $action);
    }

} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => true, 'message' => $e->getMessage()]);
}
