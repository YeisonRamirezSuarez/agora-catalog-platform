package com.agora.catalog.registro.dto.response;

/** {@code passwordTemporal} solo viaja si el correo de bienvenida no salió: el super admin la entrega a mano. */
public record AprobacionResponse(SolicitudResponse solicitud, String linkPublico, boolean correoEnviado,
                                 String correoError, String passwordTemporal) {
}
