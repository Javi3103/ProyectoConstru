package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.Fixtures;
import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.TokenCuenta;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.domain.UsuarioRol;
import ec.espe.interviewai.auth.repository.TokenCuentaRepository;
import ec.espe.interviewai.auth.repository.UsuarioRolRepository;
import ec.espe.interviewai.auth.security.Cifrador;
import ec.espe.interviewai.auth.web.ApiException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Política de contraseñas, enlaces de un solo uso, correo y tareas de arranque. */
class SoporteTest {

    // ------------------------------------------------------------ PasswordPolicy

    @ParameterizedTest
    @ValueSource(strings = {"Corta#1", "sinmayuscula#1", "SinNumero#", "SinEspecial1", ""})
    void rechazaClavesDebiles(String clave) {
        assertThatThrownBy(() -> PasswordPolicy.validarFuerte(clave)).isInstanceOf(ApiException.class);
    }

    @Test
    void aceptaUnaClaveFuerte() {
        assertThatCode(() -> PasswordPolicy.validarFuerte("Reclu#2026")).doesNotThrowAnyException();
        assertThatThrownBy(() -> PasswordPolicy.validarFuerte(null)).isInstanceOf(ApiException.class);
    }

    // ------------------------------------------------------------ TokenService (RN-11)

    @Test
    void soloSeGuardaElHashDelEnlace() {
        TokenCuentaRepository repo = mock(TokenCuentaRepository.class);
        TokenService tokens = new TokenService(repo);
        Usuario u = Fixtures.usuario("a@b.com", Usuario.PENDIENTE, "h");

        String codigo = tokens.crear(u, TokenCuenta.VERIFICACION_CORREO, Duration.ofHours(24));

        ArgumentCaptor<TokenCuenta> t = ArgumentCaptor.forClass(TokenCuenta.class);
        verify(repo).invalidarPendientes(u, TokenCuenta.VERIFICACION_CORREO);
        verify(repo).save(t.capture());
        assertThat(t.getValue().getTokenHash()).isEqualTo(TokenService.hash(codigo)).isNotEqualTo(codigo);
        assertThat(t.getValue().getFechaExpiracion()).isAfter(Instant.now().plus(Duration.ofHours(23)));
    }

    @Test
    void enlaceInexistenteUsadoOVencido() {
        TokenCuentaRepository repo = mock(TokenCuentaRepository.class);
        TokenService tokens = new TokenService(repo);
        when(repo.findByTokenHashAndTipo(any(), any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> tokens.buscarVigente("x", TokenCuenta.INVITACION))
                .satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        TokenCuenta t = new TokenCuenta();
        t.setFechaExpiracion(Instant.now().plusSeconds(60));
        when(repo.findByTokenHashAndTipo(any(), any())).thenReturn(Optional.of(t));
        assertThat(tokens.buscarVigente("x", TokenCuenta.INVITACION)).isSameAs(t);

        tokens.marcarUsado(t);
        assertThat(t.isUsado()).isTrue();
        assertThatThrownBy(() -> tokens.buscarVigente("x", TokenCuenta.INVITACION))
                .satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        t.setUsado(false);
        t.setFechaExpiracion(Instant.now().minusSeconds(1));
        assertThatThrownBy(() -> tokens.buscarVigente("x", TokenCuenta.INVITACION))
                .satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.GONE));
    }

    // ------------------------------------------------------------ MailService

    @Test
    void elCorreoSaleConElRemitenteConfigurado() {
        JavaMailSender sender = mock(JavaMailSender.class);
        new MailService(sender, "no-reply@x.com").enviar("a@b.com", "Asunto", "Cuerpo");
        ArgumentCaptor<SimpleMailMessage> m = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(m.capture());
        assertThat(m.getValue().getFrom()).isEqualTo("no-reply@x.com");
        assertThat(m.getValue().getTo()).containsExactly("a@b.com");
    }

    @Test
    void unFalloDelServidorDeCorreoNoTumbaElRegistro() {
        JavaMailSender sender = mock(JavaMailSender.class);
        doThrow(new MailSendException("caído")).when(sender).send(any(SimpleMailMessage.class));
        assertThatCode(() -> new MailService(sender, "x@x.com").enviar("a@b.com", "A", "B"))
                .doesNotThrowAnyException();
    }

    // ------------------------------------------------------------ Arranque (RF-19, RNF-04)

    @Test
    void creaElAdministradorInicialSoloSiNoHayNinguno() {
        UsuarioRolRepository repo = mock(UsuarioRolRepository.class);
        CuentaService cuentas = mock(CuentaService.class);
        AdminInicialRunner runner = new AdminInicialRunner(repo, cuentas, "admin@x.com", "Temp#2026");

        when(repo.existsByRol_NombreAndEstado(Rol.ADMINISTRADOR, UsuarioRol.ACTIVO)).thenReturn(true);
        runner.run(null);
        verifyNoInteractions(cuentas);

        when(repo.existsByRol_NombreAndEstado(Rol.ADMINISTRADOR, UsuarioRol.ACTIVO)).thenReturn(false);
        runner.run(null);
        verify(cuentas).crear("Administrador", "Inicial", null, null, "admin@x.com", "Temp#2026",
                Usuario.ACTIVA, Rol.ADMINISTRADOR, false, true);
    }

    @Test
    void cifraLosDatosQueEstabanEnClaro() {
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        Cifrador cifrador = Fixtures.cifrador();
        UUID idU = UUID.randomUUID();
        UUID idP = UUID.randomUUID();
        when(jdbc.queryForList(startsWith("select id_usuario"))).thenReturn(List.of(Map.of("id_usuario", idU, "correo", " Ana@X.com")));
        Map<String, Object> persona = new HashMap<>();
        persona.put("id_persona", idP);
        persona.put("nombres", "Ana");
        persona.put("apellidos", "Pérez");
        persona.put("telefono", null);
        persona.put("empresa", cifrador.cifrar("ESPE"));
        when(jdbc.queryForList(startsWith("select id_persona"))).thenReturn(List.of(persona));

        new CifradoInicialRunner(jdbc, cifrador).run(null);

        verify(jdbc).update(startsWith("update usuario"), argThat((String c) -> Cifrador.estaCifrado(c)),
                eq(cifrador.indice("ana@x.com")), eq(idU));
        verify(jdbc).update(startsWith("update persona"),
                argThat((String n) -> "Ana".equals(cifrador.descifrar(n)) && Cifrador.estaCifrado(n)),
                argThat((String a) -> Cifrador.estaCifrado(a)), isNull(), eq(persona.get("empresa")), eq(idP));
    }
}
