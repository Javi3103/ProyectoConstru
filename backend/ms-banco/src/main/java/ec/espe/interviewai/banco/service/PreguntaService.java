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

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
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

    // ------------------------------------------------------------- búsqueda por tema (postulante)

    private static final Set<String> VACIAS = Set.of("que", "como", "para", "por", "con", "una", "uno", "los", "las",
            "del", "the", "and", "sobre", "quiero", "estudiar", "practicar", "preguntas", "pregunta", "tema", "temas", "mas");

    /** Quita tildes y mayúsculas, y separa en palabras útiles (3+ letras, sin palabras vacías). */
    static List<String> palabras(String texto) {
        if (texto == null) {
            return List.of();
        }
        String limpio = Normalizer.normalize(texto, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
        return Arrays.stream(limpio.split("[^a-z0-9ñ#+]+"))
                .filter(w -> w.length() >= 3 && !VACIAS.contains(w)).distinct().toList();
    }

    /**
     * Preguntas activas relacionadas con lo que el postulante quiere estudiar. Cada palabra buscada suma puntos si
     * aparece (o empieza una palabra) en el enunciado (3), los conceptos clave (2) o el nombre del tipo (1).
     * Los conceptos se usan para encontrar la pregunta, pero no se devuelven.
     */
    @Transactional(readOnly = true)
    public List<PreguntaSugerida> sugerir(String q, UUID idTipo) {
        List<String> buscadas = palabras(q);
        if (buscadas.isEmpty()) {
            return List.of();
        }
        record Puntuada(Pregunta p, int puntos) {
        }
        return preguntas.findByEstado(Pregunta.ACTIVA).stream()
                .filter(p -> idTipo == null || p.getTipo().getId().equals(idTipo))
                .map(p -> {
                    List<String> conceptos = palabras(String.join(" ", Mapper.conceptos(p)));
                    List<String> enunciado = palabras(p.getEnunciado());
                    List<String> tipo = palabras(p.getTipo().getNombre());
                    int puntos = 0;
                    for (String b : buscadas) {
                        puntos += coincide(conceptos, b) ? 2 : 0;
                        puntos += coincide(enunciado, b) ? 3 : 0;
                        puntos += coincide(tipo, b) ? 1 : 0;
                    }
                    return new Puntuada(p, puntos);
                })
                .filter(x -> x.puntos() > 0)
                .sorted(Comparator.comparingInt(Puntuada::puntos).reversed())
                .limit(8)
                .map(x -> Mapper.sugerida(x.p()))
                .toList();
    }

    private static boolean coincide(List<String> palabras, String buscada) {
        return palabras.stream().anyMatch(w -> w.startsWith(buscada) || (buscada.length() >= 5 && buscada.startsWith(w) && w.length() >= 4));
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
