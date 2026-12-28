package com.agora.catalog.registro.repository;

import com.agora.catalog.registro.model.EstadoSolicitud;
import com.agora.catalog.registro.model.NuevaSolicitud;
import com.agora.catalog.registro.model.Plan;
import com.agora.catalog.registro.model.Solicitud;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Repository
public class SolicitudRepository {

    private static final String SELECT = """
            SELECT id, estado, negocio, ciudad, direccion, whatsapp, responsable, email, celular, plan,
                   motivo_rechazo, empresa_id, decidida_at, created_at
              FROM main.solicitud_registro
            """;

    private static final RowMapper<Solicitud> MAPPER = (rs, i) -> new Solicitud(
            rs.getLong("id"),
            EstadoSolicitud.valueOf(rs.getString("estado")),
            rs.getString("negocio"),
            rs.getString("ciudad"),
            rs.getString("direccion"),
            rs.getString("whatsapp"),
            rs.getString("responsable"),
            rs.getString("email"),
            rs.getString("celular"),
            Plan.valueOf(rs.getString("plan")),
            rs.getString("motivo_rechazo"),
            rs.getObject("empresa_id", Long.class),
            rs.getObject("decidida_at", OffsetDateTime.class),
            rs.getObject("created_at", OffsetDateTime.class));

    private final JdbcTemplate jdbc;

    public SolicitudRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public long insert(NuevaSolicitud s, String ip) {
        return jdbc.queryForObject("""
                INSERT INTO main.solicitud_registro
                       (negocio, ciudad, direccion, whatsapp, responsable, email, celular, plan, ip)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
                """, Long.class, s.negocio(), s.ciudad(), s.direccion(), s.whatsapp(), s.responsable(),
                s.email(), s.celular(), s.plan().name(), ip);
    }

    public Optional<Solicitud> findById(long id) {
        return jdbc.query(SELECT + " WHERE id = ?", MAPPER, id).stream().findFirst();
    }

    /** Bloquea la fila: dos super admins que aprueban a la vez no crean dos empresas. */
    public Optional<Solicitud> findByIdForUpdate(long id) {
        return jdbc.query(SELECT + " WHERE id = ? FOR UPDATE", MAPPER, id).stream().findFirst();
    }

    public boolean existePendiente(String email) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM main.solicitud_registro
                                WHERE estado = 'PENDIENTE' AND lower(email) = lower(?))
                """, Boolean.class, email.trim()));
    }

    public List<Solicitud> page(EstadoSolicitud estado, String q, int page, int size) {
        List<Object> args = new ArrayList<>();
        String where = where(estado, q, args);
        args.add(size);
        args.add((long) page * size);
        return jdbc.query(SELECT + where + " ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
                MAPPER, args.toArray());
    }

    public int count(EstadoSolicitud estado, String q) {
        List<Object> args = new ArrayList<>();
        String where = where(estado, q, args);
        Integer n = jdbc.queryForObject("SELECT count(*) FROM main.solicitud_registro" + where,
                Integer.class, args.toArray());
        return n == null ? 0 : n;
    }

    public Map<EstadoSolicitud, Integer> conteos() {
        Map<EstadoSolicitud, Integer> conteos = new EnumMap<>(EstadoSolicitud.class);
        for (EstadoSolicitud e : EstadoSolicitud.values()) conteos.put(e, 0);
        jdbc.query("SELECT estado, count(*) AS n FROM main.solicitud_registro GROUP BY estado",
                rs -> { conteos.put(EstadoSolicitud.valueOf(rs.getString("estado")), rs.getInt("n")); });
        return conteos;
    }

    public void aprobar(long id, long empresaId, long usuarioId) {
        jdbc.update("""
                UPDATE main.solicitud_registro
                   SET estado = 'APROBADA', empresa_id = ?, decidida_por = ?, decidida_at = now()
                 WHERE id = ?
                """, empresaId, usuarioId, id);
    }

    public void rechazar(long id, String motivo, long usuarioId) {
        jdbc.update("""
                UPDATE main.solicitud_registro
                   SET estado = 'RECHAZADA', motivo_rechazo = ?, decidida_por = ?, decidida_at = now()
                 WHERE id = ?
                """, motivo, usuarioId, id);
    }

    private static String where(EstadoSolicitud estado, String q, List<Object> args) {
        List<String> conds = new ArrayList<>();
        if (estado != null) {
            conds.add("estado = ?");
            args.add(estado.name());
        }
        if (q != null && !q.isBlank()) {
            conds.add("(negocio ILIKE ? OR email ILIKE ? OR responsable ILIKE ?)");
            String like = "%" + q.trim().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
            args.add(like);
            args.add(like);
            args.add(like);
        }
        return conds.isEmpty() ? "" : " WHERE " + String.join(" AND ", conds);
    }
}
