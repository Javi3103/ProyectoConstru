package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.TokenCuenta;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.repository.UsuarioRepository;
import ec.espe.interviewai.auth.security.AuthUser;
import ec.espe.interviewai.auth.security.JwtService;
import ec.espe.interviewai.auth.web.ApiException;
import ec.espe.interviewai.auth.web.dto.Dtos.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

@Service
public class AuthService {

    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    /** RN-01: 5 intentos fallidos bloquean la cuenta 15 minutos. */
    static final int MAX_INTENTOS = 5;
    static final Duration DURACION_BLOQUEO = Duration.ofMinutes(15);
    private static final String CREDENCIALES_INVALIDAS = "Credenciales inválidas.";

    private final UsuarioRepository usuarios;
    private final CuentaService cuentas;
    private final TokenService tokens;
    private final MailService mail;
    private final JwtService jwt;
    private final PasswordEncoder encoder;
    private final String frontendUrl;

    public AuthService(UsuarioRepository usuarios, CuentaService cuentas, TokenService tokens, MailService mail,
                       JwtService jwt, PasswordEncoder encoder, @Value("${app.frontend-url}") String frontendUrl) {
        this.usuarios = usuarios;
        this.cuentas = cuentas;
        this.tokens = tokens;
        this.mail = mail;
        this.jwt = jwt;
        this.encoder = encoder;
        this.frontendUrl = frontendUrl;
    }

    // ---------------------------------------------------------------- Registro (RF-01, RF-18)

    @Transactional
    public Mensaje registrar(RegistroRequest r) {
        if (r.rol() != null && !Rol.POSTULANTE.equalsIgnoreCase(r.rol())) {
            log.warn("RN-02: intento de registro público con rol '{}' para {}", r.rol(), r.correo());
            throw new ApiException(HttpStatus.FORBIDDEN, "Acceso denegado");
        }
        if (!Boolean.TRUE.equals(r.consentimientoVoz())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Debes aceptar el consentimiento de uso de tu voz.");
        }
        Usuario u = cuentas.crear(r.nombres(), r.apellidos(), r.telefono(), null, r.correo(), r.password(),
                Usuario.PENDIENTE, Rol.POSTULANTE, true, false);
        enviarVerificacion(u);
        return new Mensaje("Cuenta creada. Revisa tu correo para activarla (el enlace vence en 24 horas).");
    }

    @Transactional
    public Mensaje verificarCorreo(String codigo) {
        TokenCuenta t = tokens.buscarVigente(codigo, TokenCuenta.VERIFICACION_CORREO);
        Usuario u = t.getUsuario();
        if (Usuario.PENDIENTE.equals(u.getEstado())) {
            u.setEstado(Usuario.ACTIVA);
            usuarios.save(u);
        }
        tokens.marcarUsado(t);
        return new Mensaje("Cuenta verificada. Ya puedes iniciar sesión.");
    }

    /** Siempre responde lo mismo para no revelar qué correos existen. */
    @Transactional
    public Mensaje reenviarVerificacion(String correo) {
        cuentas.buscarPorCorreo(correo)
                .filter(u -> Usuario.PENDIENTE.equals(u.getEstado()))
                .filter(u -> Rol.POSTULANTE.equals(cuentas.rolActivo(u)))
                .ifPresent(this::enviarVerificacion);
        return new Mensaje("Si la cuenta existe y está pendiente, enviamos un nuevo enlace de verificación.");
    }

    private void enviarVerificacion(Usuario u) {
        String codigo = tokens.crear(u, TokenCuenta.VERIFICACION_CORREO, TokenService.VIGENCIA_VERIFICACION);
        mail.enviar(u.getCorreo(), "InterviewAI · Confirma tu correo",
                "Hola " + u.getPersona().getNombres() + ",\n\n"
                        + "Confirma tu correo para activar tu cuenta de InterviewAI:\n"
                        + frontendUrl + "/verificar?token=" + codigo + "\n\n"
                        + "El enlace vence en 24 horas.");
    }

    // ---------------------------------------------------------------- Inicio de sesión (RF-02, RN-01)

    /** Sin @Transactional: el contador de intentos debe guardarse aunque se lance la excepción. */
    public LoginResponse login(LoginRequest r) {
        Usuario u = cuentas.buscarPorCorreo(r.correo())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, CREDENCIALES_INVALIDAS));
        Instant ahora = Instant.now();

        if (u.getBloqueadoHasta() != null) {
            if (ahora.isBefore(u.getBloqueadoHasta())) {
                long minutos = Math.max(1, Duration.between(ahora, u.getBloqueadoHasta()).toMinutes() + 1);
                throw new ApiException(HttpStatus.LOCKED,
                        "Cuenta bloqueada temporalmente por intentos fallidos. Intenta de nuevo en " + minutos + " min.");
            }
            // transcurrieron los 15 minutos: el bloqueo se levanta solo
            u.setBloqueadoHasta(null);
            u.setIntentosFallidos(0);
            if (Usuario.BLOQUEADA.equals(u.getEstado())) {
                u.setEstado(Usuario.ACTIVA);
            }
        }

        if (!encoder.matches(r.password(), u.getPasswordHash())) {
            u.setIntentosFallidos(u.getIntentosFallidos() + 1);
            if (u.getIntentosFallidos() >= MAX_INTENTOS) {
                u.setBloqueadoHasta(ahora.plus(DURACION_BLOQUEO));
                if (Usuario.ACTIVA.equals(u.getEstado())) {
                    u.setEstado(Usuario.BLOQUEADA);
                }
                usuarios.save(u);
                log.warn("RN-01: cuenta {} bloqueada 15 min por {} intentos fallidos", u.getCorreo(), MAX_INTENTOS);
                throw new ApiException(HttpStatus.LOCKED,
                        "Superaste los 5 intentos. La cuenta queda bloqueada 15 minutos.");
            }
            usuarios.save(u);
            throw new ApiException(HttpStatus.UNAUTHORIZED, CREDENCIALES_INVALIDAS);
        }

        switch (u.getEstado()) {
            case Usuario.PENDIENTE -> throw new ApiException(HttpStatus.FORBIDDEN,
                    "Confirma tu correo o activa tu invitación antes de iniciar sesión.");
            case Usuario.DESHABILITADA -> throw new ApiException(HttpStatus.FORBIDDEN,
                    "Tu cuenta está deshabilitada. Contacta al administrador.");
            default -> { /* activa */ }
        }

        String rol = cuentas.rolActivo(u);
        u.setIntentosFallidos(0);
        u.setBloqueadoHasta(null);
        u.setUltimoAcceso(ahora);
        usuarios.save(u);
        return respuestaLogin(u, rol);
    }

    // ---------------------------------------------------------------- Invitaciones (RF-17, RF-19)

    public InvitacionInfo verInvitacion(String codigo) {
        TokenCuenta t = tokens.buscarVigente(codigo, TokenCuenta.INVITACION);
        Usuario u = t.getUsuario();
        return new InvitacionInfo(u.getPersona().getNombres(), u.getPersona().getApellidos(), u.getCorreo(),
                u.getPersona().getEmpresa(), cuentas.rolActivo(u));
    }

    @Transactional
    public LoginResponse activarInvitacion(ActivarRequest r) {
        PasswordPolicy.validarFuerte(r.password());
        TokenCuenta t = tokens.buscarVigente(r.token(), TokenCuenta.INVITACION);
        Usuario u = t.getUsuario();
        if (!Usuario.PENDIENTE.equals(u.getEstado())) {
            throw new ApiException(HttpStatus.CONFLICT, "La cuenta ya fue activada o está deshabilitada.");
        }
        u.setPasswordHash(encoder.encode(r.password()));
        u.setEstado(Usuario.ACTIVA);
        u.setDebeCambiarPassword(false);
        u.setUltimoAcceso(Instant.now());
        usuarios.save(u);
        tokens.marcarUsado(t);
        return respuestaLogin(u, cuentas.rolActivo(u));
    }

    // ---------------------------------------------------------------- Recuperar contraseña

    /**
     * Envía un enlace de un solo uso (30 min) para definir una contraseña nueva. Sirve también para una
     * cuenta bloqueada por intentos fallidos. Siempre responde lo mismo para no revelar qué correos existen.
     */
    @Transactional
    public Mensaje solicitarRecuperacion(String correo) {
        cuentas.buscarPorCorreo(correo)
                .filter(u -> Usuario.ACTIVA.equals(u.getEstado()) || Usuario.BLOQUEADA.equals(u.getEstado()))
                .ifPresent(u -> {
                    String codigo = tokens.crear(u, TokenCuenta.RECUPERACION_PASSWORD, TokenService.VIGENCIA_RECUPERACION);
                    mail.enviar(u.getCorreo(), "InterviewAI · Recupera tu contraseña",
                            "Hola " + u.getPersona().getNombres() + ",\n\n"
                                    + "Recibimos una solicitud para cambiar la contraseña de tu cuenta de InterviewAI.\n"
                                    + "Define una contraseña nueva aquí:\n"
                                    + frontendUrl + "/restablecer-password?token=" + codigo + "\n\n"
                                    + "El enlace vence en 30 minutos y solo se puede usar una vez.\n"
                                    + "Si no fuiste tú, ignora este correo: tu contraseña actual sigue siendo válida.");
                    log.info("Recuperación de contraseña solicitada para la cuenta {}", u.getId());
                });
        return new Mensaje("Si el correo pertenece a una cuenta activa, te enviamos un enlace para cambiar tu contraseña.");
    }

    @Transactional
    public Mensaje restablecerPassword(RestablecerPasswordRequest r) {
        PasswordPolicy.validarFuerte(r.password());
        TokenCuenta t = tokens.buscarVigente(r.token(), TokenCuenta.RECUPERACION_PASSWORD);
        Usuario u = t.getUsuario();
        if (!Usuario.ACTIVA.equals(u.getEstado()) && !Usuario.BLOQUEADA.equals(u.getEstado())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Esta cuenta no puede cambiar su contraseña. Contacta al administrador.");
        }
        u.setPasswordHash(encoder.encode(r.password()));
        u.setDebeCambiarPassword(false);
        // quien demuestra que controla su correo recupera el acceso aunque estuviera bloqueado (RN-01)
        u.setIntentosFallidos(0);
        u.setBloqueadoHasta(null);
        u.setEstado(Usuario.ACTIVA);
        usuarios.save(u);
        tokens.marcarUsado(t);
        mail.enviar(u.getCorreo(), "InterviewAI · Tu contraseña cambió",
                "Hola " + u.getPersona().getNombres() + ",\n\n"
                        + "La contraseña de tu cuenta de InterviewAI se cambió correctamente.\n"
                        + "Si no fuiste tú, contacta de inmediato al administrador.");
        return new Mensaje("Tu contraseña se cambió. Ya puedes iniciar sesión con la nueva.");
    }

    // ---------------------------------------------------------------- Cuenta propia

    @Transactional
    public LoginResponse cambiarPassword(AuthUser actual, CambiarPasswordRequest r) {
        Usuario u = usuarios.findById(actual.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Usuario no encontrado."));
        if (!encoder.matches(r.passwordActual(), u.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "La contraseña actual no es correcta.");
        }
        if (r.passwordActual().equals(r.passwordNueva())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "La nueva contraseña debe ser distinta de la actual.");
        }
        PasswordPolicy.validarFuerte(r.passwordNueva());
        u.setPasswordHash(encoder.encode(r.passwordNueva()));
        u.setDebeCambiarPassword(false);
        usuarios.save(u);
        return respuestaLogin(u, cuentas.rolActivo(u));
    }

    public UsuarioInfo me(AuthUser actual) {
        Usuario u = usuarios.findById(actual.id())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Usuario no encontrado."));
        return cuentas.info(u, cuentas.rolActivo(u));
    }

    /**
     * RNF-03: la sesión vence tras 60 min de INACTIVIDAD. Mientras el usuario usa la aplicación, el frontend
     * llama a este endpoint y recibe un token nuevo con otros 60 min. Si el token ya venció, la petición no
     * llega aquí (401) y hay que iniciar sesión de nuevo. Se vuelve a leer la cuenta, así que un usuario
     * deshabilitado o con el rol cambiado no puede seguir renovando su token anterior.
     */
    @Transactional
    public LoginResponse renovar(AuthUser actual) {
        Usuario u = usuarios.findById(actual.id())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Sesión no válida. Inicia sesión de nuevo."));
        if (!Usuario.ACTIVA.equals(u.getEstado())) {
            log.warn("RNF-03: renovación rechazada para la cuenta {} en estado {}", u.getId(), u.getEstado());
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Sesión no válida. Inicia sesión de nuevo.");
        }
        u.setUltimoAcceso(Instant.now());
        usuarios.save(u);
        return respuestaLogin(u, cuentas.rolActivo(u));
    }

    private LoginResponse respuestaLogin(Usuario u, String rol) {
        return new LoginResponse(jwt.generar(u, rol), "Bearer", jwt.expiracionSegundos(), cuentas.info(u, rol));
    }
}
