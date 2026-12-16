package ec.espe.interviewai.auth.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "persona")
@Getter
@Setter
public class Persona {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id_persona")
    private UUID id;

    @Convert(converter = CampoCifrado.class)
    @Column(nullable = false)
    private String nombres;

    @Convert(converter = CampoCifrado.class)
    @Column(nullable = false)
    private String apellidos;

    @Convert(converter = CampoCifrado.class)
    private String telefono;

    @Convert(converter = CampoCifrado.class)
    private String empresa;

    @Column(name = "fecha_creacion", nullable = false)
    private Instant fechaCreacion = Instant.now();

    public String nombreCompleto() {
        return nombres + " " + apellidos;
    }
}
