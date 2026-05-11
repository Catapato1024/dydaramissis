<?php
header('Content-Type: application/json');
try {
    $pdo = new PDO('mysql:host=localhost;dbname=MasterDD;charset=utf8', 'root', '4491');
    $pdo->exec("TRUNCATE TABLE articulos");
    echo json_encode(['ok' => true, 'msg' => 'Tabla articulos vaciada']);
} catch(Exception $e) {
    echo json_encode(['error' => $e->getMessage()]);
}
