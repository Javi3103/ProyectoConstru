package ec.espe.interviewai.auth.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "usuario")
@Getter
@Setter
public class Usuario {

    public static final String PENDIENTE = "pendiente_verificacion";
    public static final String ACTIVA = "activa";
    public static final String BLOQUEADA = "bloqueada";
    public static final String DESHABILITADA = "deshabilitada";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id_usuario")
    private UUID id;

    @OneToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "id_persona", nullable = false, unique = true)
    private Persona persona;

    /** RNF-04: cifrado; las búsquedas usan correoHash. */
    @Convert(converter = CampoCifrado.class)
    @Column(nullable = false)
    private String correo;

    /** Índice ciego HMAC-SHA256 del correo normalizado. */
    @Column(name = "correo_hash", length = 64)
    private String correoHash;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(nullable = false, length = 30)
    private String estado;

    @Column(name = "debe_cambiar_password", nullable = false)
    private boolean debeCambiarPassword;

    @Column(name = "consentimiento_voz", nullable = false)
    private boolean consentimientoVoz;

    @Column(name = "intentos_fallidos", nullable = false)
    private int intentosFallidos;

    @Column(name = "bloqueado_hasta")
    private Instant bloqueadoHasta;

    @Column(name = "fecha_creacion", nullable = false)
    private Instant fechaCreacion = Instant.now();

    @Column(name = "ultimo_acceso")
    private Instant ultimoAcceso;
}
