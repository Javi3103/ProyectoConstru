package ec.espe.interviewai.banco.service;

import ec.espe.interviewai.banco.domain.Pregunta;
import ec.espe.interviewai.banco.domain.PropuestaPregunta;
import ec.espe.interviewai.banco.domain.TipoEntrevista;
import ec.espe.interviewai.banco.repository.PreguntaRepository;
import ec.espe.interviewai.banco.repository.PropuestaPreguntaRepository;
import ec.espe.interviewai.banco.repository.TipoEntrevistaRepository;
import ec.espe.interviewai.banco.web.ApiException;
import ec.espe.interviewai.banco.web.dto.Dtos.*;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/** Gestión del banco de preguntas por el Administrador (RF-13) y consultas internas. */
@Service
public class PreguntaService {

    private final PreguntaRepository preguntas;
    private final TipoEntrevistaRepository tipos;
    private final PropuestaPreguntaRepository propuestas;

    public PreguntaService(PreguntaRepository preguntas, TipoEntrevistaRepository tipos,
                           PropuestaPreguntaRepository propuestas) {
        this.preguntas = preguntas;
        this.tipos = tipos;
        this.propuestas = propuestas;
    }

    public List<TipoDto> tipos() {
        return tipos.findAll(Sort.by("nombre")).stream().map(Mapper::tipo).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<PreguntaDto> buscar(UUID idTipo, String nivel, String estado, String q, int page, int size) {
        Specification<Pregunta> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (idTipo != null) {
                ps.add(cb.equal(root.get("tipo").get("id"), idTipo));
            }
            if (nivel != null && !nivel.isBlank()) {
                ps.add(cb.equal(root.get("nivel"), Reglas.nivel(nivel)));
            }
            if (estado != null && !estado.isBlank()) {
                ps.add(cb.equal(root.get("estado"), estado.trim().toLowerCase(Locale.ROOT)));
            }
            if (q != null && !q.isBlank()) {
                ps.add(cb.like(cb.lower(root.get("enunciado")), "%" + q.trim().toLowerCase(Locale.ROOT) + "%"));
            }
            return cb.and(ps.toArray(Predicate[]::new));
        };
        var res = preguntas.findAll(spec, PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 50),
                Sort.by(Sort.Direction.DESC, "fechaCreacion")));
        return Mapper.page(res, Mapper::pregunta);
    }

    @Transactional(readOnly = true)
    public PreguntaDto obtener(UUID id) {
        return Mapper.pregunta(buscarPregunta(id));
    }

    @Transactional
    public PreguntaDto crear(PreguntaRequest r) {
        Pregunta p = new Pregunta();
        aplicar(p, r);
        return Mapper.pregunta(preguntas.save(p));
    }

    @Transactional
    public PreguntaDto editar(UUID id, PreguntaRequest r) {
        Pregunta p = buscarPregunta(id);
        aplicar(p, r);
        return Mapper.pregunta(preguntas.save(p));
    }

    @Transactional
    public PreguntaDto cambiarEstado(UUID id, String estado) {
        Pregunta p = buscarPregunta(id);
        p.setEstado(estado);
        return Mapper.pregunta(preguntas.save(p));
    }

    public Estadisticas estadisticas() {
        List<ConteoTipo> porTipo = preguntas.activasPorTipo().stream()
                .map(r -> new ConteoTipo((String) r[0], ((Number) r[1]).longValue())).toList();
        return new Estadisticas(porTipo,
                propuestas.countByEstado(PropuestaPregunta.EN_REVISION),
                propuestas.countByEstado(PropuestaPregunta.APROBADA),
                propuestas.countByEstado(PropuestaPregunta.RECHAZADA));
    }

    // ------------------------------------------------------------- consultas internas

    @Transactional(readOnly = true)
    public PreguntaInterna aleatoriaActiva(UUID idTipo) {
        UUID id = preguntas.idAleatorioActivo(idTipo).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,
                "No hay preguntas disponibles para este tipo de entrevista. Prueba con otro tipo."));
        return Mapper.interna(buscarPregunta(id));
    }

    @Transactional(readOnly = true)
    public PreguntaInterna interna(UUID id) {
        return Mapper.interna(buscarPregunta(id));
    }

    // ------------------------------------------------------------- auxiliares

    TipoEntrevista buscarTipo(UUID id) {
        return tipos.findById(id).orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Tipo de entrevista inválido."));
    }

    private Pregunta buscarPregunta(UUID id) {
        return preguntas.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Pregunta no encontrada."));
    }

    private void aplicar(Pregunta p, PreguntaRequest r) {
        if (r.enunciado() == null || r.enunciado().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El enunciado es obligatorio.");
        }
        int min = r.tiempoMinSeg() != null ? r.tiempoMinSeg() : 60;
        int max = r.tiempoMaxSeg() != null ? r.tiempoMaxSeg() : 120;
        Reglas.tiempos(min, max);
        p.setTipo(buscarTipo(r.idTipo()));
        p.setEnunciado(r.enunciado().trim());
        p.setNivel(Reglas.nivel(r.nivel()));
        p.setTiempoMinSeg(min);
        p.setTiempoMaxSeg(max);
        p.reemplazarConceptos(Reglas.conceptos(r.conceptos()));
    }
}
