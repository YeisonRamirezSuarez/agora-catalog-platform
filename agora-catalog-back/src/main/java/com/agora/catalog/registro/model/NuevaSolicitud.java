package com.agora.catalog.registro.model;

public record NuevaSolicitud(String negocio, String ciudad, String direccion, String whatsapp,
                             String responsable, String email, String celular, Plan plan) {
}
