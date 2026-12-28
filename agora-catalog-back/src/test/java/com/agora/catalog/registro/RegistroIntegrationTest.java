package com.agora.catalog.registro;

import com.agora.catalog.correo.service.SmtpSender;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.mockito.ArgumentCaptor;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Formulario público de registro de negocios, con el SMTP reemplazado por un mock. */
@SpringBootTest(properties = "settings.security.rate-limit-enabled=false")
@AutoConfigureMockMvc
@Transactional
class RegistroIntegrationTest {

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
    private String superEmail;

    @BeforeEach
    void datos() throws Exception {
        superEmail = "super-" + sufijo + "@prueba.local";
        jdbc.update("INSERT INTO main.usuario (nombre, email, password_hash, rol) VALUES ('S', ?, ?, 'SUPER_ADMIN')",
                superEmail, passwordEncoder.encode(CLAVE));
        String sesion = mvc.perform(post("/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + superEmail + "\",\"password\":\"" + CLAVE + "\"}"))
                .andReturn().getResponse().getContentAsString();
        mvc.perform(put("/superadmin/correo").header("Authorization", "Bearer " + JsonPath.read(sesion, "$.accessToken"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"host":"smtp.prueba.local","puerto":587,"usuario":"envios@prueba.local","password":"x",
                         "remitenteEmail":"envios@prueba.local","remitenteNombre":"Agorá Catalog",
                         "seguridad":"STARTTLS","activo":true}
                        """)).andExpect(status().isOk());
    }

    @Test
    void registraLaSolicitudPendienteYAvisaAlSolicitanteYAlSuperadmin() throws Exception {
        String email = "dueno-" + sufijo + "@prueba.local";
        registrar(email, "3001234567", "QUINCENAL", null).andExpect(status().isCreated());

        assertThat(jdbc.queryForObject("SELECT estado FROM main.solicitud_registro WHERE email = ?", String.class, email))
                .isEqualTo("PENDIENTE");
        assertThat(jdbc.queryForObject("SELECT whatsapp FROM main.solicitud_registro WHERE email = ?", String.class, email))
                .isEqualTo("573001234567");
        assertThat(jdbc.queryForObject("SELECT tipo FROM main.correo_envio WHERE destinatario = ?", String.class, email))
                .isEqualTo("SOLICITUD_RECIBIDA");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM main.correo_envio WHERE destinatario = ? AND tipo = 'SOLICITUD_NUEVA'",
                Integer.class, superEmail)).isEqualTo(1);

        // El correo va a una dirección que nadie verificó: no repite texto libre del formulario.
        ArgumentCaptor<String> html = ArgumentCaptor.forClass(String.class);
        verify(smtpSender).send(any(), any(), eq(email), any(), html.capture());
        assertThat(html.getValue()).doesNotContain("Ana P").doesNotContain("Salsamentaria " + sufijo).contains("Quincenal");
    }

    @Test
    void rechazaCorreoConSolicitudPendienteOConUsuario() throws Exception {
        String email = "dueno-" + sufijo + "@prueba.local";
        registrar(email, "3001234567", "CONTADO", null).andExpect(status().isCreated());
        registrar(email.toUpperCase(), "3001234567", "CONTADO", null).andExpect(status().isConflict());
        registrar(superEmail, "3001234567", "CONTADO", null).andExpect(status().isConflict());
    }

    @Test
    void elCampoTrampaRespondeComoSiNadaYNoGuarda() throws Exception {
        String email = "bot-" + sufijo + "@prueba.local";
        registrar(email, "3001234567", "MENSUAL", "https://spam.example").andExpect(status().isCreated());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM main.solicitud_registro WHERE email = ?", Integer.class, email))
                .isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM main.correo_envio WHERE destinatario = ?", Integer.class, email))
                .isZero();
    }

    @Test
    void validaCamposYPlan() throws Exception {
        String email = "dueno-" + sufijo + "@prueba.local";
        registrar(email, "12345", "CONTADO", null).andExpect(status().isBadRequest());
        registrar(email, "3001234567", "GRATIS", null).andExpect(status().isBadRequest());
    }

    @Test
    void listaLosTresPlanes() throws Exception {
        mvc.perform(get("/public/registro/planes"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[1].codigo").value("QUINCENAL"))
                .andExpect(jsonPath("$[1].total").value(2500000))
                .andExpect(jsonPath("$[1].cuotas").value(10))
                .andExpect(jsonPath("$[1].valorCuota").value(250000))
                .andExpect(jsonPath("$[0].total").value(2000000));
    }

    private ResultActions registrar(String email, String celular, String plan, String trampa) throws Exception {
        return mvc.perform(post("/public/registro").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"negocio":"Salsamentaria %s","ciudad":"Bucaramanga","direccion":"Calle 45 # 12-30",
                         "whatsapp":"3001234567","responsable":"Ana Pérez","email":"%s","celular":"%s",
                         "plan":"%s","sitioWeb":%s}
                        """.formatted(sufijo, email, celular, plan, trampa == null ? "null" : "\"" + trampa + "\"")));
    }
}
