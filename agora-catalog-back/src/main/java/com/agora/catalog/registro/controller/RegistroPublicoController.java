package com.agora.catalog.registro.controller;

import com.agora.catalog.common.net.ClientIpResolver;
import com.agora.catalog.correo.service.EnviarCorreoService;
import com.agora.catalog.correo.service.PlantillasCorreo;
import com.agora.catalog.registro.dto.request.RegistroRequest;
import com.agora.catalog.registro.dto.response.PlanResponse;
import com.agora.catalog.registro.model.Plan;
import com.agora.catalog.registro.model.Solicitud;
import com.agora.catalog.registro.service.RegistrarSolicitudService;
import com.agora.catalog.usuario.repository.UsuarioRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.List;

/** Registro de negocios: sin login, por diseño (/public/** está abierto en SecurityConfig). */
@Slf4j
@RestController
@RequestMapping("/public/registro")
public class RegistroPublicoController {

    private final RegistrarSolicitudService registrarSolicitudService;
    private final EnviarCorreoService enviarCorreoService;
    private final PlantillasCorreo plantillas;
    private final UsuarioRepository usuarioRepository;
    private final ClientIpResolver clientIpResolver;

    public RegistroPublicoController(RegistrarSolicitudService registrarSolicitudService,
                                     EnviarCorreoService enviarCorreoService, PlantillasCorreo plantillas,
                                     UsuarioRepository usuarioRepository, ClientIpResolver clientIpResolver) {
        this.registrarSolicitudService = registrarSolicitudService;
        this.enviarCorreoService = enviarCorreoService;
        this.plantillas = plantillas;
        this.usuarioRepository = usuarioRepository;
        this.clientIpResolver = clientIpResolver;
    }

    @GetMapping("/planes")
    public List<PlanResponse> planes() {
        return Arrays.stream(Plan.values()).map(PlanResponse::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void registrar(@Valid @RequestBody RegistroRequest request, HttpServletRequest http) {
        String ip = clientIpResolver.resolve(http);
        if (request.sitioWeb() != null && !request.sitioWeb().isBlank()) {
            // Un bot llenó el campo oculto: responde igual que un registro real para no darle pistas.
            log.warn("[REGISTRO] campo trampa lleno desde {}; no se guarda", ip);
            return;
        }
        Solicitud s = registrarSolicitudService.registrar(request, ip);
        // Después de guardar, fuera de la transacción: si el correo falla, la solicitud igual queda.
        PlantillasCorreo.Correo recibida = plantillas.solicitudRecibida(s.plan());
        enviarCorreoService.enviar(null, "SOLICITUD_RECIBIDA", s.email(), recibida.asunto(), recibida.html());
        PlantillasCorreo.Correo nueva = plantillas.solicitudNueva(s);
        for (String superAdmin : usuarioRepository.emailsSuperAdminActivos()) {
            enviarCorreoService.enviar(null, "SOLICITUD_NUEVA", superAdmin, nueva.asunto(), nueva.html());
        }
    }
}
