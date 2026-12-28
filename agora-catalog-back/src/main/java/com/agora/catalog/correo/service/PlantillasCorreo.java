package com.agora.catalog.correo.service;

import com.agora.catalog.registro.model.Plan;
import com.agora.catalog.registro.model.Solicitud;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.util.HtmlUtils;

/**
 * Plantillas HTML de los correos de la plataforma. Estilos en línea y tablas: es lo único que
 * respetan Gmail y Outlook. Todo valor que entra se escapa.
 */
@Component
public class PlantillasCorreo {

    public record Correo(String asunto, String html) {
    }

    private final String frontendUrl;

    public PlantillasCorreo(@Value("${settings.frontend-url}") String frontendUrl) {
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    public Correo bienvenida(String nombre, String empresa, String email, String passwordTemporal) {
        return bienvenida(nombre, empresa, email, passwordTemporal, null);
    }

    /** Con plan: el negocio llegó por el registro y se le recuerda lo que eligió. */
    public Correo bienvenida(String nombre, String empresa, String email, String passwordTemporal, Plan plan) {
        String login = frontendUrl + "/login";
        String detallePlan = plan == null ? "" : """
                <p style="margin:0 0 16px">Tu plan: <b>%s</b>, %s. Incluye %s.</p>
                """.formatted(esc(plan.nombre()), esc(plan.resumen()), esc(Plan.INCLUYE.toLowerCase()));
        String cuerpo = """
                <p style="margin:0 0 16px">Hola, %s:</p>
                <p style="margin:0 0 16px">Ya puedes administrar el catálogo de <b>%s</b> en Agorá Catalog:
                productos, precios, ofertas y fotos.</p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#F6F2EA;border-radius:10px;width:100%%">
                  <tr><td style="padding:16px 18px;font-size:14px;line-height:1.7">
                    Correo: <b>%s</b><br>
                    Contraseña temporal: <b style="font-family:Consolas,monospace;font-size:16px">%s</b>
                  </td></tr>
                </table>
                <p style="margin:0 0 24px">Al entrar te pediremos que elijas una contraseña propia.</p>
                %s%s
                """.formatted(esc(nombre), esc(empresa), esc(email), esc(passwordTemporal), detallePlan,
                boton("Ingresar a mi panel", login));
        // Sin saltos de línea en el asunto: es una cabecera del correo.
        return new Correo("Tu acceso a Agorá Catalog — " + empresa.replaceAll("[\r\n]+", " "), marco(cuerpo));
    }

    /** Al negocio que se inscribió: recibimos tu solicitud y qué sigue. */
    public Correo solicitudRecibida(Plan plan) {
        // Va a un correo que nadie verificó: sin texto libre del formulario, para que no sirva de spam con nuestro remitente.
        String cuerpo = """
                <p style="margin:0 0 16px">Hola:</p>
                <p style="margin:0 0 16px">Recibimos tu solicitud para tener tu catálogo en Agorá Catalog.</p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#F6F2EA;border-radius:10px;width:100%%">
                  <tr><td style="padding:16px 18px;font-size:14px;line-height:1.7">
                    Plan elegido: <b>%s</b><br>%s<br>
                    Incluye: %s.
                  </td></tr>
                </table>
                <p style="margin:0">La revisamos y te escribimos a este correo con tu acceso al panel, por lo general en menos de un día hábil.</p>
                """.formatted(esc(plan.nombre()), esc(plan.resumen()), esc(Plan.INCLUYE));
        return new Correo("Recibimos tu solicitud — Agorá Catalog", marco(cuerpo));
    }

    /** Al negocio cuya solicitud no se aprobó. El motivo es opcional. */
    public Correo solicitudRechazada(String responsable, String negocio, String motivo) {
        String detalle = motivo == null || motivo.isBlank() ? "" : """
                <p style="margin:0 0 16px">Motivo: %s</p>
                """.formatted(esc(motivo));
        String cuerpo = """
                <p style="margin:0 0 16px">Hola, %s:</p>
                <p style="margin:0 0 16px">Revisamos la solicitud de <b>%s</b> y por ahora no pudimos aprobarla.</p>
                %s<p style="margin:0">Si crees que es un error o quieres intentarlo de nuevo, responde este correo.</p>
                """.formatted(esc(responsable), esc(negocio), detalle);
        return new Correo("Tu solicitud en Agorá Catalog", marco(cuerpo));
    }

    /** Al super admin: hay una solicitud por revisar. */
    public Correo solicitudNueva(Solicitud s) {
        String cuerpo = """
                <p style="margin:0 0 16px">Llegó una solicitud de registro nueva.</p>
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#F6F2EA;border-radius:10px;width:100%%">
                  <tr><td style="padding:16px 18px;font-size:14px;line-height:1.7">
                    Negocio: <b>%s</b> (%s)<br>
                    Dirección: %s<br>
                    Responsable: %s · %s · %s<br>
                    Plan: <b>%s</b> — %s
                  </td></tr>
                </table>
                %s
                """.formatted(esc(s.negocio()), esc(s.ciudad()), esc(s.direccion()), esc(s.responsable()),
                esc(s.email()), esc(s.celular()), esc(s.plan().nombre()), esc(s.plan().resumen()),
                boton("Revisar solicitudes", frontendUrl + "/superadmin/solicitudes"));
        return new Correo("Solicitud de registro: " + s.negocio().replaceAll("[\r\n]+", " "), marco(cuerpo));
    }

    public Correo prueba() {
        String cuerpo = """
                <p style="margin:0 0 16px">Este es un correo de prueba.</p>
                <p style="margin:0">Si lo estás leyendo, el proveedor de correo de Agorá Catalog quedó bien configurado.</p>
                """;
        return new Correo("Prueba del proveedor de correo — Agorá Catalog", marco(cuerpo));
    }

    private static String boton(String texto, String url) {
        return """
                <a href="%s" style="display:inline-block;background:#1C1814;color:#ffffff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:10px">%s</a>
                """.formatted(esc(url), esc(texto));
    }

    private static String marco(String cuerpo) {
        return """
                <!doctype html>
                <html lang="es"><body style="margin:0;padding:24px 12px;background:#F6F2EA;font-family:Arial,Helvetica,sans-serif;color:#1C1814">
                <table role="presentation" cellpadding="0" cellspacing="0" align="center" style="max-width:520px;width:100%%;background:#ffffff;border:1px solid #ECE6DC;border-radius:16px">
                  <tr><td style="padding:28px 28px 8px;font-family:Georgia,'Times New Roman',serif;font-size:22px;font-weight:700">Agorá <span style="color:#B07A1E;font-style:italic">Catalog</span></td></tr>
                  <tr><td style="padding:12px 28px 28px;font-size:15px;line-height:1.55">%s</td></tr>
                </table>
                <p style="text-align:center;color:#776D63;font-size:12px;margin:16px 0 0">Correo automático de Agorá Catalog.</p>
                </body></html>
                """.formatted(cuerpo);
    }

    private static String esc(String value) {
        return HtmlUtils.htmlEscape(value == null ? "" : value);
    }
}
