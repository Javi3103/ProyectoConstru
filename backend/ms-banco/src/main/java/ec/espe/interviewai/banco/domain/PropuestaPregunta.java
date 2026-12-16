package ec.espe.interviewai.banco.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "propuesta_pregunta")
@Getter
@Setter
public class PropuestaPregunta {

    public static final String EN_REVISION = "en_revision";
    public static final String APROBADA = "aprobada";
    public static final String RECHAZADA = "rechazada";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id_propuesta")
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "id_tipo", nullable = false)
    private TipoEntrevista tipo;

    /** Pregunta publicada a partir de la propuesta; vacía hasta que se aprueba. */
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_pregunta")
    private Pregunta pregunta;

    /** Usuario de ms-auth que propone (relación «propone»). */
    @Column(name = "id_reclutador", nullable = false)
    private UUID idReclutador;

    /** Usuario de ms-auth que revisa (relación «revisa»). */
    @Column(name = "id_revisor")
    private UUID idRevisor;

    @Column(nullable = false, columnDefinition = "text")
    private String enunciado;

    @Column(nullable = false, length = 20)
    private String nivel;

    /** Conceptos separados por comas (DER); al aprobarse pasan a ConceptoClave. */
    @Column(name = "conceptos_clave", nullable = false, columnDefinition = "text")
    private String conceptosClave;

    @Column(nullable = false, columnDefinition = "text")
    private String justificacion;

    @Column(nullable = false, length = 20)
    private String estado = EN_REVISION;

    @Column(name = "nota_revision", columnDefinition = "text")
    private String notaRevision;

    @Column(name = "fecha_envio", nullable = false)
    private Instant fechaEnvio = Instant.now();

    @Column(name = "fecha_revision")
    private Instant fechaRevision;

    public List<String> listaConceptos() {
        return Arrays.stream(conceptosClave.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }
}
