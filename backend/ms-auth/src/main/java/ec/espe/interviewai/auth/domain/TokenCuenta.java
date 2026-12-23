package ec.espe.interviewai.auth.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "token_cuenta")
@Getter
@Setter
public class TokenCuenta {

    public static final String VERIFICACION_CORREO = "verificacion_correo";
    public static final String INVITACION = "invitacion";
    public static final String RECUPERACION_PASSWORD = "recuperacion_password";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id_token")
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "id_usuario", nullable = false)
    private Usuario usuario;

    @Column(nullable = false, length = 30)
    private String tipo;

    @Column(name = "token_hash", nullable = false)
    private String tokenHash;

    @Column(name = "fecha_expiracion", nullable = false)
    private Instant fechaExpiracion;

    @Column(nullable = false)
    private boolean usado;

    @Column(name = "fecha_creacion", nullable = false)
    private Instant fechaCreacion = Instant.now();
}
