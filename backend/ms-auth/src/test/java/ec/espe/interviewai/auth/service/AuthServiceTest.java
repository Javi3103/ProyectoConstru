package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.Fixtures;
import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.TokenCuenta;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.repository.UsuarioRepository;
import ec.espe.interviewai.auth.security.AuthUser;
import ec.espe.interviewai.auth.security.JwtService;
import ec.espe.interviewai.auth.web.ApiException;
import ec.espe.interviewai.auth.web.dto.Dtos.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AuthServiceTest {

    private static final BCryptPasswordEncoder ENCODER = new BCryptPasswordEncoder(4);
    private static final String CLAVE = "Secreta123";

    private UsuarioRepository usuarios;
    private CuentaService cuentas;
    private TokenService tokens;
    private MailService mail;
    private JwtService jwt;
    private AuthService auth;

    @BeforeEach
    void setUp() {
        usuarios = mock(UsuarioRepository.class);
        cuentas = mock(CuentaService.class);
        tokens = mock(TokenService.class);
        mail = mock(MailService.class);
        jwt = new JwtService(Fixtures.JWT_SECRET, 60);
        auth = new AuthService(usuarios, cuentas, tokens, mail, jwt, ENCODER, "http://front");
        when(cuentas.rolActivo(any())).thenReturn(Rol.POSTULANTE);
    }

    private Usuario conClave(String estado) {
        Usuario u = Fixtures.usuario("ana@espe.edu.ec", estado, ENCODER.encode(CLAVE));
        when(cuentas.buscarPorCorreo("ana@espe.edu.ec")).thenReturn(Optional.of(u));
        when(usuarios.findById(u.getId())).thenReturn(Optional.of(u));
        return u;
    }

    private static HttpStatus estado(Throwable t) {
        return ((ApiException) t).getStatus();
    }

    // ------------------------------------------------------------ Registro (RF-01, RN-02)

    @Test
    void registroPublicoConOtroRolEsAccesoDenegado() {
        var r = new RegistroRequest("A", "B", "x@y.com", CLAVE, null, true, "ADMINISTRADOR");
        assertThatThrownBy(() -> auth.registrar(r)).satisfies(t -> assertThat(estado(t)).isEqualTo(HttpStatus.FORBIDDEN));
        verify(cuentas, never()).crear(any(), any(), any(), any(), any(), any(), any(), any(), anyBoolean(), anyBoolean());
    }

    @Test
    void registroSinConsentimientoDeVozSeRechaza() {
        var r = new RegistroRequest("A", "B", "x@y.com", CLAVE, null, false, null);
        assertThatThrownBy(() -> auth.registrar(r)).satisfies(t -> assertThat(estado(t)).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void registroCreaPostulantePendienteYEnviaVerificacion() {
        Usuario u = Fixtures.usuario("x@y.com", Usuario.PENDIENTE, "h");
        when(cuentas.crear(any(), any(), any(), any(), any(), any(), any(), any(), anyBoolean(), anyBoolean())).thenReturn(u);
        when(tokens.crear(u, TokenCuenta.VERIFICACION_CORREO, TokenService.VIGENCIA_VERIFICACION)).thenReturn("cod");

        auth.registrar(new RegistroRequest("A", "B", "x@y.com", CLAVE, null, true, "postulante"));

        verify(cuentas).crear("A", "B", null, null, "x@y.com", CLAVE, Usuario.PENDIENTE, Rol.POSTULANTE, true, false);
        verify(mail).enviar(eq("x@y.com"), anyString(), contains("http://front/verificar?token=cod"));
    }

    @Test
    void verificarCorreoActivaLaCuenta() {
        Usuario u = Fixtures.usuario("x@y.com", Usuario.PENDIENTE, "h");
        TokenCuenta t = new TokenCuenta();
        t.setUsuario(u);
        when(tokens.buscarVigente("cod", TokenCuenta.VERIFICACION_CORREO)).thenReturn(t);

        auth.verificarCorreo("cod");

        assertThat(u.getEstado()).isEqualTo(Usuario.ACTIVA);
        verify(tokens).marcarUsado(t);
    }

    @Test
    void reenviarVerificacionNoRevelaSiElCorreoExiste() {
        when(cuentas.buscarPorCorreo(any())).thenReturn(Optional.empty());
        Mensaje m1 = auth.reenviarVerificacion("nadie@x.com");
        conClave(Usuario.PENDIENTE);
        Mensaje m2 = auth.reenviarVerificacion("ana@espe.edu.ec");
        assertThat(m1).isEqualTo(m2);
        verify(mail, times(1)).enviar(eq("ana@espe.edu.ec"), anyString(), anyString());
    }

    // ------------------------------------------------------------ Login (RF-02, RN-01)

    @Test
    void loginCorrectoDevuelveTokenConElRolDeLaCuenta() {
        Usuario u = conClave(Usuario.ACTIVA);
        u.setIntentosFallidos(3);
        LoginResponse r = auth.login(new LoginRequest("ana@espe.edu.ec", CLAVE));
        assertThat(jwt.validar(r.token()).rol()).isEqualTo(Rol.POSTULANTE);
        assertThat(r.expiraEnSegundos()).isEqualTo(3600);
        assertThat(u.getIntentosFallidos()).isZero();
        assertThat(u.getUltimoAcceso()).isNotNull();
    }

    @Test
    void correoInexistenteDaCredencialesInvalidas() {
        when(cuentas.buscarPorCorreo(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> auth.login(new LoginRequest("no@x.com", CLAVE)))
                .satisfies(t -> assertThat(estado(t)).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    void alQuintoIntentoFallidoLaCuentaSeBloquea15Minutos() {
        Usuario u = conClave(Usuario.ACTIVA);
        for (int i = 1; i <= 4; i++) {
            assertThatThrownBy(() -> auth.login(new LoginRequest("ana@espe.edu.ec", "mala")))
                    .satisfies(t -> assertThat(estado(t)).isEqualTo(HttpStatus.UNAUTHORIZED));
        }
        assertThat(u.getIntentosFallidos()).isEqualTo(4);
        assertThatThrownBy(() -> auth.login(new LoginRequest("ana@espe.edu.ec", "mala")))
                .satisfies(t -> assertThat(estado(t)).isEqualTo(HttpStatus.LOCKED));
        assertThat(u.getEstado()).isEqualTo(Usuario.BLOQUEADA);
        assertThat(u.getBloqueadoHasta()).isBetween(Instant.now().plus(14, ChronoUnit.MINUTES),
                Instant.now().plus(16, ChronoUnit.MINUTES));
        // ni con la contraseña correcta entra mientras dure el bloqueo
        assertThatThrownBy(() -> auth.login(new LoginRequest("ana@espe.edu.ec", CLAVE)))
                .satisfies(t -> assertThat(estado(t)).isEqualTo(HttpStatus.LOCKED));
    }

    @Test
    void pasadoElBloqueoPuedeEntrarDeNuevo() {
        Usuario u = conClave(Usuario.BLOQUEADA);
        u.setIntentosFallidos(5);
        u.setBloqueadoHasta(Instant.now().minusSeconds(1));
        auth.login(new LoginRequest("ana@espe.edu.ec", CLAVE));
        assertThat(u.getEstado()).isEqualTo(Usuario.ACTIVA);
        assertThat(u.getBloqueadoHasta()).isNull();
    }

    @Test
    void cuentaPendienteODeshabilitadaNoEntra() {
        Usuario u = conClave(Usuario.PENDIENTE);
        assertThatThrownBy(() -> auth.login(new LoginRequest("ana@espe.edu.ec", CLAVE)))
                .satisfies(t -> assertThat(estado(t)).isEqualTo(HttpStatus.FORBIDDEN));
        u.setEstado(Usuario.DESHABILITADA);
        assertThatThrownBy(() -> auth.login(new LoginRequest("ana@espe.edu.ec", CLAVE)))
                .satisfies(t -> assertThat(estado(t)).isEqualTo(HttpStatus.FORBIDDEN));
    }

    // ------------------------------------------------------------ Invitaciones (RF-17, RF-19)

    @Test
    void activarInvitacionDefineLaClaveYActivaLaCuenta() {
        Usuario u = Fixtures.usuario("rec@x.com", Usuario.PENDIENTE, "h");
        TokenCuenta t = new TokenCuenta();
        t.setUsuario(u);
        when(tokens.buscarVigente("inv", TokenCuenta.INVITACION)).thenReturn(t);
        when(cuentas.rolActivo(u)).thenReturn(Rol.RECLUTADOR);

        assertThat(auth.verInvitacion("inv").rol()).isEqualTo(Rol.RECLUTADOR);
        LoginResponse r = auth.activarInvitacion(new ActivarRequest("inv", "Reclu#2026"));

        assertThat(u.getEstado()).isEqualTo(Usuario.ACTIVA);
        assertThat(ENCODER.matches("Reclu#2026", u.getPasswordHash())).isTrue();
        assertThat(jwt.validar(r.token()).rol()).isEqualTo(Rol.RECLUTADOR);
        verify(tokens).marcarUsado(t);
        assertThatThrownBy(() -> auth.activarInvitacion(new ActivarRequest("inv", "Reclu#2026")))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void activarConClaveDebilSeRechaza() {
        assertThatThrownBy(() -> auth.activarInvitacion(new ActivarRequest("inv", "debil")))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    // ------------------------------------------------------------ Recuperar contraseña

    @Test
    void recuperarEnviaEnlaceYNoRevelaSiElCorreoExiste() {
        when(cuentas.buscarPorCorreo(any())).thenReturn(Optional.empty());
        Mensaje m1 = auth.solicitarRecuperacion("nadie@x.com");
        Usuario u = conClave(Usuario.ACTIVA);
        when(tokens.crear(u, TokenCuenta.RECUPERACION_PASSWORD, TokenService.VIGENCIA_RECUPERACION)).thenReturn("rec");

        Mensaje m2 = auth.solicitarRecuperacion("ana@espe.edu.ec");

        assertThat(m1).isEqualTo(m2);
        verify(mail, times(1)).enviar(eq("ana@espe.edu.ec"), anyString(), contains("http://front/restablecer-password?token=rec"));
    }

    @Test
    void recuperarNoEnviaNadaAUnaCuentaPendienteODeshabilitada() {
        conClave(Usuario.DESHABILITADA);
        auth.solicitarRecuperacion("ana@espe.edu.ec");
        conClave(Usuario.PENDIENTE);
        auth.solicitarRecuperacion("ana@espe.edu.ec");
        verify(tokens, never()).crear(any(), any(), any());
        verify(mail, never()).enviar(any(), any(), any());
    }

    @Test
    void restablecerCambiaLaClaveYDesbloqueaLaCuenta() {
        Usuario u = conClave(Usuario.BLOQUEADA);
        u.setIntentosFallidos(5);
        u.setBloqueadoHasta(Instant.now().plus(10, ChronoUnit.MINUTES));
        TokenCuenta t = new TokenCuenta();
        t.setUsuario(u);
        when(tokens.buscarVigente("rec", TokenCuenta.RECUPERACION_PASSWORD)).thenReturn(t);

        auth.restablecerPassword(new RestablecerPasswordRequest("rec", "Nueva#2026"));

        assertThat(ENCODER.matches("Nueva#2026", u.getPasswordHash())).isTrue();
        assertThat(u.getEstado()).isEqualTo(Usuario.ACTIVA);
        assertThat(u.getIntentosFallidos()).isZero();
        assertThat(u.getBloqueadoHasta()).isNull();
        verify(tokens).marcarUsado(t);
        verify(mail).enviar(eq("ana@espe.edu.ec"), contains("cambió"), anyString());
        // ya puede entrar con la clave nueva
        assertThat(auth.login(new LoginRequest("ana@espe.edu.ec", "Nueva#2026")).token()).isNotBlank();
    }

    @Test
    void restablecerConClaveDebilOCuentaDeshabilitadaSeRechaza() {
        assertThatThrownBy(() -> auth.restablecerPassword(new RestablecerPasswordRequest("rec", "debil")))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));
        verify(tokens, never()).buscarVigente(any(), any());

        Usuario u = conClave(Usuario.DESHABILITADA);
        TokenCuenta t = new TokenCuenta();
        t.setUsuario(u);
        when(tokens.buscarVigente("rec", TokenCuenta.RECUPERACION_PASSWORD)).thenReturn(t);
        assertThatThrownBy(() -> auth.restablecerPassword(new RestablecerPasswordRequest("rec", "Nueva#2026")))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.FORBIDDEN));
        verify(tokens, never()).marcarUsado(any());
    }

    // ------------------------------------------------------------ Cuenta propia

    @Test
    void cambiarClaveTemporalQuitaLaObligacion() {
        Usuario u = conClave(Usuario.ACTIVA);
        u.setDebeCambiarPassword(true);
        AuthUser yo = new AuthUser(u.getId(), u.getCorreo(), Rol.ADMINISTRADOR, true);

        assertThatThrownBy(() -> auth.cambiarPassword(yo, new CambiarPasswordRequest("mala", "Nueva#2026")))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));
        assertThatThrownBy(() -> auth.cambiarPassword(yo, new CambiarPasswordRequest(CLAVE, CLAVE)))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));

        LoginResponse r = auth.cambiarPassword(yo, new CambiarPasswordRequest(CLAVE, "Nueva#2026"));
        assertThat(u.isDebeCambiarPassword()).isFalse();
        assertThat(jwt.validar(r.token()).debeCambiarPassword()).isFalse();
    }

    @Test
    void meDeUnUsuarioInexistenteEs404() {
        when(usuarios.findById(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> auth.me(new AuthUser(UUID.randomUUID(), "a", "POSTULANTE", false)))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void meDevuelveLaInformacionDeLaCuenta() {
        Usuario u = conClave(Usuario.ACTIVA);
        auth.me(new AuthUser(u.getId(), u.getCorreo(), Rol.POSTULANTE, false));
        verify(cuentas).info(u, Rol.POSTULANTE);
    }

    // ------------------------------------------------------------ Renovación de sesión (RNF-03)

    @Test
    void renovarEntregaUnTokenNuevoSiLaCuentaSigueActiva() {
        Usuario u = conClave(Usuario.ACTIVA);
        LoginResponse r = auth.renovar(new AuthUser(u.getId(), u.getCorreo(), Rol.POSTULANTE, false));
        assertThat(jwt.validar(r.token()).id()).isEqualTo(u.getId());
        assertThat(u.getUltimoAcceso()).isNotNull();
    }

    @Test
    void unaCuentaDeshabilitadaNoPuedeRenovar() {
        Usuario u = conClave(Usuario.DESHABILITADA);
        assertThatThrownBy(() -> auth.renovar(new AuthUser(u.getId(), u.getCorreo(), Rol.RECLUTADOR, false)))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.UNAUTHORIZED));
        when(usuarios.findById(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> auth.renovar(new AuthUser(UUID.randomUUID(), "a", "POSTULANTE", false)))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.UNAUTHORIZED));
    }
}
