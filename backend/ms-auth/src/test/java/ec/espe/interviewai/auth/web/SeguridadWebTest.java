package ec.espe.interviewai.auth.web;

import ec.espe.interviewai.auth.Fixtures;
import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.security.JwtService;
import ec.espe.interviewai.auth.security.SecurityConfig;
import ec.espe.interviewai.auth.service.AdminCuentasService;
import ec.espe.interviewai.auth.service.AuthService;
import ec.espe.interviewai.auth.web.dto.Dtos.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** RNF-02: cada petición valida token y rol; fuera del rol responde "Acceso denegado" sin datos. */
@WebMvcTest(controllers = {AuthController.class, AdminController.class})
@Import({SecurityConfig.class, JwtService.class})
@TestPropertySource(properties = {"app.jwt.secret=" + Fixtures.JWT_SECRET, "app.jwt.expiration-minutes=60"})
class SeguridadWebTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private JwtService jwt;
    @MockitoBean
    private AuthService auth;
    @MockitoBean
    private AdminCuentasService admin;

    private String token(String rol, boolean debeCambiar) {
        Usuario u = Fixtures.usuario("u@x.com", Usuario.ACTIVA, "h");
        u.setDebeCambiarPassword(debeCambiar);
        return "Bearer " + jwt.generar(u, rol);
    }

    private static LoginResponse login() {
        return new LoginResponse("tok", "Bearer", 3600, null);
    }

    @Test
    void loginYRegistroSonPublicos() throws Exception {
        when(auth.login(any())).thenReturn(login());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"a@b.com\",\"password\":\"x\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.token").value("tok"));

        when(auth.registrar(any())).thenReturn(new Mensaje("ok"));
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombres\":\"A\",\"apellidos\":\"B\",\"correo\":\"a@b.com\",\"password\":\"Secreta123\",\"consentimientoVoz\":true}"))
                .andExpect(status().isCreated());
    }

    @Test
    void datosInvalidosDevuelvenLosCampos() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombres\":\"\",\"apellidos\":\"B\",\"correo\":\"no-es-correo\",\"password\":\"x\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Datos inválidos"))
                .andExpect(jsonPath("$.campos.correo").exists());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{roto"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.error").value("Petición mal formada"));
    }

    @Test
    void losErroresDelServicioConservanSuCodigo() throws Exception {
        when(auth.login(any())).thenThrow(new ApiException(HttpStatus.LOCKED, "Cuenta bloqueada"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"a@b.com\",\"password\":\"x\"}"))
                .andExpect(status().isLocked()).andExpect(jsonPath("$.error").value("Cuenta bloqueada"));
    }

    @Test
    void sinTokenOTokenFalsoEs401() throws Exception {
        mvc.perform(get("/api/auth/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer falso"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/refresh")).andExpect(status().isUnauthorized());
    }

    @Test
    void unPostulanteNoEntraAAdministracion() throws Exception {
        mvc.perform(get("/api/admin/usuarios").header("Authorization", token(Rol.POSTULANTE, false)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("Acceso denegado"))
                .andExpect(jsonPath("$.content").doesNotExist());
        mvc.perform(post("/api/admin/reclutadores").header("Authorization", token(Rol.RECLUTADOR, false))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombres\":\"C\",\"apellidos\":\"M\",\"correo\":\"c@x.com\",\"empresa\":\"E\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void elAdministradorGestionaCuentas() throws Exception {
        String t = token(Rol.ADMINISTRADOR, false);
        when(admin.listar(any(), any(), any(), anyInt(), anyInt())).thenReturn(new PageResponse<>(List.of(), 0, 10, 0, 0));
        mvc.perform(get("/api/admin/usuarios").param("rol", "RECLUTADOR").header("Authorization", t))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));

        when(admin.resumen()).thenReturn(new ResumenCuentas(1, 2, 3));
        mvc.perform(get("/api/admin/resumen").header("Authorization", t))
                .andExpect(status().isOk()).andExpect(jsonPath("$.cuentasDeshabilitadas").value(3));

        UsuarioInfo info = new UsuarioInfo(UUID.randomUUID(), "c@x.com", "C", "M", "E", Rol.RECLUTADOR,
                Usuario.PENDIENTE, false, null, null);
        when(admin.invitarReclutador(any(), any())).thenReturn(info);
        mvc.perform(post("/api/admin/reclutadores").header("Authorization", t).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nombres\":\"C\",\"apellidos\":\"M\",\"correo\":\"c@x.com\",\"empresa\":\"E\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.rol").value(Rol.RECLUTADOR));

        when(admin.deshabilitar(any(), any())).thenReturn(info);
        mvc.perform(post("/api/admin/usuarios/{id}/deshabilitar", UUID.randomUUID()).header("Authorization", t))
                .andExpect(status().isOk());
        mvc.perform(post("/api/admin/usuarios/no-es-uuid/deshabilitar").header("Authorization", t))
                .andExpect(status().isBadRequest());
    }

    @Test
    void conClaveTemporalSoloPuedeCambiarla() throws Exception {
        String t = token(Rol.ADMINISTRADOR, true);
        mvc.perform(get("/api/admin/usuarios").header("Authorization", t)).andExpect(status().isForbidden());
        mvc.perform(get("/api/auth/me").header("Authorization", t)).andExpect(status().isOk());
        when(auth.cambiarPassword(any(), any())).thenReturn(login());
        mvc.perform(post("/api/auth/change-password").header("Authorization", t).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"passwordActual\":\"Temp#2026\",\"passwordNueva\":\"Nueva#2026\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void renovarLaSesionConUnTokenValido() throws Exception {
        when(auth.renovar(any())).thenReturn(login());
        mvc.perform(post("/api/auth/refresh").header("Authorization", token(Rol.POSTULANTE, false)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.expiraEnSegundos").value(3600));
    }

    @Test
    void enlacesDeVerificacionEInvitacion() throws Exception {
        when(auth.verificarCorreo("abc")).thenReturn(new Mensaje("ok"));
        mvc.perform(get("/api/auth/verify").param("token", "abc")).andExpect(status().isOk());
        mvc.perform(get("/api/auth/verify")).andExpect(status().isBadRequest());
        when(auth.verInvitacion("inv")).thenReturn(new InvitacionInfo("C", "M", "c@x.com", "E", Rol.RECLUTADOR));
        mvc.perform(get("/api/auth/invitacion").param("token", "inv")).andExpect(status().isOk());
        when(auth.activarInvitacion(any())).thenReturn(login());
        mvc.perform(post("/api/auth/activate").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"inv\",\"password\":\"Reclu#2026\"}")).andExpect(status().isOk());
        when(auth.reenviarVerificacion(any())).thenReturn(new Mensaje("ok"));
        mvc.perform(post("/api/auth/resend-verification").contentType(MediaType.APPLICATION_JSON)
                .content("{\"correo\":\"a@b.com\"}")).andExpect(status().isOk());
    }

    @Test
    void recuperarContrasenaEsPublicoYValidaLaEntrada() throws Exception {
        when(auth.solicitarRecuperacion(any())).thenReturn(new Mensaje("ok"));
        mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"correo\":\"a@b.com\"}")).andExpect(status().isOk());
        mvc.perform(post("/api/auth/forgot-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"correo\":\"no-es-correo\"}")).andExpect(status().isBadRequest());
        when(auth.restablecerPassword(any())).thenReturn(new Mensaje("ok"));
        mvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"rec\",\"password\":\"Nueva#2026\"}")).andExpect(status().isOk());
        mvc.perform(post("/api/auth/reset-password").contentType(MediaType.APPLICATION_JSON)
                .content("{\"password\":\"Nueva#2026\"}")).andExpect(status().isBadRequest());
    }
}
