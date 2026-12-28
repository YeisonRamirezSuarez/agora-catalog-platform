package com.agora.catalog.registro.dto.request;

import jakarta.validation.constraints.Size;

public record RechazoRequest(
        @Size(max = 300, message = "El motivo puede tener hasta 300 caracteres")
        String motivo
) {
}
