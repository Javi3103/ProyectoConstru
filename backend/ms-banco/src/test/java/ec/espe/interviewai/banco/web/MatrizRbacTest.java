package ec.espe.interviewai.banco.web;

import ec.espe.interviewai.banco.Fixtures;
import ec.espe.interviewai.banco.security.JwtValidator;
import ec.espe.interviewai.banco.security.SecurityConfig;
import ec.espe.interviewai.banco.service.PreguntaService;
import ec.espe.interviewai.banco.service.PropuestaService;
import ec.espe.interviewai.banco.web.dto.Dtos.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Matriz RBAC del banco (RNF-02): quién puede hacer qué, con el JWT emitido por ms-auth. */
@WebMvcTest(controllers = {PreguntaController.class, PropuestaController.class, InternalController.class})
@Import({SecurityConfig.class, JwtValidator.class})
@TestPropertySource(properties = {"app.jwt.secret=" + Fixtures.JWT_SECRET, "app.internal-api-key=" + Fixtures.INTERNAL_KEY})
class MatrizRbacTest {

    private static final String PREGUNTA = "{\"idTipo\":\"" + UUID.randomUUID()
            + "\",\"enunciado\":\"E\",\"nivel\":\"basico\",\"conceptos\":[\"a\",\"b\",\"c\"]}";
    private static final String PROPUESTA = "{\"idTipo\":\"" + UUID.randomUUID()
            + "\",\"enunciado\":\"E\",\"nivel\":\"basico\",\"conceptos\":[\"a\",\"b\",\"c\"],\"justificacion\":\"J\"}";

    @Autowired
    private MockMvc mvc;
    @MockitoBean
    private PreguntaService preguntas;
    @MockitoBean
    private PropuestaService propuestas;

    private static final String ADMIN = Fixtures.token("ADMINISTRADOR", false);
    private static final String RECLUTADOR = Fixtures.token("RECLUTADOR", false);
    private static final String POSTULANTE = Fixtures.token("POSTULANTE", false);

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder b, String cuerpo) {
        return b.contentType(MediaType.APPLICATION_JSON).content(cuerpo);
    }

    @Test
    void soloElPostulanteBuscaPreguntasPorTema() throws Exception {
        when(preguntas.sugerir(eq("sql"), isNull())).thenReturn(List.of(
                new PreguntaSugerida(UUID.randomUUID(), new TipoDto(UUID.randomUUID(), "Técnica", null), "¿SQL?", "basico", 60, 120)));
        mvc.perform(get("/api/banco/preguntas/sugeridas").param("q", "sql").header("Authorization", POSTULANTE))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].enunciado").value("¿SQL?"))
                .andExpect(jsonPath("$[0].conceptos").doesNotExist());
        for (String t : List.of(ADMIN, RECLUTADOR)) {
            mvc.perform(get("/api/banco/preguntas/sugeridas").param("q", "sql").header("Authorization", t))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void todosLosRolesVenLosTiposPeroNadieSinToken() throws Exception {
        when(preguntas.tipos()).thenReturn(List.of(new TipoDto(UUID.randomUUID(), "Técnica", null)));
        for (String t : List.of(ADMIN, RECLUTADOR, POSTULANTE)) {
            mvc.perform(get("/api/banco/tipos").header("Authorization", t))
                    .andExpect(status().isOk()).andExpect(jsonPath("$[0].nombre").value("Técnica"));
        }
        mvc.perform(get("/api/banco/tipos")).andExpect(status().isUnauthorized());
    }

    @Test
    void tokensInvalidosVencidosOConClaveTemporal() throws Exception {
        mvc.perform(get("/api/banco/tipos").header("Authorization", "Bearer basura")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/banco/tipos").header("Authorization", Fixtures.token("ADMINISTRADOR", false, Fixtures.JWT_SECRET, -1)))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/banco/tipos").header("Authorization",
                        Fixtures.token("ADMINISTRADOR", false, "otra-clave-de-mas-de-32-caracteres-distinta", 60)))
                .andExpect(status().isUnauthorized());
        mvc.perform(get("/api/banco/tipos").header("Authorization", Fixtures.token("ADMINISTRADOR", true)))
                .andExpect(status().isForbidden());
    }

    @Test
    void soloElAdministradorGestionaElBanco() throws Exception {
        for (String t : List.of(RECLUTADOR, POSTULANTE)) {
            mvc.perform(get("/api/banco/preguntas").header("Authorization", t))
                    .andExpect(status().isForbidden()).andExpect(jsonPath("$.error").value("Acceso denegado"));
            mvc.perform(json(post("/api/banco/preguntas"), PREGUNTA).header("Authorization", t)).andExpect(status().isForbidden());
            mvc.perform(get("/api/banco/estadisticas").header("Authorization", t)).andExpect(status().isForbidden());
        }
        UUID id = UUID.randomUUID();
        when(preguntas.buscar(any(), any(), any(), any(), anyInt(), anyInt())).thenReturn(new PageResponse<>(List.of(), 0, 10, 0, 0));
        mvc.perform(get("/api/banco/preguntas").param("nivel", "basico").header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(json(post("/api/banco/preguntas"), PREGUNTA).header("Authorization", ADMIN)).andExpect(status().isCreated());
        mvc.perform(json(put("/api/banco/preguntas/{id}", id), PREGUNTA).header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(get("/api/banco/preguntas/{id}", id).header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(patch("/api/banco/preguntas/{id}/desactivar", id).header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(patch("/api/banco/preguntas/{id}/activar", id).header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(get("/api/banco/estadisticas").header("Authorization", ADMIN)).andExpect(status().isOk());
        verify(preguntas).cambiarEstado(id, "desactivada");
    }

    @Test
    void validacionDeLaPregunta() throws Exception {
        mvc.perform(json(post("/api/banco/preguntas"), "{\"enunciado\":\"E\",\"nivel\":\"basico\",\"conceptos\":[\"a\"]}")
                        .header("Authorization", ADMIN))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.campos.conceptos").value("Debe tener al menos 3 conceptos clave"));
        when(preguntas.crear(any())).thenThrow(new ApiException(HttpStatus.BAD_REQUEST, "Nivel inválido."));
        mvc.perform(json(post("/api/banco/preguntas"), PREGUNTA).header("Authorization", ADMIN))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("Nivel inválido."));
        mvc.perform(get("/api/banco/preguntas/no-uuid").header("Authorization", ADMIN)).andExpect(status().isBadRequest());
    }

    @Test
    void propuestasSegunElRol() throws Exception {
        UUID id = UUID.randomUUID();
        // reclutador: propone, edita y ve las suyas; no modera
        mvc.perform(json(post("/api/banco/propuestas"), PROPUESTA).header("Authorization", RECLUTADOR)).andExpect(status().isCreated());
        mvc.perform(json(put("/api/banco/propuestas/{id}", id), PROPUESTA).header("Authorization", RECLUTADOR)).andExpect(status().isOk());
        mvc.perform(get("/api/banco/propuestas/mias").header("Authorization", RECLUTADOR)).andExpect(status().isOk());
        mvc.perform(post("/api/banco/propuestas/{id}/aprobar", id).header("Authorization", RECLUTADOR)).andExpect(status().isForbidden());
        mvc.perform(get("/api/banco/propuestas").header("Authorization", RECLUTADOR)).andExpect(status().isForbidden());
        // postulante: nada
        mvc.perform(json(post("/api/banco/propuestas"), PROPUESTA).header("Authorization", POSTULANTE)).andExpect(status().isForbidden());
        mvc.perform(get("/api/banco/propuestas/mias").header("Authorization", POSTULANTE)).andExpect(status().isForbidden());
        // administrador: modera, no propone
        mvc.perform(json(post("/api/banco/propuestas"), PROPUESTA).header("Authorization", ADMIN)).andExpect(status().isForbidden());
        mvc.perform(get("/api/banco/propuestas").header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(get("/api/banco/propuestas/{id}", id).header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(post("/api/banco/propuestas/{id}/aprobar", id).header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(json(post("/api/banco/propuestas/{id}/rechazar", id), "{\"nota\":\"Muy general\"}")
                .header("Authorization", ADMIN)).andExpect(status().isOk());
        mvc.perform(post("/api/banco/propuestas/{id}/rechazar", id).header("Authorization", ADMIN)).andExpect(status().isOk());
        verify(propuestas).rechazar(eq(id), eq("Muy general"), any());
        verify(propuestas).rechazar(eq(id), isNull(), any());
    }

    @Test
    void lasRutasInternasExigenLaClaveInterna() throws Exception {
        UUID tipo = UUID.randomUUID();
        mvc.perform(get("/internal/preguntas/aleatoria").param("tipo", tipo.toString())).andExpect(status().isUnauthorized());
        mvc.perform(get("/internal/preguntas/aleatoria").param("tipo", tipo.toString()).header("X-Internal-Key", "mala"))
                .andExpect(status().isUnauthorized());
        // un JWT de administrador tampoco sirve para las rutas internas
        mvc.perform(get("/internal/preguntas/aleatoria").param("tipo", tipo.toString()).header("Authorization", ADMIN))
                .andExpect(status().isUnauthorized());

        when(preguntas.aleatoriaActiva(tipo)).thenReturn(new PreguntaInterna(UUID.randomUUID(), tipo, "Técnica", "E",
                "basico", 60, 120, "activa", List.of("a", "b", "c")));
        mvc.perform(get("/internal/preguntas/aleatoria").param("tipo", tipo.toString()).header("X-Internal-Key", Fixtures.INTERNAL_KEY))
                .andExpect(status().isOk()).andExpect(jsonPath("$.conceptos.length()").value(3));
        mvc.perform(get("/internal/preguntas/{id}", UUID.randomUUID()).header("X-Internal-Key", Fixtures.INTERNAL_KEY))
                .andExpect(status().isOk());
    }

    @Test
    void rutasDesconocidasSeNieganPorDefecto() throws Exception {
        // borrar no existe: al administrador se le responde 405 y a los demás roles 403
        mvc.perform(delete("/api/banco/preguntas/{id}", UUID.randomUUID()).header("Authorization", ADMIN))
                .andExpect(status().isMethodNotAllowed());
        mvc.perform(delete("/api/banco/preguntas/{id}", UUID.randomUUID()).header("Authorization", RECLUTADOR))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/otra-cosa").header("Authorization", ADMIN)).andExpect(status().isForbidden());
    }
}
