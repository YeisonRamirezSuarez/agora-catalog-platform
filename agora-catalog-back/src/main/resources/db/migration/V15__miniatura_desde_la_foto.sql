-- ============================================================
-- V15 — la miniatura del producto sale de su foto
-- ============================================================
-- QUE HACE:    1 UPDATE de producto.imagen_thumb_url
-- DESTRUCTIVO: SI, pisa imagen_thumb_url. No cambia lo que se ve: la dirección nueva es la versión de 400 px de la
--              misma foto, que el backend crea sola. El archivo de la miniatura vieja queda en el disco, sin uso.
-- TIPOS:       no cambia el tipo de ninguna columna
-- POR QUE:     cada producto guardaba dos archivos de la misma foto, en el disco o en el bucket.
-- MEDIDO EN:   local — 25 filas afectadas de 26
-- ============================================================

UPDATE main.producto
   SET imagen_thumb_url = regexp_replace(imagen_url, '\.jpg$', '-400.jpg')
 WHERE imagen_url IS NOT NULL
   AND imagen_thumb_url IS DISTINCT FROM regexp_replace(imagen_url, '\.jpg$', '-400.jpg');
