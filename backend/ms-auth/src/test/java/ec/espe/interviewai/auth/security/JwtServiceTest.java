package ec.espe.interviewai.auth.security;

import ec.espe.interviewai.auth.Fixtures;
import ec.espe.interviewai.auth.domain.Usuario;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.JwtException;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {

    private final JwtService jwt = new JwtService(Fixtures.JWT_SECRET, 60);

    @Test
    void elTokenLlevaElRolDeLaCuenta() {
        Usuario u = Fixtures.usuario("ana@espe.edu.ec", Usuario.ACTIVA, "x");
        u.setDebeCambiarPassword(true);
        AuthUser user = jwt.validar(jwt.generar(u, "RECLUTADOR"));
        assertThat(user.id()).isEqualTo(u.getId());
        assertThat(user.correo()).isEqualTo("ana@espe.edu.ec");
        assertThat(user.rol()).isEqualTo("RECLUTADOR");
        assertThat(user.debeCambiarPassword()).isTrue();
    }

    @Test
    void laSesionDuraSesentaMinutos() {
        assertThat(jwt.expiracionSegundos()).isEqualTo(3600);
    }

    @Test
    void unTokenVencidoSeRechaza() {
        JwtService vencido = new JwtService(Fixtures.JWT_SECRET, -1);
        String token = vencido.generar(Fixtures.usuario("a@b.com", Usuario.ACTIVA, "x"), "POSTULANTE");
        assertThatThrownBy(() -> jwt.validar(token)).isInstanceOf(ExpiredJwtException.class);
    }

    @Test
    void unTokenFirmadoConOtraClaveSeRechaza() {
        JwtService otro = new JwtService("otra-clave-distinta-con-mas-de-32-caracteres-xyz", 60);
        String token = otro.generar(Fixtures.usuario("a@b.com", Usuario.ACTIVA, "x"), "ADMINISTRADOR");
        assertThatThrownBy(() -> jwt.validar(token)).isInstanceOf(JwtException.class);
    }
}
