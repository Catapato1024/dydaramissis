<?php
// api_terminal.php
session_start();

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Credentials: true');

$action = $_GET['action'] ?? 'registrar';

// Ruta de archivos de texto (en la misma carpeta que este PHP)
$FILE_COUNTER = __DIR__ . '/contador_sucursales.txt';
$FILE_MAP     = __DIR__ . '/terminales.json';

try {
    switch ($action) {
        case 'registrar':
            $data = json_decode(file_get_contents('php://input'), true);
            if (!is_array($data)) {
                throw new Exception('JSON inválido.');
            }

            $token = trim($data['token'] ?? '');
            if ($token === '') {
                throw new Exception('Token de terminal requerido.');
            }

            // 1) Leemos el mapa token -> id
            $map = [];
            if (file_exists($FILE_MAP)) {
                $json = file_get_contents($FILE_MAP);
                $tmp  = json_decode($json, true);
                if (is_array($tmp)) {
                    $map = $tmp;
                }
            }

            // 2) Si el token ya existe, devolvemos siempre el mismo id
            if (isset($map[$token])) {
                echo json_encode([
                    'ok'      => true,
                    'id'      => (int)$map[$token],
                    'message' => 'Terminal ya registrada (desde archivo)'
                ]);
                exit;
            }

            // 3) Leemos el contador actual desde el archivo de texto
            $lastId = 0;
            if (file_exists($FILE_COUNTER)) {
                $contenido = trim(file_get_contents($FILE_COUNTER));
                if ($contenido !== '') {
                    $lastId = (int)$contenido;
                }
            }

            // 4) Nuevo id
            $newId = $lastId + 1;

            // 5) Guardamos el nuevo contador en contador_sucursales.txt
            $fh = fopen($FILE_COUNTER, 'c+');
            if (!$fh) {
                throw new Exception('No se pudo abrir contador_sucursales.txt para escritura.');
            }
            if (!flock($fh, LOCK_EX)) {
                fclose($fh);
                throw new Exception('No se pudo bloquear contador_sucursales.txt.');
            }

            // Releemos por seguridad
            fseek($fh, 0);
            $contenido = trim(stream_get_contents($fh));
            if ($contenido !== '') {
                $lastId = (int)$contenido;
                $newId  = $lastId + 1;
            }

            // Escribimos el nuevo valor
            ftruncate($fh, 0);
            fseek($fh, 0);
            fwrite($fh, (string)$newId);
            fflush($fh);
            flock($fh, LOCK_UN);
            fclose($fh);

            // 6) Actualizamos el mapa token -> id
            $map[$token] = $newId;
            file_put_contents($FILE_MAP, json_encode($map, JSON_PRETTY_PRINT), LOCK_EX);

            echo json_encode([
                'ok'      => true,
                'id'      => $newId,
                'message' => 'Terminal registrada (archivo texto)'
            ]);
            exit;

        default:
            throw new Exception('Acción no soportada.');
    }

} catch (Throwable $e) {
    http_response_code(400);
    echo json_encode([
        'error'   => true,
        'message' => $e->getMessage(),
    ]);
}
