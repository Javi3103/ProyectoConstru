package ec.espe.interviewai.banco.web.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class Dtos {

    private Dtos() {
    }

    public record TipoDto(UUID id, String nombre, String descripcion) {
    }

    /** RN-07: enunciado, tipo, nivel y al menos 3 conceptos clave. */
    public record PreguntaRequest(
            @NotNull UUID idTipo,
            @NotBlank String enunciado,
            @NotBlank String nivel,
            @NotNull @Size(min = 3, message = "Debe tener al menos 3 conceptos clave") List<String> conceptos,
            @Min(10) @Max(180) Integer tiempoMinSeg,
            @Min(10) @Max(180) Integer tiempoMaxSeg) {
    }

    public record PreguntaDto(UUID id, TipoDto tipo, String enunciado, String nivel, int tiempoMinSeg,
                              int tiempoMaxSeg, String estado, Instant fechaCreacion, List<String> conceptos) {
    }

    public record PropuestaRequest(
            @NotNull UUID idTipo,
            @NotBlank String enunciado,
            @NotBlank String nivel,
            @NotNull @Size(min = 3, message = "Debe tener al menos 3 conceptos clave") List<String> conceptos,
            @NotBlank String justificacion) {
    }

    public record RechazoRequest(String nota) {
    }

    public record PropuestaDto(UUID id, TipoDto tipo, String enunciado, String nivel, List<String> conceptos,
                               String justificacion, String estado, String notaRevision, UUID idReclutador,
                               UUID idRevisor, UUID idPregunta, Instant fechaEnvio, Instant fechaRevision) {
    }

    public record Estadisticas(List<ConteoTipo> preguntasActivasPorTipo, long propuestasEnRevision,
                               long propuestasAprobadas, long propuestasRechazadas) {
    }

    public record ConteoTipo(String tipo, long cantidad) {
    }

    /** Lo que necesitan ms-practica y ms-analisis para presentar y evaluar una pregunta. */
    /** Lo que ve el postulante al buscar por tema: sin conceptos clave, que son la "respuesta" esperada. */
    public record PreguntaSugerida(UUID id, TipoDto tipo, String enunciado, String nivel, int tiempoMinSeg, int tiempoMaxSeg) {
    }

    public record PreguntaInterna(UUID id, UUID idTipo, String tipoNombre, String enunciado, String nivel,
                                  int tiempoMinSeg, int tiempoMaxSeg, String estado, List<String> conceptos) {
    }

    public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {
    }
}
