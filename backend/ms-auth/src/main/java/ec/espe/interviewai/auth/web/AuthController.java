package ec.espe.interviewai.auth.web;

import ec.espe.interviewai.auth.security.AuthUser;
import ec.espe.interviewai.auth.service.AuthService;
import ec.espe.interviewai.auth.web.dto.Dtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public Mensaje registrar(@Valid @RequestBody RegistroRequest r) {
        return auth.registrar(r);
    }

    @GetMapping("/verify")
    public Mensaje verificar(@RequestParam String token) {
        return auth.verificarCorreo(token);
    }

    @PostMapping("/resend-verification")
    public Mensaje reenviar(@Valid @RequestBody CorreoRequest r) {
        return auth.reenviarVerificacion(r.correo());
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest r) {
        return auth.login(r);
    }

    @GetMapping("/invitacion")
    public InvitacionInfo invitacion(@RequestParam String token) {
        return auth.verInvitacion(token);
    }

    @PostMapping("/activate")
    public LoginResponse activar(@Valid @RequestBody ActivarRequest r) {
        return auth.activarInvitacion(r);
    }

    /** Olvidé mi contraseña: envía un enlace de un solo uso (30 min). Siempre responde lo mismo. */
    @PostMapping("/forgot-password")
    public Mensaje olvidePassword(@Valid @RequestBody CorreoRequest r) {
        return auth.solicitarRecuperacion(r.correo());
    }

    @PostMapping("/reset-password")
    public Mensaje restablecerPassword(@Valid @RequestBody RestablecerPasswordRequest r) {
        return auth.restablecerPassword(r);
    }

    @PostMapping("/change-password")
    public LoginResponse cambiarPassword(@AuthenticationPrincipal AuthUser user,
                                         @Valid @RequestBody CambiarPasswordRequest r) {
        return auth.cambiarPassword(user, r);
    }

    /** RNF-03: renueva la sesión mientras hay actividad (mismo formato que el login). */
    @PostMapping("/refresh")
    public LoginResponse renovar(@AuthenticationPrincipal AuthUser user) {
        return auth.renovar(user);
    }

    @GetMapping("/me")
    public UsuarioInfo me(@AuthenticationPrincipal AuthUser user) {
        return auth.me(user);
    }
}
