package com.agora.catalog.registro.dto.response;

import com.agora.catalog.registro.model.Plan;

public record PlanResponse(String codigo, String nombre, long total, int cuotas, long valorCuota,
                           String frecuencia, String resumen, String incluye) {

    public static PlanResponse of(Plan p) {
        return new PlanResponse(p.name(), p.nombre(), p.total(), p.cuotas(), p.valorCuota(), p.frecuencia(),
                p.resumen(), Plan.INCLUYE);
    }
}
