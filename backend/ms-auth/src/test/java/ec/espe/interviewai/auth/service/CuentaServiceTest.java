package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.Fixtures;
import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.domain.UsuarioRol;
import ec.espe.interviewai.auth.repository.PersonaRepository;
import ec.espe.interviewai.auth.repository.RolRepository;
import ec.espe.interviewai.auth.repository.UsuarioRepository;
import ec.espe.interviewai.auth.repository.UsuarioRolRepository;
import ec.espe.interviewai.auth.security.Cifrador;
import ec.espe.interviewai.auth.web.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class CuentaServiceTest {

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final Cifrador cifrador = Fixtures.cifrador();
    private UsuarioRepository usuarios;
    private RolRepository roles;
    private UsuarioRolRepository usuarioRoles;
    private CuentaService cuentas;

    @BeforeEach
    void setUp() {
        usuarios = mock(UsuarioRepository.class);
        roles = mock(RolRepository.class);
        usuarioRoles = mock(UsuarioRolRepository.class);
        cuentas = new CuentaService(mock(PersonaRepository.class), usuarios, roles, usuarioRoles, encoder, cifrador);
        when(roles.findByNombre(Rol.POSTULANTE)).thenReturn(Optional.of(Fixtures.usuarioRol(null, Rol.POSTULANTE).getRol()));
    }

    @Test
    void creaLaCuentaConCorreoNormalizadoEIndiceCiego() {
        Usuario u = cuentas.crear(" Ana ", "Pérez", null, null, "  Ana@ESPE.edu.ec ", "Secreta123",
                Usuario.PENDIENTE, Rol.POSTULANTE, true, false);

        assertThat(u.getCorreo()).isEqualTo("ana@espe.edu.ec");
        assertThat(u.getCorreoHash()).isEqualTo(cifrador.indice("ana@espe.edu.ec"));
        assertThat(u.getPersona().getNombres()).isEqualTo("Ana");
        assertThat(encoder.matches("Secreta123", u.getPasswordHash())).isTrue();
        ArgumentCaptor<UsuarioRol> ur = ArgumentCaptor.forClass(UsuarioRol.class);
        verify(usuarioRoles).save(ur.capture());
        assertThat(ur.getValue().getRol().getNombre()).isEqualTo(Rol.POSTULANTE);
    }

    @Test
    void sinClaveSeGuardaUnaAleatoria() {
        Usuario u = cuentas.crear("A", "B", null, null, "a@b.com", null, Usuario.PENDIENTE, Rol.POSTULANTE, false, false);
        assertThat(u.getPasswordHash()).isNotBlank();
        assertThat(encoder.matches("", u.getPasswordHash())).isFalse();
    }

    @Test
    void unCorreoRepetidoDa409() {
        when(usuarios.existsByCorreoHash(cifrador.indice("a@b.com"))).thenReturn(true);
        assertThatThrownBy(() -> cuentas.crear("A", "B", null, null, "A@B.com", "x", Usuario.PENDIENTE,
                Rol.POSTULANTE, false, false))
                .satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void unRolNoConfiguradoEsUnErrorDeDespliegue() {
        assertThatThrownBy(() -> cuentas.crear("A", "B", null, null, "a@b.com", "x", Usuario.PENDIENTE,
                "INEXISTENTE", false, false)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void buscaPorElIndiceDelCorreoNormalizado() {
        Usuario u = Fixtures.usuario("a@b.com", Usuario.ACTIVA, "h");
        when(usuarios.findByCorreoHash(cifrador.indice("a@b.com"))).thenReturn(Optional.of(u));
        assertThat(cuentas.buscarPorCorreo(" A@B.COM ")).contains(u);
        assertThat(cuentas.buscarPorCorreo(null)).isEmpty();
    }

    @Test
    void rolActivoEInfo() {
        Usuario u = Fixtures.usuario("a@b.com", Usuario.ACTIVA, "h");
        when(usuarioRoles.findFirstByUsuarioAndEstado(u, UsuarioRol.ACTIVO))
                .thenReturn(Optional.of(Fixtures.usuarioRol(u, Rol.RECLUTADOR)));
        assertThat(cuentas.rolActivo(u)).isEqualTo(Rol.RECLUTADOR);
        assertThat(cuentas.info(u, Rol.RECLUTADOR).empresa()).isEqualTo("ESPE");

        when(usuarioRoles.findFirstByUsuarioAndEstado(any(), any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> cuentas.rolActivo(u))
                .satisfies(e -> assertThat(((ApiException) e).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }
}
