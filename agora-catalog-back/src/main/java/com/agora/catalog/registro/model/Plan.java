package com.agora.catalog.registro.model;

import java.text.NumberFormat;
import java.util.Locale;

/** Planes de vinculación: el mismo servicio, pagado de contado o a plazos. */
public enum Plan {

    CONTADO("De contado", 2_000_000L, 1, "un pago"),
    QUINCENAL("Quincenal", 2_500_000L, 10, "quincenal"),
    MENSUAL("Mensual", 2_500_000L, 5, "mensual");

    public static final String INCLUYE =
            "Soporte y acompañamiento en la vinculación y el alistamiento del inventario de tu local";

    private final String nombre;
    private final long total;
    private final int cuotas;
    private final String frecuencia;

    Plan(String nombre, long total, int cuotas, String frecuencia) {
        this.nombre = nombre;
        this.total = total;
        this.cuotas = cuotas;
        this.frecuencia = frecuencia;
    }

    public String nombre() { return nombre; }
    public long total() { return total; }
    public int cuotas() { return cuotas; }
    public long valorCuota() { return total / cuotas; }
    public String frecuencia() { return frecuencia; }

    /** «$2.000.000 en un solo pago» o «$2.500.000 en 10 quincenas de $250.000». */
    public String resumen() {
        return switch (this) {
            case CONTADO -> pesos(total) + " en un solo pago";
            case QUINCENAL -> pesos(total) + " en " + cuotas + " quincenas de " + pesos(valorCuota());
            case MENSUAL -> pesos(total) + " en " + cuotas + " meses de " + pesos(valorCuota());
        };
    }

    public static String pesos(long valor) {
        return "$" + NumberFormat.getIntegerInstance(Locale.of("es", "CO")).format(valor);
    }
}
