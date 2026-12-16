package ec.espe.interviewai.banco.service;

import ec.espe.interviewai.banco.Fixtures;
import ec.espe.interviewai.banco.domain.Pregunta;
import ec.espe.interviewai.banco.domain.PropuestaPregunta;
import ec.espe.interviewai.banco.domain.TipoEntrevista;
import ec.espe.interviewai.banco.repository.PreguntaRepository;
import ec.espe.interviewai.banco.repository.PropuestaPreguntaRepository;
import ec.espe.interviewai.banco.repository.TipoEntrevistaRepository;
import ec.espe.interviewai.banco.security.AuthUser;
import ec.espe.interviewai.banco.web.ApiException;
import ec.espe.interviewai.banco.web.dto.Dtos.*;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Root;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class ServiciosBancoTest {

    private PreguntaRepository preguntas;
    private TipoEntrevistaRepository tipos;
    private PropuestaPreguntaRepository propuestas;
    private PreguntaService preguntaService;
    private PropuestaService propuestaService;
    private TipoEntrevista tipo;
    private final AuthUser reclutador = new AuthUser(UUID.randomUUID(), "rec@x.com", "RECLUTADOR");
    private final AuthUser admin = new AuthUser(UUID.randomUUID(), "adm@x.com", "ADMINISTRADOR");

    @BeforeEach
    void setUp() {
        preguntas = mock(PreguntaRepository.class);
        tipos = mock(TipoEntrevistaRepository.class);
        propuestas = mock(PropuestaPreguntaRepository.class);
        preguntaService = new PreguntaService(preguntas, tipos, propuestas);
        propuestaService = new PropuestaService(propuestas, preguntas, preguntaService);
        tipo = Fixtures.tipo();
        when(tipos.findById(tipo.getId())).thenReturn(Optional.of(tipo));
        when(preguntas.save(any())).thenAnswer(i -> i.getArgument(0));
        when(propuestas.save(any())).thenAnswer(i -> i.getArgument(0));
    }

    private static HttpStatus estado(Throwable t) {
        return ((ApiException) t).getStatus();
    }

    /** Ejecuta la Specification capturada con objetos simulados para validar que arma la consulta. */
    @SuppressWarnings("unchecked")
    private static <T> void ejecutar(Specification<T> spec) {
        Root<T> root = mock(Root.class, RETURNS_DEEP_STUBS);
        assertThat(spec.toPredicate(root, mock(CriteriaQuery.class), mock(CriteriaBuilder.class))).isNull();
    }

    // ------------------------------------------------------------ PreguntaService (RF-13)

    @Test
    void creaUnaPreguntaConSusConceptos() {
        PreguntaDto p = preguntaService.crear(new PreguntaRequest(tipo.getId(), " ¿Qué es REST? ", "Básico",
                List.of("http", "verbos", "recursos"), null, null));
        assertThat(p.enunciado()).isEqualTo("¿Qué es REST?");
        assertThat(p.nivel()).isEqualTo("basico");
        assertThat(p.tiempoMinSeg()).isEqualTo(60);
        assertThat(p.tiempoMaxSeg()).isEqualTo(120);
        assertThat(p.conceptos()).containsExactly("http", "verbos", "recursos");
    }

    @Test
    void validaEnunciadoTiemposYTipo() {
        assertThatThrownBy(() -> preguntaService.crear(new PreguntaRequest(tipo.getId(), " ", "basico",
                List.of("a", "b", "c"), null, null))).satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> preguntaService.crear(new PreguntaRequest(tipo.getId(), "x", "basico",
                List.of("a", "b", "c"), 90, 60))).hasMessageContaining("mínimo");
        assertThatThrownBy(() -> preguntaService.crear(new PreguntaRequest(UUID.randomUUID(), "x", "basico",
                List.of("a", "b", "c"), null, null))).hasMessageContaining("Tipo");
    }

    @Test
    void editaYCambiaElEstado() {
        Pregunta q = Fixtures.pregunta(tipo);
        when(preguntas.findById(q.getId())).thenReturn(Optional.of(q));
        preguntaService.editar(q.getId(), new PreguntaRequest(tipo.getId(), "Nuevo", "avanzado",
                List.of("a", "b", "c", "d"), 30, 90));
        assertThat(q.getConceptos()).hasSize(4);
        assertThat(preguntaService.cambiarEstado(q.getId(), Pregunta.DESACTIVADA).estado()).isEqualTo("desactivada");
        assertThat(preguntaService.obtener(q.getId()).tiempoMaxSeg()).isEqualTo(90);
        when(preguntas.findById(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> preguntaService.obtener(UUID.randomUUID()))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    @SuppressWarnings("unchecked")
    void buscaConFiltrosYPaginacion() {
        Pregunta q = Fixtures.pregunta(tipo);
        when(preguntas.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(q), PageRequest.of(0, 50), 1));

        PageResponse<PreguntaDto> r = preguntaService.buscar(tipo.getId(), "basico", "ACTIVA", "rest", -3, 500);

        ArgumentCaptor<Specification<Pregunta>> spec = ArgumentCaptor.forClass(Specification.class);
        ArgumentCaptor<Pageable> pag = ArgumentCaptor.forClass(Pageable.class);
        verify(preguntas).findAll(spec.capture(), pag.capture());
        assertThat(pag.getValue().getPageNumber()).isZero();
        assertThat(pag.getValue().getPageSize()).isEqualTo(50);
        assertThat(r.content()).hasSize(1);
        ejecutar(spec.getValue());
    }

    @Test
    void tiposEstadisticasYConsultasInternas() {
        when(tipos.findAll(any(org.springframework.data.domain.Sort.class))).thenReturn(List.of(tipo));
        assertThat(preguntaService.tipos()).extracting(TipoDto::nombre).containsExactly("Técnica");

        when(preguntas.activasPorTipo()).thenReturn(List.<Object[]>of(new Object[]{"Técnica", 7L}));
        when(propuestas.countByEstado(PropuestaPregunta.EN_REVISION)).thenReturn(2L);
        Estadisticas e = preguntaService.estadisticas();
        assertThat(e.preguntasActivasPorTipo()).containsExactly(new ConteoTipo("Técnica", 7));
        assertThat(e.propuestasEnRevision()).isEqualTo(2);

        Pregunta q = Fixtures.pregunta(tipo);
        when(preguntas.findById(q.getId())).thenReturn(Optional.of(q));
        when(preguntas.idAleatorioActivo(tipo.getId())).thenReturn(Optional.of(q.getId()));
        assertThat(preguntaService.aleatoriaActiva(tipo.getId()).conceptos()).hasSize(3);
        assertThat(preguntaService.interna(q.getId()).tipoNombre()).isEqualTo("Técnica");
        when(preguntas.idAleatorioActivo(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> preguntaService.aleatoriaActiva(UUID.randomUUID()))
                .satisfies(x -> assertThat(estado(x)).isEqualTo(HttpStatus.NOT_FOUND));
    }

    // ------------------------------------------------------------ PropuestaService (RF-14 a RF-16, RN-06)

    @Test
    void elReclutadorEnviaUnaPropuestaEnRevision() {
        PropuestaDto p = propuestaService.enviar(new PropuestaRequest(tipo.getId(), " Enunciado ", "intermedio",
                List.of("a", "b", "c"), " Real "), reclutador);
        assertThat(p.estado()).isEqualTo(PropuestaPregunta.EN_REVISION);
        assertThat(p.idReclutador()).isEqualTo(reclutador.id());
        assertThat(p.conceptos()).containsExactly("a", "b", "c");
        assertThatThrownBy(() -> propuestaService.enviar(new PropuestaRequest(tipo.getId(), "E", "basico",
                List.of("a", "b", "c"), " "), reclutador)).hasMessageContaining("justificación");
    }

    @Test
    void soloElAutorEditaYMientrasEsteEnRevision() {
        PropuestaPregunta p = Fixtures.propuesta(tipo, reclutador.id());
        when(propuestas.findById(p.getId())).thenReturn(Optional.of(p));
        PropuestaRequest r = new PropuestaRequest(tipo.getId(), "Editado", "basico", List.of("a", "b", "c"), "J");

        AuthUser otro = new AuthUser(UUID.randomUUID(), "otro@x.com", "RECLUTADOR");
        assertThatThrownBy(() -> propuestaService.editar(p.getId(), r, otro))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.FORBIDDEN));

        assertThat(propuestaService.editar(p.getId(), r, reclutador).enunciado()).isEqualTo("Editado");
        p.setEstado(PropuestaPregunta.APROBADA);
        assertThatThrownBy(() -> propuestaService.editar(p.getId(), r, reclutador))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void aprobarPublicaLaPreguntaActiva() {
        PropuestaPregunta p = Fixtures.propuesta(tipo, reclutador.id());
        when(propuestas.findById(p.getId())).thenReturn(Optional.of(p));

        PropuestaDto r = propuestaService.aprobar(p.getId(), admin);

        ArgumentCaptor<Pregunta> q = ArgumentCaptor.forClass(Pregunta.class);
        verify(preguntas).save(q.capture());
        assertThat(q.getValue().getEstado()).isEqualTo(Pregunta.ACTIVA);
        assertThat(q.getValue().getConceptos()).hasSize(3);
        assertThat(r.estado()).isEqualTo(PropuestaPregunta.APROBADA);
        assertThat(r.idRevisor()).isEqualTo(admin.id());
        assertThatThrownBy(() -> propuestaService.aprobar(p.getId(), admin))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void rechazarExigeUnaNota() {
        PropuestaPregunta p = Fixtures.propuesta(tipo, reclutador.id());
        when(propuestas.findById(p.getId())).thenReturn(Optional.of(p));
        assertThatThrownBy(() -> propuestaService.rechazar(p.getId(), "  ", admin))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));
        PropuestaDto r = propuestaService.rechazar(p.getId(), " Muy general ", admin);
        assertThat(r.estado()).isEqualTo(PropuestaPregunta.RECHAZADA);
        assertThat(r.notaRevision()).isEqualTo("Muy general");
    }

    @Test
    @SuppressWarnings("unchecked")
    void listadosDePropuestas() {
        PropuestaPregunta p = Fixtures.propuesta(tipo, reclutador.id());
        when(propuestas.findAll(any(Specification.class), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(p), PageRequest.of(0, 10), 1));
        assertThat(propuestaService.mias(reclutador, "en_revision", 0, 10).totalElements()).isEqualTo(1);
        assertThat(propuestaService.todas(null, 0, 10).content()).hasSize(1);

        ArgumentCaptor<Specification<PropuestaPregunta>> spec = ArgumentCaptor.forClass(Specification.class);
        verify(propuestas, times(2)).findAll(spec.capture(), any(Pageable.class));
        spec.getAllValues().forEach(ServiciosBancoTest::ejecutar);

        when(propuestas.findById(p.getId())).thenReturn(Optional.of(p));
        assertThat(propuestaService.obtener(p.getId()).justificacion()).isEqualTo("Se pregunta en entrevistas reales");
        when(propuestas.findById(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> propuestaService.obtener(UUID.randomUUID()))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void sugiereActivasPorTemaSinTildesYSinMostrarConceptos() {
        Pregunta api = Fixtures.pregunta(tipo);                       // "¿Qué es una API REST?" con http, recursos, verbos
        Pregunta sql = Fixtures.pregunta(tipo);
        sql.setEnunciado("¿Cómo protegerías una aplicación contra inyección SQL?");
        sql.reemplazarConceptos(List.of("consultas parametrizadas", "validación", "orm"));
        when(preguntas.findByEstado(Pregunta.ACTIVA)).thenReturn(List.of(api, sql));

        List<PreguntaSugerida> r = preguntaService.sugerir("Quiero estudiar inyeccion SQL y validacion", null);
        assertThat(r).extracting(PreguntaSugerida::id).containsExactly(sql.getId());

        assertThat(preguntaService.sugerir("verbos HTTP", null)).extracting(PreguntaSugerida::id).containsExactly(api.getId());
        assertThat(preguntaService.sugerir("verbos", UUID.randomUUID())).isEmpty();     // filtro por tipo
        assertThat(preguntaService.sugerir("  de la  ", null)).isEmpty();               // solo palabras vacías
        assertThat(PreguntaService.palabras("Ánimo, ¿cómo estás?")).containsExactly("animo", "estas");
    }
}
