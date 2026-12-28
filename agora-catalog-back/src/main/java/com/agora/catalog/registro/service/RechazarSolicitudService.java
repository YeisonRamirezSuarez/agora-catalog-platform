package com.agora.catalog.registro.service;

import com.agora.catalog.registro.model.Solicitud;
import com.agora.catalog.registro.repository.SolicitudRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RechazarSolicitudService {

    private final SolicitudRepository repository;

    public RechazarSolicitudService(SolicitudRepository repository) {
        this.repository = repository;
    }

    @Transactional
    public Solicitud rechazar(long id, String motivo, long superAdminId) {
        AprobarSolicitudService.pendiente(repository, id);
        repository.rechazar(id, motivo == null || motivo.isBlank() ? null : motivo.trim(), superAdminId);
        return repository.findById(id).orElseThrow();
    }
}
