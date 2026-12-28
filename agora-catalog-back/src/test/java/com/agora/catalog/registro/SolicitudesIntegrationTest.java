package com.agora.catalog.registro;

import com.agora.catalog.correo.service.SmtpSender;
import com.jayway.jsonpath.JsonPath;
import jakarta.mail.MessagingException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.nullValue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Revisión de solicitudes por el super admin: aprobar crea todo, rechazar avisa. SMTP reemplazado por un mock. */
@SpringBootTest(properties = "settings.security.rate-limit-enabled=false")
@AutoConfigureMockMvc
@Transactional
class SolicitudesIntegrationTest {

    private static final String CLAVE = "Clave1234";

    @Autowired
    private MockMvc mvc;
    @Autowired
    private JdbcTemplate jdbc;
    @Autowired
    private PasswordEncoder passwordEncoder;
    @MockitoBean
    private SmtpSender smtpSender;

    private final String sufijo = UUID.randomUUID().toString().substring(0, 8);
    private String superToken;

    @BeforeEach
    void datos() throws Exception {
        String email = "super-" + sufijo + "@prueba.local";
        jdbc.update("INSERT INTO main.usuario (nombre, email, password_hash, rol) VALUES ('S', ?, ?, 'SUPER_ADMIN')",
                email, passwordEncoder.encode(CLAVE));
        superToken = "Bearer " + login(email);
        mvc.perform(put("/superadmin/correo").header("Authorization", superToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"host":"smtp.prueba.local","puerto":587,"usuario":"envios@prueba.local","password":"x",
                         "remitenteEmail":"envios@prueba.local","remitenteNombre":"Agorá Catalog",
                         "seguridad":"STARTTLS","activo":true}
                        """)).andExpect(status().isOk());
    }

    @Test
    void apruebaYDejaTodoListo() throws Exception {
        String email = "dueno-" + sufijo + "@prueba.local";
        long id = solicitud("Frutería " + sufijo, email, "QUINCENAL");

        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", superToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.solicitud.estado").value("APROBADA"))
                .andExpect(jsonPath("$.correoEnviado").value(true))
                .andExpect(jsonPath("$.passwordTemporal").value(nullValue()))
                .andExpect(jsonPath("$.linkPublico").value(containsString("/c/fruteria-" + sufijo + "-")));

        Long empresaId = jdbc.queryForObject("SELECT empresa_id FROM main.solicitud_registro WHERE id = ?", Long.class, id);
        assertThat(empresaId).isNotNull();
        assertThat(jdbc.queryForObject("SELECT nombre FROM main.empresa WHERE id = ?", String.class, empresaId))
                .isEqualTo("Frutería " + sufijo);
        assertThat(jdbc.queryForObject("SELECT direccion FROM main.empresa WHERE id = ?", String.class, empresaId))
                .contains("Calle 45 # 12-30");
        assertThat(jdbc.queryForObject("SELECT numero FROM main.empresa_whatsapp WHERE empresa_id = ?", String.class, empresaId))
                .isEqualTo("573001234567");
        assertThat(jdbc.queryForObject("SELECT debe_cambiar_password FROM main.usuario WHERE email = ?", Boolean.class, email))
                .isTrue();
        List<String> modulos = jdbc.queryForList(
                "SELECT modulo FROM main.empresa_modulo WHERE empresa_id = ? AND activo ORDER BY modulo", String.class, empresaId);
        assertThat(modulos).containsExactly("COLECCIONES", "ESTADISTICAS", "IMPORTAR_EXCEL", "PEDIDO_WHATSAPP");
        String asunto = jdbc.queryForObject(
                "SELECT asunto FROM main.correo_envio WHERE destinatario = ? AND tipo = 'BIENVENIDA'", String.class, email);
        assertThat(asunto).contains("Frutería " + sufijo);
    }

    @Test
    void laBienvenidaMencionaElPlan() throws Exception {
        String email = "dueno-" + sufijo + "@prueba.local";
        long id = solicitud("Frutería " + sufijo, email, "MENSUAL");
        org.mockito.ArgumentCaptor<String> html = org.mockito.ArgumentCaptor.forClass(String.class);
        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", superToken))
                .andExpect(status().isOk());
        org.mockito.Mockito.verify(smtpSender).send(any(), any(), org.mockito.ArgumentMatchers.eq(email), any(), html.capture());
        assertThat(html.getValue()).contains("5 meses de $500.000");
    }

    @Test
    void sinCorreoDevuelveLaContrasena() throws Exception {
        doThrow(new MessagingException("SMTP caído")).when(smtpSender).send(any(), any(), any(), any(), any());
        long id = solicitud("Frutería " + sufijo, "dueno-" + sufijo + "@prueba.local", "CONTADO");
        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", superToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.correoEnviado").value(false))
                .andExpect(jsonPath("$.passwordTemporal").isString());
    }

    @Test
    void aprobarDosVecesResponde409() throws Exception {
        long id = solicitud("Frutería " + sufijo, "dueno-" + sufijo + "@prueba.local", "CONTADO");
        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", superToken))
                .andExpect(status().isOk());
        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", superToken))
                .andExpect(status().isConflict());
    }

    @Test
    void rechazarUnaAprobadaResponde409() throws Exception {
        long id = solicitud("Frutería " + sufijo, "dueno-" + sufijo + "@prueba.local", "CONTADO");
        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", superToken))
                .andExpect(status().isOk());
        rechazar(id, "{}").andExpect(status().isConflict());
    }

    @Test
    void correoYaUsadoNoApruebaYQuedaPendiente() throws Exception {
        String email = "dueno-" + sufijo + "@prueba.local";
        jdbc.update("INSERT INTO main.usuario (nombre, email, password_hash, rol) VALUES ('Otro', ?, 'x', 'SUPER_ADMIN')", email);
        long id = solicitud("Frutería " + sufijo, email, "CONTADO");
        int empresasAntes = jdbc.queryForObject("SELECT count(*) FROM main.empresa", Integer.class);

        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", superToken))
                .andExpect(status().isConflict());

        assertThat(jdbc.queryForObject("SELECT estado FROM main.solicitud_registro WHERE id = ?", String.class, id))
                .isEqualTo("PENDIENTE");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM main.empresa", Integer.class)).isEqualTo(empresasAntes);
    }

    @Test
    void nombreRepetidoUsaSlugConSufijo() throws Exception {
        jdbc.update("INSERT INTO main.empresa (nombre, slug, public_hash) VALUES (?, ?, ?)",
                "Tienda " + sufijo, "tienda-" + sufijo, "h" + sufijo.substring(1));
        long id = solicitud("Tienda " + sufijo, "dueno-" + sufijo + "@prueba.local", "CONTADO");
        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", superToken))
                .andExpect(status().isOk());
        assertThat(jdbc.queryForObject(
                "SELECT e.slug FROM main.empresa e JOIN main.solicitud_registro s ON s.empresa_id = e.id WHERE s.id = ?",
                String.class, id)).isEqualTo("tienda-" + sufijo + "-2");
    }

    @Test
    void rechazaConMotivoYAvisa() throws Exception {
        String email = "dueno-" + sufijo + "@prueba.local";
        long id = solicitud("Frutería " + sufijo, email, "CONTADO");
        rechazar(id, "{\"motivo\":\"No pudimos verificar el local\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.solicitud.estado").value("RECHAZADA"))
                .andExpect(jsonPath("$.correoEnviado").value(true));
        assertThat(jdbc.queryForObject("SELECT motivo_rechazo FROM main.solicitud_registro WHERE id = ?", String.class, id))
                .isEqualTo("No pudimos verificar el local");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM main.correo_envio WHERE destinatario = ? AND tipo = 'SOLICITUD_RECHAZADA'",
                Integer.class, email)).isEqualTo(1);
    }

    @Test
    void listaFiltraYCuenta() throws Exception {
        long pendiente = solicitud("Uno " + sufijo, "uno-" + sufijo + "@prueba.local", "CONTADO");
        long rechazada = solicitud("Dos " + sufijo, "dos-" + sufijo + "@prueba.local", "MENSUAL");
        rechazar(rechazada, "{}").andExpect(status().isOk());

        mvc.perform(get("/superadmin/solicitudes").param("estado", "PENDIENTE").param("q", "uno-" + sufijo)
                        .header("Authorization", superToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(pendiente))
                .andExpect(jsonPath("$.content[0].planResumen").value("$2.000.000 en un solo pago"));
        mvc.perform(get("/superadmin/solicitudes").param("estado", "RECHAZADA").param("q", sufijo)
                        .header("Authorization", superToken))
                .andExpect(jsonPath("$.totalElements").value(1));
        String conteos = mvc.perform(get("/superadmin/solicitudes/conteos").header("Authorization", superToken))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        int pendientes = JsonPath.read(conteos, "$.pendientes");
        int rechazadas = JsonPath.read(conteos, "$.rechazadas");
        int todas = JsonPath.read(conteos, "$.todas");
        assertThat(pendientes).isGreaterThanOrEqualTo(1);
        assertThat(rechazadas).isGreaterThanOrEqualTo(1);
        assertThat(todas).isEqualTo(pendientes + rechazadas + (int) JsonPath.read(conteos, "$.aprobadas"));
        mvc.perform(get("/superadmin/solicitudes/" + pendiente).header("Authorization", superToken))
                .andExpect(jsonPath("$.negocio").value("Uno " + sufijo));
    }

    @Test
    void adminEmpresaRecibe403() throws Exception {
        long empresaId = jdbc.queryForObject("INSERT INTO main.empresa (nombre, slug, public_hash) VALUES (?, ?, ?) RETURNING id",
                Long.class, "Tienda " + sufijo, "tienda-" + sufijo, "h" + sufijo.substring(1));
        String email = "admin-" + sufijo + "@prueba.local";
        jdbc.update("INSERT INTO main.usuario (empresa_id, nombre, email, password_hash, rol) VALUES (?, 'A', ?, ?, 'ADMIN_EMPRESA')",
                empresaId, email, passwordEncoder.encode(CLAVE));
        long id = solicitud("Frutería " + sufijo, "dueno-" + sufijo + "@prueba.local", "CONTADO");
        String token = "Bearer " + login(email);
        mvc.perform(get("/superadmin/solicitudes").header("Authorization", token)).andExpect(status().isForbidden());
        mvc.perform(post("/superadmin/solicitudes/" + id + "/aprobar").header("Authorization", token))
                .andExpect(status().isForbidden());
    }

    private long solicitud(String negocio, String email, String plan) {
        return jdbc.queryForObject("""
                INSERT INTO main.solicitud_registro (negocio, ciudad, direccion, whatsapp, responsable, email, celular, plan)
                VALUES (?, 'Bucaramanga', 'Calle 45 # 12-30', '573001234567', 'Ana Pérez', ?, '3001234567', ?) RETURNING id
                """, Long.class, negocio, email, plan);
    }

    private org.springframework.test.web.servlet.ResultActions rechazar(long id, String body) throws Exception {
        return mvc.perform(post("/superadmin/solicitudes/" + id + "/rechazar").header("Authorization", superToken)
                .contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private String login(String email) throws Exception {
        String sesion = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + CLAVE + "\"}"))
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(sesion, "$.accessToken");
    }
}
