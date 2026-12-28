package com.agora.catalog.registro.service;

import com.agora.catalog.common.exception.DuplicateResourceException;
import com.agora.catalog.registro.dto.request.RegistroRequest;
import com.agora.catalog.registro.model.NuevaSolicitud;
import com.agora.catalog.registro.model.Solicitud;
import com.agora.catalog.registro.repository.SolicitudRepository;
import com.agora.catalog.usuario.repository.UsuarioRepository;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RegistrarSolicitudService {

    private final SolicitudRepository solicitudRepository;
    private final UsuarioRepository usuarioRepository;

    public RegistrarSolicitudService(SolicitudRepository solicitudRepository, UsuarioRepository usuarioRepository) {
        this.solicitudRepository = solicitudRepository;
        this.usuarioRepository = usuarioRepository;
    }

    @Transactional
    public Solicitud registrar(RegistroRequest r, String ip) {
        String email = r.email().trim().toLowerCase();
        if (usuarioRepository.existsByEmail(email)) {
            throw new DuplicateResourceException("Ya existe una cuenta con el correo " + email + ". Inicia sesión.");
        }
        String pendiente = "Ya hay una solicitud pendiente con el correo " + email + ". Te escribiremos pronto.";
        if (solicitudRepository.existePendiente(email)) {
            throw new DuplicateResourceException(pendiente);
        }
        // WhatsApp con indicativo de Colombia, como lo guarda la configuración del catálogo.
        NuevaSolicitud nueva = new NuevaSolicitud(r.negocio().trim(), r.ciudad().trim(), r.direccion().trim(),
                "57" + r.whatsapp(), r.responsable().trim(), email, r.celular(), r.plan());
        try {
            long id = solicitudRepository.insert(nueva, ip);
            return solicitudRepository.findById(id).orElseThrow();
        } catch (DuplicateKeyException carrera) {
            // Dos envíos del mismo correo al mismo tiempo: el índice único parcial frena el segundo.
            throw new DuplicateResourceException(pendiente);
        }
    }
}
