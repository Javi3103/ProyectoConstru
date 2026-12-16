package ec.espe.interviewai.auth.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.util.UUID;

@Entity
@Table(name = "rol")
@Getter
@Setter
public class Rol {

    public static final String POSTULANTE = "POSTULANTE";
    public static final String RECLUTADOR = "RECLUTADOR";
    public static final String ADMINISTRADOR = "ADMINISTRADOR";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id_rol")
    private UUID id;

    @Column(nullable = false, length = 50, unique = true)
    private String nombre;

    @Column(length = 200)
    private String descripcion;

    @Column(nullable = false, length = 20)
    private String estado;
}
