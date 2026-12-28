-- ============================================================
-- V14 — solicitudes de registro de negocios nuevos
-- ============================================================
-- QUE HACE:    1 CREATE TABLE + 2 índices (aditivo)
-- DESTRUCTIVO: NO
-- TIPOS:       no cambia el tipo de ninguna columna existente
-- POR QUE:     un negocio se inscribe solo desde /registro (datos del local, responsable y plan de pago);
--              el super admin la aprueba o la rechaza. Al aprobarla se crean la empresa y su administrador.
--              El índice único parcial impide dos solicitudes pendientes con el mismo correo.
-- MEDIDO EN:   no medido (tabla nueva, vacía)
-- ============================================================

CREATE TABLE IF NOT EXISTS main.solicitud_registro (
    id              BIGSERIAL PRIMARY KEY,
    estado          VARCHAR(12)  NOT NULL DEFAULT 'PENDIENTE'
                    CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
    negocio         VARCHAR(120) NOT NULL,
    ciudad          VARCHAR(80)  NOT NULL,
    direccion       VARCHAR(200) NOT NULL,
    whatsapp        VARCHAR(15)  NOT NULL CHECK (whatsapp ~ '^[0-9]{10,15}$'),
    responsable     VARCHAR(120) NOT NULL,
    email           VARCHAR(160) NOT NULL,
    celular         VARCHAR(15)  NOT NULL CHECK (celular ~ '^[0-9]{10,15}$'),
    plan            VARCHAR(10)  NOT NULL CHECK (plan IN ('CONTADO', 'QUINCENAL', 'MENSUAL')),
    motivo_rechazo  VARCHAR(300),
    empresa_id      BIGINT       REFERENCES main.empresa (id),
    decidida_por    BIGINT       REFERENCES main.usuario (id),
    decidida_at     TIMESTAMPTZ,
    ip              VARCHAR(45),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_solicitud_registro_estado
    ON main.solicitud_registro (estado, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS ux_solicitud_registro_email_pendiente
    ON main.solicitud_registro (lower(email)) WHERE estado = 'PENDIENTE';
