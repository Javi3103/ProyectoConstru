package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.domain.Persona;
import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.domain.UsuarioRol;
import ec.espe.interviewai.auth.repository.PersonaRepository;
import ec.espe.interviewai.auth.repository.RolRepository;
import ec.espe.interviewai.auth.repository.UsuarioRepository;
import ec.espe.interviewai.auth.repository.UsuarioRolRepository;
import ec.espe.interviewai.auth.security.Cifrador;
import ec.espe.interviewai.auth.web.ApiException;
import ec.espe.interviewai.auth.web.dto.Dtos.UsuarioInfo;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;

/** Operaciones comunes sobre cuentas: creación con su rol (RN-02) y consulta del rol activo. */
@Service
public class CuentaService {

    private final PersonaRepository personas;
    private final UsuarioRepository usuarios;
    private final RolRepository roles;
    private final UsuarioRolRepository usuarioRoles;
    private final PasswordEncoder encoder;
    private final Cifrador cifrador;
    private final SecureRandom random = new SecureRandom();

    public CuentaService(PersonaRepository personas, UsuarioRepository usuarios, RolRepository roles,
                         UsuarioRolRepository usuarioRoles, PasswordEncoder encoder, Cifrador cifrador) {
        this.personas = personas;
        this.usuarios = usuarios;
        this.roles = roles;
        this.usuarioRoles = usuarioRoles;
        this.encoder = encoder;
        this.cifrador = cifrador;
    }

    public static String normalizarCorreo(String correo) {
        return correo == null ? null : correo.trim().toLowerCase(Locale.ROOT);
    }

    /** Busca por el índice ciego del correo normalizado (RNF-04). */
    public Optional<Usuario> buscarPorCorreo(String correo) {
        String normal = normalizarCorreo(correo);
        return normal == null ? Optional.empty() : usuarios.findByCorreoHash(cifrador.indice(normal));
    }

    /**
     * Crea Persona + Usuario + UsuarioRol. Si password es null se guarda un hash inutilizable:
     * la cuenta solo se podrá usar después de activar la invitación.
     */
    public Usuario crear(String nombres, String apellidos, String telefono, String empresa,
                         String correo, String password, String estado, String rolNombre,
                         boolean consentimientoVoz, boolean debeCambiarPassword) {
        String correoNorm = normalizarCorreo(correo);
        String correoHash = cifrador.indice(correoNorm);
        if (usuarios.existsByCorreoHash(correoHash)) {
            throw new ApiException(HttpStatus.CONFLICT, "El correo ya está en uso.");
        }
        Rol rol = roles.findByNombre(rolNombre)
                .orElseThrow(() -> new IllegalStateException("Rol no configurado: " + rolNombre));

        Persona p = new Persona();
        p.setNombres(nombres.trim());
        p.setApellidos(apellidos.trim());
        p.setTelefono(telefono);
        p.setEmpresa(empresa);
        personas.save(p);

        Usuario u = new Usuario();
        u.setPersona(p);
        u.setCorreo(correoNorm);
        u.setCorreoHash(correoHash);
        u.setPasswordHash(encoder.encode(password != null ? password : passwordAleatoria()));
        u.setEstado(estado);
        u.setConsentimientoVoz(consentimientoVoz);
        u.setDebeCambiarPassword(debeCambiarPassword);
        usuarios.save(u);

        UsuarioRol ur = new UsuarioRol();
        ur.setUsuario(u);
        ur.setRol(rol);
        usuarioRoles.save(ur);
        return u;
    }

    public String rolActivo(Usuario u) {
        return usuarioRoles.findFirstByUsuarioAndEstado(u, UsuarioRol.ACTIVO)
                .map(ur -> ur.getRol().getNombre())
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "La cuenta no tiene un rol asignado."));
    }

    public UsuarioInfo info(Usuario u, String rol) {
        Persona p = u.getPersona();
        return new UsuarioInfo(u.getId(), u.getCorreo(), p.getNombres(), p.getApellidos(), p.getEmpresa(),
                rol, u.getEstado(), u.isDebeCambiarPassword(), u.getFechaCreacion(), u.getUltimoAcceso());
    }

    private String passwordAleatoria() {
        byte[] b = new byte[32];
        random.nextBytes(b);
        return Base64.getEncoder().encodeToString(b);
    }
}
