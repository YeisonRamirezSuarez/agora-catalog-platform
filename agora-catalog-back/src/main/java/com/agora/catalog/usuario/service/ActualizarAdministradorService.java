package com.agora.catalog.usuario.service;

import com.agora.catalog.common.exception.DuplicateResourceException;
import com.agora.catalog.common.exception.ResourceNotFoundException;
import com.agora.catalog.usuario.model.Rol;
import com.agora.catalog.usuario.model.Usuario;
import com.agora.catalog.usuario.repository.UsuarioRepository;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * El super admin corrige el nombre o el correo de un administrador. El correo es con el que entra; sus
 * sesiones siguen abiertas porque el token lleva el id, no el correo.
 */
@Service
public class ActualizarAdministradorService {

    private final UsuarioRepository usuarioRepository;

    public ActualizarAdministradorService(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    @Transactional
    public void actualizar(long usuarioId, String nombre, String email) {
        Usuario u = usuarioRepository.findById(usuarioId)
                .orElseThrow(() -> new ResourceNotFoundException("El usuario no existe"));
        if (u.rol() != Rol.ADMIN_EMPRESA) {
            throw new IllegalArgumentException("Los datos del super admin se cambian desde su propia cuenta");
        }
        String correo = email.trim();
        if (!u.email().equalsIgnoreCase(correo) && usuarioRepository.existsByEmail(correo)) {
            throw new DuplicateResourceException("Ya existe un usuario con el correo " + correo);
        }
        try {
            usuarioRepository.update(usuarioId, nombre.trim(), correo);
        } catch (DuplicateKeyException e) {
            throw new DuplicateResourceException("Ya existe un usuario con el correo " + correo);
        }
    }
}
