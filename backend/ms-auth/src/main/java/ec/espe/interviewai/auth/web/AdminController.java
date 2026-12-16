package ec.espe.interviewai.auth.web;

import ec.espe.interviewai.auth.security.AuthUser;
import ec.espe.interviewai.auth.service.AdminCuentasService;
import ec.espe.interviewai.auth.web.dto.Dtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** Gestión de cuentas. Solo ADMINISTRADOR (regla en SecurityConfig y en cada método). */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMINISTRADOR')")
public class AdminController {

    private final AdminCuentasService admin;

    public AdminController(AdminCuentasService admin) {
        this.admin = admin;
    }

    @GetMapping("/usuarios")
    public PageResponse<UsuarioInfo> listar(@RequestParam(required = false) String rol,
                                            @RequestParam(required = false) String estado,
                                            @RequestParam(required = false) String q,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return admin.listar(rol, estado, q, page, size);
    }

    @GetMapping("/resumen")
    public ResumenCuentas resumen() {
        return admin.resumen();
    }

    @PostMapping("/reclutadores")
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioInfo invitarReclutador(@Valid @RequestBody InvitarReclutadorRequest r,
                                         @AuthenticationPrincipal AuthUser user) {
        return admin.invitarReclutador(r, user);
    }

    @PostMapping("/administradores")
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioInfo invitarAdministrador(@Valid @RequestBody InvitarAdministradorRequest r,
                                            @AuthenticationPrincipal AuthUser user) {
        return admin.invitarAdministrador(r, user);
    }

    @PostMapping("/usuarios/{id}/reenviar-invitacion")
    public Mensaje reenviarInvitacion(@PathVariable UUID id) {
        return admin.reenviarInvitacion(id);
    }

    @PostMapping("/usuarios/{id}/deshabilitar")
    public UsuarioInfo deshabilitar(@PathVariable UUID id, @AuthenticationPrincipal AuthUser user) {
        return admin.deshabilitar(id, user);
    }

    @PostMapping("/usuarios/{id}/reactivar")
    public UsuarioInfo reactivar(@PathVariable UUID id, @AuthenticationPrincipal AuthUser user) {
        return admin.reactivar(id, user);
    }
}
