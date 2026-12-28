package com.agora.catalog.registro.service;

import com.agora.catalog.common.exception.DuplicateResourceException;
import com.agora.catalog.common.exception.ResourceNotFoundException;
import com.agora.catalog.empresa.dto.response.AdminCreadoResponse;
import com.agora.catalog.empresa.repository.EmpresaRepository;
import com.agora.catalog.empresa.service.CreateAdminEmpresaService;
import com.agora.catalog.empresa.service.SaveEmpresaService;
import com.agora.catalog.modulo.model.Modulo;
import com.agora.catalog.modulo.repository.ModuloRepository;
import com.agora.catalog.registro.model.EstadoSolicitud;
import com.agora.catalog.registro.model.Solicitud;
import com.agora.catalog.registro.repository.SolicitudRepository;
import com.agora.catalog.usuario.repository.UsuarioRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Aprobar una solicitud deja el negocio listo para entrar: empresa, contacto, administrador y módulos. */
@Service
public class AprobarSolicitudService {

    /** Lo que trae el plan de vinculación. La venta en ruta se activa aparte, a pedido del negocio. */
    static final List<Modulo> MODULOS = List.of(Modulo.PEDIDO_WHATSAPP, Modulo.IMPORTAR_EXCEL, Modulo.COLECCIONES,
            Modulo.ESTADISTICAS);

    public record Aprobado(Solicitud solicitud, AdminCreadoResponse admin, String linkPublico) {
    }

    private final SolicitudRepository solicitudRepository;
    private final UsuarioRepository usuarioRepository;
    private final EmpresaRepository empresaRepository;
    private final SaveEmpresaService saveEmpresaService;
    private final CreateAdminEmpresaService createAdminEmpresaService;
    private final ModuloRepository moduloRepository;

    public AprobarSolicitudService(SolicitudRepository solicitudRepository, UsuarioRepository usuarioRepository,
                                   EmpresaRepository empresaRepository, SaveEmpresaService saveEmpresaService,
                                   CreateAdminEmpresaService createAdminEmpresaService, ModuloRepository moduloRepository) {
        this.solicitudRepository = solicitudRepository;
        this.usuarioRepository = usuarioRepository;
        this.empresaRepository = empresaRepository;
        this.saveEmpresaService = saveEmpresaService;
        this.createAdminEmpresaService = createAdminEmpresaService;
        this.moduloRepository = moduloRepository;
    }

    @Transactional
    public Aprobado aprobar(long id, long superAdminId) {
        Solicitud s = pendiente(solicitudRepository, id);
        // Antes de crear nada: si el correo ya tiene cuenta, la solicitud queda pendiente y sin empresa a medias.
        if (usuarioRepository.existsByEmail(s.email())) {
            throw new DuplicateResourceException("Ya existe un usuario con el correo " + s.email()
                    + ". Rechaza la solicitud o pide al negocio otro correo.");
        }
        long empresaId = saveEmpresaService.create(s.negocio(), null);
        String direccion = s.direccion() + ", " + s.ciudad();
        empresaRepository.setContacto(empresaId, direccion.length() > 200 ? s.direccion() : direccion,
                s.whatsapp(), "Pedidos");
        AdminCreadoResponse admin = createAdminEmpresaService.create(empresaId, s.responsable(), s.email());
        for (Modulo m : MODULOS) {
            moduloRepository.set(empresaId, m, true);
        }
        solicitudRepository.aprobar(id, empresaId, superAdminId);
        String link = empresaRepository.findById(empresaId).orElseThrow().linkPublico();
        return new Aprobado(solicitudRepository.findById(id).orElseThrow(), admin, link);
    }

    /** Bloquea la fila y exige que siga pendiente: dos decisiones simultáneas no se pisan. */
    static Solicitud pendiente(SolicitudRepository repository, long id) {
        Solicitud s = repository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("La solicitud no existe"));
        if (s.estado() != EstadoSolicitud.PENDIENTE) {
            throw new DuplicateResourceException("Esta solicitud ya fue "
                    + (s.estado() == EstadoSolicitud.APROBADA ? "aprobada" : "rechazada"));
        }
        return s;
    }
}
