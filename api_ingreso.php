<?php
// api_ingreso.php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');

$action = $_GET['action'] ?? 'listar';

function get_db() {
    $cfg = @parse_ini_file('config.cfg', true);
    if ($cfg === false) {
        $host = 'localhost';
        $dbname = 'MasterDD';
        $user = 'root';
        $pass = '4491';
    } else {
        $db = isset($cfg['database']) ? $cfg['database'] : $cfg;
        $host = $db['host'] ?? 'localhost';
        $dbname = $db['dbname'] ?? 'MasterDD';
        $user = $db['user'] ?? 'root';
        $pass = $db['password'] ?? '4491';
    }

    $dsn = "mysql:host={$host};dbname={$dbname};charset=utf8mb4";
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    return $pdo;
}

try {
    // Migraciones: ampliar columnas VARCHAR que pueden quedar cortas
    $pdo = get_db();
    try {
        $cols = [];
        foreach ($pdo->query("SHOW COLUMNS FROM Ingreso_de_Equipos")->fetchAll() as $c) {
            $cols[$c['Field']] = strtolower($c['Type']);
        }
        $alter = [];
        $needs = [
            'Tipo_de_Equipo' => ['varchar(10)', 'varchar(5)', 'varchar(2)', 'char'],
            'Marca'          => ['varchar(5)',  'varchar(2)', 'char'],
            'Cliente'        => ['varchar(10)', 'varchar(5)', 'varchar(2)', 'char'],
            'Modelo'         => ['varchar(30)', 'varchar(20)', 'varchar(10)'],
            'Vendedor'       => ['varchar(10)', 'varchar(5)', 'varchar(2)', 'char'],
        ];
        foreach ($needs as $col => $smallTypes) {
            if (!isset($cols[$col])) continue;
            foreach ($smallTypes as $t) {
                if (strpos($cols[$col], $t) !== false) {
                    $alter[] = $col;
                    break;
                }
            }
        }
        if (!empty($alter)) {
            $parts = [];
            foreach ($alter as $col) {
                $len = in_array($col, ['Modelo','Marca']) ? 70 : 25;
                if ($col === 'Tipo_de_Equipo') $len = 30;
                $parts[] = "MODIFY COLUMN `$col` VARCHAR($len) DEFAULT ''";
            }
            $pdo->exec("ALTER TABLE Ingreso_de_Equipos " . implode(', ', $parts));
        }
        if (!isset($cols['Estado'])) {
            $pdo->exec("ALTER TABLE Ingreso_de_Equipos ADD COLUMN Estado VARCHAR(20) NOT NULL DEFAULT 'ingresado'");
        }
        // Tabla repuestos por ingreso
        $pdo->exec("CREATE TABLE IF NOT EXISTS ingreso_repuestos (
            id              INT AUTO_INCREMENT PRIMARY KEY,
            Contador        INT            NOT NULL,
            articulo_codigo VARCHAR(25)    NOT NULL,
            descripcion     VARCHAR(200)   DEFAULT '',
            cantidad        DECIMAL(10,2)  DEFAULT 1,
            costo_moneda    DECIMAL(14,4)  DEFAULT 0,
            moneda          VARCHAR(10)    DEFAULT 'ARS',
            costo_pesos     DECIMAL(14,2)  DEFAULT 0,
            INDEX idx_cnt (Contador)
        )");
        // Migraciones por si la tabla ya existía sin las columnas de costo
        try {
            $colsRep = array_column($pdo->query("SHOW COLUMNS FROM ingreso_repuestos")->fetchAll(), 'Field');
            if (!in_array('costo_moneda', $colsRep))
                $pdo->exec("ALTER TABLE ingreso_repuestos ADD COLUMN costo_moneda DECIMAL(14,4) DEFAULT 0 AFTER cantidad");
            if (!in_array('moneda', $colsRep))
                $pdo->exec("ALTER TABLE ingreso_repuestos ADD COLUMN moneda VARCHAR(10) DEFAULT 'ARS' AFTER costo_moneda");
            if (!in_array('costo_pesos', $colsRep))
                $pdo->exec("ALTER TABLE ingreso_repuestos ADD COLUMN costo_pesos DECIMAL(14,2) DEFAULT 0 AFTER moneda");
            // precio_unitario ya no se usa — se puede dejar o quitar, la dejamos por compatibilidad
        } catch (Throwable $_) {}

        // Stock_Pendiente en articulos
        $colsArt = array_column($pdo->query("SHOW COLUMNS FROM articulos")->fetchAll(), 'Field');
        if (!in_array('Stock_Pendiente', $colsArt)) {
            $pdo->exec("ALTER TABLE articulos ADD COLUMN Stock_Pendiente DECIMAL(10,2) DEFAULT 0 AFTER Stock_Minimo");
        }
    } catch (Throwable $_) {}

    switch ($action) {
        // --------------------------------------------------
        // SIGUIENTE NUMERO: próximo Aciento para una sucursal
        // --------------------------------------------------
        case 'siguiente_numero':
            $sucursal = isset($_GET['sucursal']) ? (int)$_GET['sucursal'] : 1;
            $next = (int)$pdo->query("SELECT IFNULL(MAX(Aciento),0)+1 FROM Ingreso_de_Equipos WHERE Sucursal = $sucursal")->fetchColumn();
            if ($next <= 0) $next = 1;
            echo json_encode(['ok' => true, 'sucursal' => $sucursal, 'aciento' => $next]);
            break;

        // --------------------------------------------------
        // LISTAR: devuelve todos los ingresos
        // --------------------------------------------------
        case 'listar':
            $sql = "
                SELECT ie.*,
                    DATEDIFF(CURDATE(), ie.Fecha)              AS dias_transcurridos,
                    COALESCE(c.Razon_Social,  ie.Cliente)      AS ClienteNombre,
                    COALESCE(te.Descripcion,  ie.Tipo_de_Equipo) AS TipoNombre,
                    COALESCE(m.Marca,         ie.Marca)         AS MarcaNombre
                FROM Ingreso_de_Equipos ie
                LEFT JOIN clientes         c  ON c.Codigo_Unico = ie.Cliente
                LEFT JOIN tipos_de_equipos te ON te.Codigo      = ie.Tipo_de_Equipo
                LEFT JOIN marcas           m  ON m.Codigo       = ie.Marca
                ORDER BY ie.Fecha DESC, ie.Contador DESC
            ";
            $stm = $pdo->query($sql);
            echo json_encode($stm->fetchAll());
            break;

        // --------------------------------------------------
        // GUARDAR: inserta o actualiza un ingreso
        // --------------------------------------------------
        case 'guardar':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data)) {
                throw new Exception('JSON inválido');
            }

            $cont = isset($data['Contador']) && $data['Contador'] !== '' ? (int)$data['Contador'] : null;

            $campos = [
                'Sucursal',
                'Aciento',
                'Fecha',
                'Hora',
                'Cliente',
                'Tipo_de_Equipo',
                'Marca',
                'Modelo',
                'Serie',
                'Accesorios',
                'Falla_Reportada',
                'Vendedor',
                'Tecnico',
                'FechaP',
                'Falla_detectada',
                'Presupuesto',
                'Importe',
                'FechaC',
                'Ctrl_Cobro',
                'Cobrado',
                'Obsebaciones',
                'Ctrl_A',
                'Ctrl_B',
                'Estado',
            ];

            $valores = [];
            foreach ($campos as $c) {
                $valores[$c] = $data[$c] ?? null;
            }

            if ($cont === null) {
                // INSERT: generamos un solo número y lo usamos para Contador y Aciento
                $pdo->beginTransaction();

                // Sucursal por si viene vacía
                if (empty($valores['Sucursal'])) {
                    $valores['Sucursal'] = 1;
                }
                $suc = (int)$valores['Sucursal'];

                // Contador: global único
                $nextNum = (int)$pdo->query("SELECT IFNULL(MAX(Contador),0)+1 FROM Ingreso_de_Equipos")->fetchColumn();
                if ($nextNum <= 0) $nextNum = 1;

                // Aciento: secuencial por sucursal
                $nextAciento = (int)$pdo->query("SELECT IFNULL(MAX(Aciento),0)+1 FROM Ingreso_de_Equipos WHERE Sucursal = $suc")->fetchColumn();
                if ($nextAciento <= 0) $nextAciento = 1;

                $valores['Aciento'] = $nextAciento;

                $sql = "
                    INSERT INTO Ingreso_de_Equipos (
                        Contador,
                        Sucursal,
                        Aciento,
                        Fecha,
                        Hora,
                        Cliente,
                        Tipo_de_Equipo,
                        Marca,
                        Modelo,
                        Serie,
                        Accesorios,
                        Falla_Reportada,
                        Vendedor,
                        Tecnico,
                        FechaP,
                        Falla_detectada,
                        Presupuesto,
                        Importe,
                        FechaC,
                        Ctrl_Cobro,
                        Cobrado,
                        Obsebaciones,
                        Ctrl_A,
                        Ctrl_B,
                        Estado
                    ) VALUES (
                        :Contador,
                        :Sucursal,
                        :Aciento,
                        :Fecha,
                        :Hora,
                        :Cliente,
                        :Tipo_de_Equipo,
                        :Marca,
                        :Modelo,
                        :Serie,
                        :Accesorios,
                        :Falla_Reportada,
                        :Vendedor,
                        :Tecnico,
                        :FechaP,
                        :Falla_detectada,
                        :Presupuesto,
                        :Importe,
                        :FechaC,
                        :Ctrl_Cobro,
                        :Cobrado,
                        :Obsebaciones,
                        :Ctrl_A,
                        :Ctrl_B,
                        :Estado
                    )
                ";

                $stmt = $pdo->prepare($sql);
                $params = array_merge(
                    ['Contador' => $nextNum],
                    $valores
                );
                $stmt->execute($params);
                $pdo->commit();

                echo json_encode([
                    'ok'       => true,
                    'message'  => 'Ingreso creado',
                    'Contador' => $nextNum,
                    'Aciento'  => $nextAciento,
                    'Sucursal' => $suc,
                ]);
            } else {
                // UPDATE por Contador
                // Obtener estado actual para detectar transición de terminado
                $stPrev = $pdo->prepare("SELECT Estado, Aciento FROM Ingreso_de_Equipos WHERE Contador = :c");
                $stPrev->execute([':c' => $cont]);
                $rowPrev     = $stPrev->fetch();
                $estadoPrev  = $rowPrev['Estado'] ?? 'ingresado';
                $estadoNuevo = $valores['Estado'] ?? 'ingresado';

                if (empty($valores['Aciento'])) {
                    if ($rowPrev === false) throw new Exception("No se encontró el ingreso con Contador={$cont}");
                    $valores['Aciento'] = $rowPrev['Aciento'];
                }

                $sql = "
                    UPDATE Ingreso_de_Equipos SET
                        Sucursal        = :Sucursal,
                        Aciento         = :Aciento,
                        Fecha           = :Fecha,
                        Hora            = :Hora,
                        Cliente         = :Cliente,
                        Tipo_de_Equipo  = :Tipo_de_Equipo,
                        Marca           = :Marca,
                        Modelo          = :Modelo,
                        Serie           = :Serie,
                        Accesorios      = :Accesorios,
                        Falla_Reportada = :Falla_Reportada,
                        Vendedor        = :Vendedor,
                        Tecnico         = :Tecnico,
                        FechaP          = :FechaP,
                        Falla_detectada = :Falla_detectada,
                        Presupuesto     = :Presupuesto,
                        Importe         = :Importe,
                        FechaC          = :FechaC,
                        Ctrl_Cobro      = :Ctrl_Cobro,
                        Cobrado         = :Cobrado,
                        Obsebaciones    = :Obsebaciones,
                        Ctrl_A          = :Ctrl_A,
                        Ctrl_B          = :Ctrl_B,
                        Estado          = :Estado
                    WHERE Contador = :Contador
                ";
                $stmt = $pdo->prepare($sql);
                $params = array_merge(
                    ['Contador' => $cont],
                    $valores
                );
                $stmt->execute($params);

                // Transición de stock por cambio de estado
                if ($estadoNuevo === 'terminado' && $estadoPrev !== 'terminado') {
                    $reps = $pdo->prepare("SELECT articulo_codigo, cantidad FROM ingreso_repuestos WHERE Contador=?");
                    $reps->execute([$cont]);
                    $updStk = $pdo->prepare("UPDATE articulos SET Stock=Stock-?, Stock_Pendiente=COALESCE(Stock_Pendiente,0)+? WHERE Codigo_Unico=?");
                    foreach ($reps->fetchAll() as $rr) {
                        $updStk->execute([$rr['cantidad'], $rr['cantidad'], $rr['articulo_codigo']]);
                    }
                } elseif ($estadoPrev === 'terminado' && $estadoNuevo !== 'terminado') {
                    $reps = $pdo->prepare("SELECT articulo_codigo, cantidad FROM ingreso_repuestos WHERE Contador=?");
                    $reps->execute([$cont]);
                    $updStk = $pdo->prepare("UPDATE articulos SET Stock=Stock+?, Stock_Pendiente=GREATEST(0,COALESCE(Stock_Pendiente,0)-?) WHERE Codigo_Unico=?");
                    foreach ($reps->fetchAll() as $rr) {
                        $updStk->execute([$rr['cantidad'], $rr['cantidad'], $rr['articulo_codigo']]);
                    }
                }

                echo json_encode([
                    'ok'       => true,
                    'message'  => 'Ingreso actualizado',
                    'Contador' => $cont,
                    'Aciento'  => $valores['Aciento'],
                ]);
            }
            break;

        // --------------------------------------------------
        // ELIMINAR por Contador
        // --------------------------------------------------
        case 'eliminar':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data) || !isset($data['Contador'])) {
                throw new Exception('Falta Contador');
            }
            $cont = (int)$data['Contador'];

            $stmt = $pdo->prepare("DELETE FROM Ingreso_de_Equipos WHERE Contador = :Contador");
            $stmt->execute(['Contador' => $cont]);

            echo json_encode(['ok' => true, 'message' => 'Ingreso eliminado']);
            break;

        // --------------------------------------------------
        // REPUESTOS
        // --------------------------------------------------
        case 'listar_repuestos':
            $cnt  = (int)($_GET['contador'] ?? 0);
            $stmt = $pdo->prepare("
                SELECT r.*,
                       COALESCE(a.Precio_Final, 0) AS precio_venta,
                       COALESCE(a.Impuesto, 21)    AS impuesto_pct
                FROM ingreso_repuestos r
                LEFT JOIN articulos a ON a.Codigo_Unico = r.articulo_codigo
                WHERE r.Contador = ?
                ORDER BY r.id
            ");
            $stmt->execute([$cnt]);
            echo json_encode($stmt->fetchAll());
            break;

        case 'agregar_repuesto':
            $d          = json_decode(file_get_contents('php://input'), true);
            $cnt        = (int)($d['Contador'] ?? 0);
            $cod        = trim($d['articulo_codigo'] ?? '');
            $desc       = trim($d['descripcion']     ?? '');
            $cant       = max(0.01, floatval($d['cantidad']     ?? 1));
            $costoMon   = max(0,    floatval($d['costo_moneda'] ?? 0));
            $moneda     = trim($d['moneda']           ?? 'ARS');
            $costoPesos = max(0,    floatval($d['costo_pesos']  ?? 0));
            if (!$cnt || !$cod) throw new Exception('Datos inválidos');
            $pdo->prepare("INSERT INTO ingreso_repuestos (Contador,articulo_codigo,descripcion,cantidad,costo_moneda,moneda,costo_pesos) VALUES (?,?,?,?,?,?,?)")
                ->execute([$cnt, $cod, $desc, $cant, $costoMon, $moneda, $costoPesos]);
            $newId = $pdo->lastInsertId();
            echo json_encode(['ok' => true, 'id' => $newId]);
            break;

        case 'quitar_repuesto':
            $d  = json_decode(file_get_contents('php://input'), true);
            $id = (int)($d['id'] ?? 0);
            if (!$id) throw new Exception('ID inválido');

            $rep = $pdo->prepare("SELECT r.*, ie.Estado FROM ingreso_repuestos r JOIN Ingreso_de_Equipos ie ON ie.Contador = r.Contador WHERE r.id = ?");
            $rep->execute([$id]);
            $r = $rep->fetch();
            if (!$r) throw new Exception('Repuesto no encontrado');

            $pdo->beginTransaction();
            if ($r['Estado'] === 'terminado') {
                // Ya estaba en pendiente → devolver al stock general y sacar de pendiente
                $pdo->prepare("UPDATE articulos SET Stock=Stock+?, Stock_Pendiente=GREATEST(0,COALESCE(Stock_Pendiente,0)-?) WHERE Codigo_Unico=?")
                    ->execute([$r['cantidad'], $r['cantidad'], $r['articulo_codigo']]);
            }
            $pdo->prepare("DELETE FROM ingreso_repuestos WHERE id=?")->execute([$id]);
            $pdo->commit();
            echo json_encode(['ok' => true]);
            break;

        // --------------------------------------------------
        // LISTAR_TECNICOS
        // --------------------------------------------------
        case 'listar_tecnicos':
            $rows = $pdo->query("SELECT Codigo, Nombre FROM tecnicos ORDER BY Nombre")->fetchAll();
            echo json_encode($rows);
            break;

        // --------------------------------------------------
        // CAMBIAR_ESTADO: actualiza solo el campo Estado
        // --------------------------------------------------
        case 'cambiar_estado':
            $data   = json_decode(file_get_contents('php://input'), true);
            $cont   = (int)($data['Contador'] ?? 0);
            $estado = trim($data['Estado']   ?? '');
            $allowed = ['ingresado', 'presupuestado', 'terminado', 'entregado'];
            if (!$cont || !in_array($estado, $allowed)) {
                throw new Exception('Datos inválidos');
            }

            // Estado actual antes del cambio
            $stCur = $pdo->prepare("SELECT Estado FROM Ingreso_de_Equipos WHERE Contador=?");
            $stCur->execute([$cont]);
            $estadoActual = $stCur->fetchColumn() ?: 'ingresado';

            $pdo->beginTransaction();

            if ($estado === 'terminado' && $estadoActual !== 'terminado') {
                // Pasar a terminado → descontar stock y sumar pendiente
                $reps = $pdo->prepare("SELECT articulo_codigo, cantidad FROM ingreso_repuestos WHERE Contador=?");
                $reps->execute([$cont]);
                $updStk = $pdo->prepare("UPDATE articulos SET Stock=Stock-?, Stock_Pendiente=COALESCE(Stock_Pendiente,0)+? WHERE Codigo_Unico=?");
                foreach ($reps->fetchAll() as $r) {
                    $updStk->execute([$r['cantidad'], $r['cantidad'], $r['articulo_codigo']]);
                }
            } elseif ($estadoActual === 'terminado' && $estado !== 'terminado') {
                // Salir de terminado → devolver stock y restar pendiente
                $reps = $pdo->prepare("SELECT articulo_codigo, cantidad FROM ingreso_repuestos WHERE Contador=?");
                $reps->execute([$cont]);
                $updStk = $pdo->prepare("UPDATE articulos SET Stock=Stock+?, Stock_Pendiente=GREATEST(0,COALESCE(Stock_Pendiente,0)-?) WHERE Codigo_Unico=?");
                foreach ($reps->fetchAll() as $r) {
                    $updStk->execute([$r['cantidad'], $r['cantidad'], $r['articulo_codigo']]);
                }
            }

            $pdo->prepare("UPDATE Ingreso_de_Equipos SET Estado=? WHERE Contador=?")->execute([$estado, $cont]);
            $pdo->commit();
            echo json_encode(['ok' => true]);
            break;

        // --------------------------------------------------
        // LISTAR_TERMINADOS_CLIENTE: trabajos terminados de un cliente
        // --------------------------------------------------
        case 'listar_terminados_cliente':
            $cli = trim($_GET['cliente'] ?? '');
            if ($cli === '') { echo json_encode([]); break; }
            $stmt = $pdo->prepare("
                SELECT ie.Contador, ie.Aciento, ie.Sucursal, ie.Fecha,
                       COALESCE(te.Descripcion, ie.Tipo_de_Equipo) AS TipoNombre,
                       COALESCE(m.Marca, ie.Marca)                  AS MarcaNombre,
                       ie.Modelo, ie.Serie,
                       ie.Falla_Reportada, ie.Presupuesto, ie.Importe, ie.Estado
                FROM Ingreso_de_Equipos ie
                LEFT JOIN tipos_de_equipos te ON te.Codigo = ie.Tipo_de_Equipo
                LEFT JOIN marcas           m  ON m.Codigo  = ie.Marca
                WHERE ie.Cliente = ? AND ie.Estado = 'terminado'
                ORDER BY ie.Fecha DESC, ie.Contador DESC
            ");
            $stmt->execute([$cli]);
            echo json_encode($stmt->fetchAll());
            break;

        // --------------------------------------------------
        // REVERTIR_COBRO: deshace el registro de cobro
        // --------------------------------------------------
        case 'revertir_cobro':
            $data   = json_decode(file_get_contents('php://input'), true);
            $contadores = array_map('intval', $data['contadores'] ?? []);
            if (empty($contadores)) { echo json_encode(['ok' => true]); break; }
            $ph = implode(',', array_fill(0, count($contadores), '?'));
            $pdo->prepare(
                "UPDATE Ingreso_de_Equipos
                 SET FechaC  = '1900-01-01',
                     Importe = 0
                 WHERE Contador IN ($ph)"
            )->execute($contadores);
            echo json_encode(['ok' => true]);
            break;

        // --------------------------------------------------
        // REGISTRAR_COBRO: setea FechaC=hoy e Importe=Presupuesto
        // --------------------------------------------------
        case 'registrar_cobro':
            $data   = json_decode(file_get_contents('php://input'), true);
            $contadores = array_map('intval', $data['contadores'] ?? []);
            if (empty($contadores)) { echo json_encode(['ok' => true]); break; }
            $ph  = implode(',', array_fill(0, count($contadores), '?'));
            $pdo->prepare(
                "UPDATE Ingreso_de_Equipos
                 SET FechaC  = CURDATE(),
                     Importe = Presupuesto
                 WHERE Contador IN ($ph)"
            )->execute($contadores);
            echo json_encode(['ok' => true]);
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
