package ec.espe.interviewai.banco.service;

import ec.espe.interviewai.banco.domain.Pregunta;
import ec.espe.interviewai.banco.domain.PropuestaPregunta;
import ec.espe.interviewai.banco.repository.PreguntaRepository;
import ec.espe.interviewai.banco.repository.PropuestaPreguntaRepository;
import ec.espe.interviewai.banco.security.AuthUser;
import ec.espe.interviewai.banco.web.ApiException;
import ec.espe.interviewai.banco.web.dto.Dtos.*;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/** Propuestas de reclutadores y su moderación (PR-03, RF-14, RF-15, RF-16, RN-06). */
@Service
public class PropuestaService {

    private static final Logger log = LoggerFactory.getLogger(PropuestaService.class);

    private final PropuestaPreguntaRepository propuestas;
    private final PreguntaRepository preguntas;
    private final PreguntaService preguntaService;

    public PropuestaService(PropuestaPreguntaRepository propuestas, PreguntaRepository preguntas,
                            PreguntaService preguntaService) {
        this.propuestas = propuestas;
        this.preguntas = preguntas;
        this.preguntaService = preguntaService;
    }

    @Transactional
    public PropuestaDto enviar(PropuestaRequest r, AuthUser reclutador) {
        PropuestaPregunta p = new PropuestaPregunta();
        p.setIdReclutador(reclutador.id());
        aplicar(p, r);
        return Mapper.propuesta(propuestas.save(p));
    }

    /** Solo el autor y mientras siga en revisión. */
    @Transactional
    public PropuestaDto editar(UUID id, PropuestaRequest r, AuthUser reclutador) {
        PropuestaPregunta p = buscar(id);
        if (!p.getIdReclutador().equals(reclutador.id())) {
            log.warn("Acceso denegado: {} intentó editar la propuesta {} de otro reclutador", reclutador.correo(), id);
            throw new ApiException(HttpStatus.FORBIDDEN, "Acceso denegado");
        }
        if (!PropuestaPregunta.EN_REVISION.equals(p.getEstado())) {
            throw new ApiException(HttpStatus.CONFLICT, "Solo se pueden editar propuestas en revisión.");
        }
        aplicar(p, r);
        return Mapper.propuesta(propuestas.save(p));
    }

    @Transactional(readOnly = true)
    public PageResponse<PropuestaDto> mias(AuthUser reclutador, String estado, int page, int size) {
        return buscar(reclutador.id(), estado, page, size);
    }

    @Transactional(readOnly = true)
    public PageResponse<PropuestaDto> todas(String estado, int page, int size) {
        return buscar(null, estado, page, size);
    }

    @Transactional(readOnly = true)
    public PropuestaDto obtener(UUID id) {
        return Mapper.propuesta(buscar(id));
    }

    /** Aprobar publica la pregunta en el banco con estado activa. */
    @Transactional
    public PropuestaDto aprobar(UUID id, AuthUser admin) {
        PropuestaPregunta p = pendiente(id);
        Pregunta q = new Pregunta();
        q.setTipo(p.getTipo());
        q.setEnunciado(p.getEnunciado());
        q.setNivel(p.getNivel());
        q.setEstado(Pregunta.ACTIVA);
        q.reemplazarConceptos(Reglas.conceptos(p.listaConceptos()));
        preguntas.save(q);

        p.setPregunta(q);
        p.setEstado(PropuestaPregunta.APROBADA);
        p.setIdRevisor(admin.id());
        p.setFechaRevision(Instant.now());
        log.info("Administrador {} aprobó la propuesta {}", admin.correo(), id);
        return Mapper.propuesta(propuestas.save(p));
    }

    /** RN-06: rechazar exige una nota. */
    @Transactional
    public PropuestaDto rechazar(UUID id, String nota, AuthUser admin) {
        if (nota == null || nota.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Para rechazar una propuesta debes escribir una nota.");
        }
        PropuestaPregunta p = pendiente(id);
        p.setEstado(PropuestaPregunta.RECHAZADA);
        p.setNotaRevision(nota.trim());
        p.setIdRevisor(admin.id());
        p.setFechaRevision(Instant.now());
        log.info("Administrador {} rechazó la propuesta {}", admin.correo(), id);
        return Mapper.propuesta(propuestas.save(p));
    }

    // ------------------------------------------------------------- auxiliares

    private PageResponse<PropuestaDto> buscar(UUID idReclutador, String estado, int page, int size) {
        Specification<PropuestaPregunta> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (idReclutador != null) {
                ps.add(cb.equal(root.get("idReclutador"), idReclutador));
            }
            if (estado != null && !estado.isBlank()) {
                ps.add(cb.equal(root.get("estado"), estado.trim().toLowerCase(Locale.ROOT)));
            }
            return cb.and(ps.toArray(Predicate[]::new));
        };
        var res = propuestas.findAll(spec, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50),
                Sort.by(Sort.Direction.DESC, "fechaEnvio")));
        return Mapper.page(res, Mapper::propuesta);
    }

    private PropuestaPregunta buscar(UUID id) {
        return propuestas.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Propuesta no encontrada."));
    }

    private PropuestaPregunta pendiente(UUID id) {
        PropuestaPregunta p = buscar(id);
        if (!PropuestaPregunta.EN_REVISION.equals(p.getEstado())) {
            throw new ApiException(HttpStatus.CONFLICT, "La propuesta ya fue revisada.");
        }
        return p;
    }

    private void aplicar(PropuestaPregunta p, PropuestaRequest r) {
        if (r.enunciado() == null || r.enunciado().isBlank() || r.justificacion() == null || r.justificacion().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El enunciado y la justificación son obligatorios.");
        }
        p.setTipo(preguntaService.buscarTipo(r.idTipo()));
        p.setEnunciado(r.enunciado().trim());
        p.setNivel(Reglas.nivel(r.nivel()));
        p.setConceptosClave(String.join(", ", Reglas.conceptos(r.conceptos())));
        p.setJustificacion(r.justificacion().trim());
    }
}
