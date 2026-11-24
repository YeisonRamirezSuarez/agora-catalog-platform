-- ============================================================
-- V13 — el pedido guarda cómo se llamaba la presentación vendida
-- ============================================================
-- QUE HACE:    1 ALTER TABLE ADD COLUMN (aditivo)
-- DESTRUCTIVO: NO
-- TIPOS:       no cambia el tipo de ninguna columna
-- POR QUE:     la presentación principal se guarda con presentacion en NULL, así que dos productos con
--              el mismo nombre («Queso» por libra y «Queso» en bloque) salían iguales en el comprobante
--              y en WhatsApp. No se llenan los pedidos viejos: el catálogo pudo cambiar desde entonces.
-- MEDIDO EN:   no medido
-- ============================================================

ALTER TABLE main.pedido_tienda_item ADD COLUMN IF NOT EXISTS etiqueta VARCHAR(60);
