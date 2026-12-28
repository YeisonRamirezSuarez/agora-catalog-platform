package com.agora.catalog.registro.dto.response;

import com.agora.catalog.registro.model.Solicitud;

import java.time.OffsetDateTime;

public record SolicitudResponse(long id, String estado, String negocio, String ciudad, String direccion,
                                String whatsapp, String responsable, String email, String celular,
                                String plan, String planNombre, String planResumen, String motivoRechazo,
                                Long empresaId, OffsetDateTime decididaAt, OffsetDateTime createdAt) {

    public static SolicitudResponse of(Solicitud s) {
        return new SolicitudResponse(s.id(), s.estado().name(), s.negocio(), s.ciudad(), s.direccion(), s.whatsapp(),
                s.responsable(), s.email(), s.celular(), s.plan().name(), s.plan().nombre(), s.plan().resumen(),
                s.motivoRechazo(), s.empresaId(), s.decididaAt(), s.createdAt());
    }
}
