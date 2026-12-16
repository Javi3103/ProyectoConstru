package ec.espe.interviewai.banco.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "concepto_clave")
@Getter
@Setter
public class ConceptoClave {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id_concepto")
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_pregunta", nullable = false)
    private Pregunta pregunta;

    @Column(nullable = false, length = 100)
    private String descripcion;
}
