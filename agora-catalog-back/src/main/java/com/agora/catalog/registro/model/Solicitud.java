package com.agora.catalog.registro.model;

import java.time.OffsetDateTime;

public record Solicitud(long id, EstadoSolicitud estado, String negocio, String ciudad, String direccion,
                        String whatsapp, String responsable, String email, String celular, Plan plan,
                        String motivoRechazo, Long empresaId, OffsetDateTime decididaAt, OffsetDateTime createdAt) {
}
