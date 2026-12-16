package ec.espe.interviewai.banco.service;

import ec.espe.interviewai.banco.domain.ConceptoClave;
import ec.espe.interviewai.banco.domain.Pregunta;
import ec.espe.interviewai.banco.domain.PropuestaPregunta;
import ec.espe.interviewai.banco.domain.TipoEntrevista;
import ec.espe.interviewai.banco.web.dto.Dtos.*;
import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

final class Mapper {

    private Mapper() {
    }

    static TipoDto tipo(TipoEntrevista t) {
        return new TipoDto(t.getId(), t.getNombre(), t.getDescripcion());
    }

    static List<String> conceptos(Pregunta p) {
        return p.getConceptos().stream().map(ConceptoClave::getDescripcion).toList();
    }

    static PreguntaDto pregunta(Pregunta p) {
        return new PreguntaDto(p.getId(), tipo(p.getTipo()), p.getEnunciado(), p.getNivel(), p.getTiempoMinSeg(),
                p.getTiempoMaxSeg(), p.getEstado(), p.getFechaCreacion(), conceptos(p));
    }

    static PreguntaSugerida sugerida(Pregunta p) {
        return new PreguntaSugerida(p.getId(), tipo(p.getTipo()), p.getEnunciado(), p.getNivel(), p.getTiempoMinSeg(),
                p.getTiempoMaxSeg());
    }

    static PreguntaInterna interna(Pregunta p) {
        return new PreguntaInterna(p.getId(), p.getTipo().getId(), p.getTipo().getNombre(), p.getEnunciado(),
                p.getNivel(), p.getTiempoMinSeg(), p.getTiempoMaxSeg(), p.getEstado(), conceptos(p));
    }

    static PropuestaDto propuesta(PropuestaPregunta p) {
        return new PropuestaDto(p.getId(), tipo(p.getTipo()), p.getEnunciado(), p.getNivel(), p.listaConceptos(),
                p.getJustificacion(), p.getEstado(), p.getNotaRevision(), p.getIdReclutador(), p.getIdRevisor(),
                p.getPregunta() != null ? p.getPregunta().getId() : null, p.getFechaEnvio(), p.getFechaRevision());
    }

    static <E, D> PageResponse<D> page(Page<E> page, Function<E, D> fn) {
        return new PageResponse<>(page.getContent().stream().map(fn).toList(), page.getNumber(), page.getSize(),
                page.getTotalElements(), page.getTotalPages());
    }
}
