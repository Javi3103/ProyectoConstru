package ec.espe.interviewai.auth.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "usuario_rol")
@Getter
@Setter
public class UsuarioRol {

    public static final String ACTIVO = "activo";
    public static final String REVOCADO = "revocado";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id_usuario_rol")
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "id_usuario", nullable = false)
    private Usuario usuario;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "id_rol", nullable = false)
    private Rol rol;

    @Column(name = "fecha_asignacion", nullable = false)
    private Instant fechaAsignacion = Instant.now();

    @Column(nullable = false, length = 20)
    private String estado = ACTIVO;
}
