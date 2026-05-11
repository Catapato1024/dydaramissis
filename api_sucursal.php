<?php
// api_sucursal.php
header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: *");

// Archivo donde se guarda el último número de sucursal asignado
$archivo = "contador_sucursales.txt";

if (!file_exists($archivo)) {
    // si es la primera vez, empezamos en 0
    file_put_contents($archivo, "0");
}

// Leer valor actual
$actual = (int)file_get_contents($archivo);

// Calcular siguiente
$nuevo = $actual + 1;

// Guardar nuevo valor en el archivo
file_put_contents($archivo, (string)$nuevo);

// Devolver la sucursal con 4 dígitos (0001, 0002, ...)
$sucursal = str_pad($nuevo, 4, "0", STR_PAD_LEFT);

echo json_encode([
    "sucursal" => $Sucursal = $sucursal,
]);
