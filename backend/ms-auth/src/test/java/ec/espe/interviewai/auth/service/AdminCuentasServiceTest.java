package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.Fixtures;
import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.TokenCuenta;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.domain.UsuarioRol;
import ec.espe.interviewai.auth.repository.UsuarioRepository;
import ec.espe.interviewai.auth.repository.UsuarioRolRepository;
import ec.espe.interviewai.auth.security.AuthUser;
import ec.espe.interviewai.auth.web.ApiException;
import ec.espe.interviewai.auth.web.dto.Dtos.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AdminCuentasServiceTest {

    private UsuarioRepository usuarios;
    private UsuarioRolRepository usuarioRoles;
    private CuentaService cuentas;
    private TokenService tokens;
    private MailService mail;
    private AdminCuentasService admin;
    private final AuthUser yo = new AuthUser(UUID.randomUUID(), "admin@x.com", Rol.ADMINISTRADOR, false);

    @BeforeEach
    void setUp() {
        usuarios = mock(UsuarioRepository.class);
        usuarioRoles = mock(UsuarioRolRepository.class);
        cuentas = mock(CuentaService.class);
        tokens = mock(TokenService.class);
        mail = mock(MailService.class);
        admin = new AdminCuentasService(usuarios, usuarioRoles, cuentas, tokens, mail, "http://front");
        when(cuentas.info(any(), any())).thenAnswer(inv -> {
            Usuario u = inv.getArgument(0);
            return new UsuarioInfo(u.getId(), u.getCorreo(), u.getPersona().getNombres(), u.getPersona().getApellidos(),
                    u.getPersona().getEmpresa(), inv.getArgument(1), u.getEstado(), false, null, null);
        });
        when(tokens.crear(any(), eq(TokenCuenta.INVITACION), any())).thenReturn("inv");
    }

    private Usuario registrado(String correo, String estado, String rol) {
        Usuario u = Fixtures.usuario(correo, estado, "h");
        when(usuarios.findById(u.getId())).thenReturn(Optional.of(u));
        when(cuentas.rolActivo(u)).thenReturn(rol);
        return u;
    }

    private static HttpStatus estado(Throwable t) {
        return ((ApiException) t).getStatus();
    }

    @Test
    void listarFiltraTextoYPagina() {
        Usuario a = Fixtures.usuario("carlos@pichincha.com", Usuario.ACTIVA, "h");
        a.getPersona().setNombres("Carlos");
        Usuario b = Fixtures.usuario("lucia@x.com", Usuario.ACTIVA, "h");
        Usuario c = Fixtures.usuario("pedro@pichincha.com", Usuario.ACTIVA, "h");
        when(usuarioRoles.buscar("RECLUTADOR", "activa")).thenReturn(List.of(
                Fixtures.usuarioRol(a, Rol.RECLUTADOR), Fixtures.usuarioRol(b, Rol.RECLUTADOR),
                Fixtures.usuarioRol(c, Rol.RECLUTADOR)));

        PageResponse<UsuarioInfo> p = admin.listar("reclutador", "ACTIVA", " PICHINCHA ", 0, 1);
        assertThat(p.totalElements()).isEqualTo(2);
        assertThat(p.totalPages()).isEqualTo(2);
        assertThat(p.content()).extracting(UsuarioInfo::correo).containsExactly("carlos@pichincha.com");

        PageResponse<UsuarioInfo> todo = admin.listar("reclutador", "activa", null, 0, 10);
        assertThat(todo.content()).hasSize(3);
        assertThat(admin.listar("reclutador", "activa", null, 5, 10).content()).isEmpty();
    }

    @Test
    void resumenCuentaLosReclutadoresPorEstado() {
        when(usuarioRoles.countByRol_NombreAndEstadoAndUsuario_Estado(Rol.RECLUTADOR, UsuarioRol.ACTIVO, Usuario.ACTIVA))
                .thenReturn(4L);
        assertThat(admin.resumen().reclutadoresActivos()).isEqualTo(4);
    }

    @Test
    void invitarReclutadorEnviaEnlaceDeActivacion() {
        Usuario u = Fixtures.usuario("rec@x.com", Usuario.PENDIENTE, "h");
        when(cuentas.crear(any(), any(), any(), any(), any(), isNull(), any(), any(), anyBoolean(), anyBoolean())).thenReturn(u);

        UsuarioInfo i = admin.invitarReclutador(new InvitarReclutadorRequest("C", "M", "rec@x.com", " Banco ", null), yo);

        assertThat(i.rol()).isEqualTo(Rol.RECLUTADOR);
        verify(cuentas).crear("C", "M", null, "Banco", "rec@x.com", null, Usuario.PENDIENTE, Rol.RECLUTADOR, false, false);
        verify(mail).enviar(eq("rec@x.com"), contains("reclutador"), contains("http://front/activar?token=inv"));
    }

    @Test
    void invitarAdministrador() {
        Usuario u = Fixtures.usuario("adm@x.com", Usuario.PENDIENTE, "h");
        when(cuentas.crear(any(), any(), any(), any(), any(), isNull(), any(), any(), anyBoolean(), anyBoolean())).thenReturn(u);
        assertThat(admin.invitarAdministrador(new InvitarAdministradorRequest("A", "B", "adm@x.com"), yo).rol())
                .isEqualTo(Rol.ADMINISTRADOR);
        verify(mail).enviar(eq("adm@x.com"), contains("administrador"), anyString());
    }

    @Test
    void reenviarInvitacionSoloParaCuentasInvitadasPendientes() {
        Usuario post = registrado("p@x.com", Usuario.PENDIENTE, Rol.POSTULANTE);
        assertThatThrownBy(() -> admin.reenviarInvitacion(post.getId()))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));

        Usuario activo = registrado("r@x.com", Usuario.ACTIVA, Rol.RECLUTADOR);
        assertThatThrownBy(() -> admin.reenviarInvitacion(activo.getId()))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.CONFLICT));

        Usuario pendiente = registrado("n@x.com", Usuario.PENDIENTE, Rol.RECLUTADOR);
        assertThat(admin.reenviarInvitacion(pendiente.getId()).mensaje()).contains("n@x.com");
        verify(mail).enviar(eq("n@x.com"), anyString(), contains("token=inv"));
    }

    @Test
    void deshabilitarYReactivarUnReclutador() {
        Usuario r = registrado("r@x.com", Usuario.ACTIVA, Rol.RECLUTADOR);
        assertThat(admin.deshabilitar(r.getId(), yo).estado()).isEqualTo(Usuario.DESHABILITADA);

        r.setIntentosFallidos(3);
        assertThat(admin.reactivar(r.getId(), yo).estado()).isEqualTo(Usuario.ACTIVA);
        assertThat(r.getIntentosFallidos()).isZero();
        assertThatThrownBy(() -> admin.reactivar(r.getId(), yo))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void noSeDeshabilitaAUnoMismoNiAPostulantes() {
        Usuario propio = registrado("admin@x.com", Usuario.ACTIVA, Rol.ADMINISTRADOR);
        AuthUser mismo = new AuthUser(propio.getId(), "admin@x.com", Rol.ADMINISTRADOR, false);
        assertThatThrownBy(() -> admin.deshabilitar(propio.getId(), mismo))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));

        Usuario post = registrado("p@x.com", Usuario.ACTIVA, Rol.POSTULANTE);
        assertThatThrownBy(() -> admin.deshabilitar(post.getId(), yo))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    @Test
    void cuentaInexistenteEs404() {
        when(usuarios.findById(any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> admin.deshabilitar(UUID.randomUUID(), yo))
                .satisfies(e -> assertThat(estado(e)).isEqualTo(HttpStatus.NOT_FOUND));
    }
}
