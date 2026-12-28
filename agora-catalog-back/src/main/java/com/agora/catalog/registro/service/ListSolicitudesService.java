package com.agora.catalog.registro.service;

import com.agora.catalog.common.dto.PageResponse;
import com.agora.catalog.common.exception.ResourceNotFoundException;
import com.agora.catalog.registro.dto.response.ConteosResponse;
import com.agora.catalog.registro.dto.response.SolicitudResponse;
import com.agora.catalog.registro.model.EstadoSolicitud;
import com.agora.catalog.registro.repository.SolicitudRepository;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class ListSolicitudesService {

    private final SolicitudRepository repository;

    public ListSolicitudesService(SolicitudRepository repository) {
        this.repository = repository;
    }

    public PageResponse<SolicitudResponse> list(EstadoSolicitud estado, String q, int page, int size) {
        int pagina = Math.max(page, 0), tamano = Math.min(Math.max(size, 1), 100);
        return PageResponse.of(repository.page(estado, q, pagina, tamano).stream().map(SolicitudResponse::of).toList(),
                repository.count(estado, q), pagina, tamano);
    }

    public ConteosResponse conteos() {
        Map<EstadoSolicitud, Integer> c = repository.conteos();
        int p = c.get(EstadoSolicitud.PENDIENTE), a = c.get(EstadoSolicitud.APROBADA), r = c.get(EstadoSolicitud.RECHAZADA);
        return new ConteosResponse(p, a, r, p + a + r);
    }

    public SolicitudResponse get(long id) {
        return repository.findById(id).map(SolicitudResponse::of)
                .orElseThrow(() -> new ResourceNotFoundException("La solicitud no existe"));
    }
}
