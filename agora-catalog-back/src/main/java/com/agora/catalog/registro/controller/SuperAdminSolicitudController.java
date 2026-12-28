package com.agora.catalog.registro.controller;

import com.agora.catalog.auth.model.UsuarioPrincipal;
import com.agora.catalog.common.dto.PageResponse;
import com.agora.catalog.correo.service.EnviarCorreoService;
import com.agora.catalog.correo.service.PlantillasCorreo;
import com.agora.catalog.registro.dto.request.RechazoRequest;
import com.agora.catalog.registro.dto.response.AprobacionResponse;
import com.agora.catalog.registro.dto.response.ConteosResponse;
import com.agora.catalog.registro.dto.response.RechazoResponse;
import com.agora.catalog.registro.dto.response.SolicitudResponse;
import com.agora.catalog.registro.model.EstadoSolicitud;
import com.agora.catalog.registro.model.Solicitud;
import com.agora.catalog.registro.service.AprobarSolicitudService;
import com.agora.catalog.registro.service.ListSolicitudesService;
import com.agora.catalog.registro.service.RechazarSolicitudService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Solicitudes de registro: el super admin las revisa, aprueba o rechaza. */
@RestController
@RequestMapping("/superadmin/solicitudes")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class SuperAdminSolicitudController {

    private final ListSolicitudesService listSolicitudesService;
    private final AprobarSolicitudService aprobarSolicitudService;
    private final RechazarSolicitudService rechazarSolicitudService;
    private final EnviarCorreoService enviarCorreoService;
    private final PlantillasCorreo plantillas;

    public SuperAdminSolicitudController(ListSolicitudesService listSolicitudesService,
                                         AprobarSolicitudService aprobarSolicitudService,
                                         RechazarSolicitudService rechazarSolicitudService,
                                         EnviarCorreoService enviarCorreoService, PlantillasCorreo plantillas) {
        this.listSolicitudesService = listSolicitudesService;
        this.aprobarSolicitudService = aprobarSolicitudService;
        this.rechazarSolicitudService = rechazarSolicitudService;
        this.enviarCorreoService = enviarCorreoService;
        this.plantillas = plantillas;
    }

    @GetMapping
    public PageResponse<SolicitudResponse> list(@RequestParam(required = false) EstadoSolicitud estado,
                                                @RequestParam(required = false) String q,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "20") int size) {
        return listSolicitudesService.list(estado, q, page, size);
    }

    @GetMapping("/conteos")
    public ConteosResponse conteos() {
        return listSolicitudesService.conteos();
    }

    @GetMapping("/{id}")
    public SolicitudResponse get(@PathVariable long id) {
        return listSolicitudesService.get(id);
    }

    @PostMapping("/{id}/aprobar")
    public AprobacionResponse aprobar(@PathVariable long id, @AuthenticationPrincipal UsuarioPrincipal principal) {
        AprobarSolicitudService.Aprobado a = aprobarSolicitudService.aprobar(id, principal.id());
        Solicitud s = a.solicitud();
        // Fuera de la transacción: si el correo falla, el negocio igual queda creado y la pantalla muestra
        // la contraseña temporal para entregarla a mano.
        PlantillasCorreo.Correo correo = plantillas.bienvenida(a.admin().nombre(), s.negocio(), a.admin().email(),
                a.admin().passwordTemporal(), s.plan());
        EnviarCorreoService.Resultado r = enviarCorreoService.enviar(s.empresaId(), "BIENVENIDA", a.admin().email(),
                correo.asunto(), correo.html());
        return new AprobacionResponse(SolicitudResponse.of(s), a.linkPublico(), r.enviado(), r.error(),
                r.enviado() ? null : a.admin().passwordTemporal());
    }

    @PostMapping("/{id}/rechazar")
    public RechazoResponse rechazar(@PathVariable long id, @Valid @RequestBody RechazoRequest request,
                                    @AuthenticationPrincipal UsuarioPrincipal principal) {
        Solicitud s = rechazarSolicitudService.rechazar(id, request.motivo(), principal.id());
        PlantillasCorreo.Correo correo = plantillas.solicitudRechazada(s.responsable(), s.negocio(), s.motivoRechazo());
        EnviarCorreoService.Resultado r = enviarCorreoService.enviar(null, "SOLICITUD_RECHAZADA", s.email(),
                correo.asunto(), correo.html());
        return new RechazoResponse(SolicitudResponse.of(s), r.enviado());
    }
}
