package com.agora.catalog.registro.dto.request;

import com.agora.catalog.registro.model.Plan;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Formulario público de registro. {@code sitioWeb} es una trampa para bots: la pantalla no lo muestra. */
public record RegistroRequest(
        @NotBlank(message = "Escribe el nombre de tu negocio")
        @Size(max = 120, message = "El nombre del negocio puede tener hasta 120 caracteres")
        String negocio,

        @NotBlank(message = "Escribe la ciudad")
        @Size(max = 80, message = "La ciudad puede tener hasta 80 caracteres")
        String ciudad,

        @NotBlank(message = "Escribe la dirección del local")
        @Size(max = 200, message = "La dirección puede tener hasta 200 caracteres")
        String direccion,

        @NotBlank(message = "Escribe el WhatsApp del negocio")
        @Pattern(regexp = "^3[0-9]{9}$", message = "El WhatsApp debe ser un celular de 10 dígitos que empiece por 3")
        String whatsapp,

        @NotBlank(message = "Escribe tu nombre")
        @Size(max = 120, message = "Tu nombre puede tener hasta 120 caracteres")
        String responsable,

        @NotBlank(message = "Escribe tu correo")
        @Email(message = "El correo no es válido")
        @Size(max = 160, message = "El correo puede tener hasta 160 caracteres")
        String email,

        @NotBlank(message = "Escribe tu celular")
        @Pattern(regexp = "^3[0-9]{9}$", message = "El celular debe tener 10 dígitos y empezar por 3")
        String celular,

        @NotNull(message = "Elige un plan")
        Plan plan,

        String sitioWeb
) {
}
