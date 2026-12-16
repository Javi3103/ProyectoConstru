package ec.espe.interviewai.banco.web;

import ec.espe.interviewai.banco.security.AuthUser;
import ec.espe.interviewai.banco.service.PropuestaService;
import ec.espe.interviewai.banco.web.dto.Dtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/banco/propuestas")
public class PropuestaController {

    private final PropuestaService service;

    public PropuestaController(PropuestaService service) {
        this.service = service;
    }

    // ----------------------------------------------------------- RECLUTADOR

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('RECLUTADOR')")
    public PropuestaDto enviar(@Valid @RequestBody PropuestaRequest r, @AuthenticationPrincipal AuthUser user) {
        return service.enviar(r, user);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('RECLUTADOR')")
    public PropuestaDto editar(@PathVariable UUID id, @Valid @RequestBody PropuestaRequest r,
                               @AuthenticationPrincipal AuthUser user) {
        return service.editar(id, r, user);
    }

    @GetMapping("/mias")
    @PreAuthorize("hasRole('RECLUTADOR')")
    public PageResponse<PropuestaDto> mias(@AuthenticationPrincipal AuthUser user,
                                           @RequestParam(required = false) String estado,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "10") int size) {
        return service.mias(user, estado, page, size);
    }

    // ----------------------------------------------------------- ADMINISTRADOR

    @GetMapping
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PageResponse<PropuestaDto> todas(@RequestParam(required = false) String estado,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return service.todas(estado, page, size);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PropuestaDto obtener(@PathVariable UUID id) {
        return service.obtener(id);
    }

    @PostMapping("/{id}/aprobar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PropuestaDto aprobar(@PathVariable UUID id, @AuthenticationPrincipal AuthUser user) {
        return service.aprobar(id, user);
    }

    @PostMapping("/{id}/rechazar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PropuestaDto rechazar(@PathVariable UUID id, @RequestBody(required = false) RechazoRequest r,
                                 @AuthenticationPrincipal AuthUser user) {
        return service.rechazar(id, r != null ? r.nota() : null, user);
    }
}
