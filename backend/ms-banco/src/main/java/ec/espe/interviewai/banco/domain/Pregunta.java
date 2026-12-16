package ec.espe.interviewai.banco.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "pregunta")
@Getter
@Setter
public class Pregunta {

    public static final String ACTIVA = "activa";
    public static final String DESACTIVADA = "desactivada";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id_pregunta")
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "id_tipo", nullable = false)
    private TipoEntrevista tipo;

    @Column(nullable = false, columnDefinition = "text")
    private String enunciado;

    @Column(nullable = false, length = 20)
    private String nivel;

    @Column(name = "tiempo_min_seg", nullable = false)
    private int tiempoMinSeg = 60;

    @Column(name = "tiempo_max_seg", nullable = false)
    private int tiempoMaxSeg = 120;

    @Column(nullable = false, length = 20)
    private String estado = ACTIVA;

    @Column(name = "fecha_creacion", nullable = false)
    private Instant fechaCreacion = Instant.now();

    @OneToMany(mappedBy = "pregunta", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("descripcion")
    private List<ConceptoClave> conceptos = new ArrayList<>();

    public void reemplazarConceptos(List<String> descripciones) {
        conceptos.clear();
        for (String d : descripciones) {
            ConceptoClave c = new ConceptoClave();
            c.setPregunta(this);
            c.setDescripcion(d);
            conceptos.add(c);
        }
    }
}
