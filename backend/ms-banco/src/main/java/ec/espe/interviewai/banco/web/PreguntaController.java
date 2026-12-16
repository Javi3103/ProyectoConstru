package ec.espe.interviewai.banco.web;

import ec.espe.interviewai.banco.domain.Pregunta;
import ec.espe.interviewai.banco.service.PreguntaService;
import ec.espe.interviewai.banco.web.dto.Dtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/banco")
public class PreguntaController {

    private final PreguntaService service;

    public PreguntaController(PreguntaService service) {
        this.service = service;
    }

    /** Cualquier rol autenticado (el postulante los usa para elegir el tipo de práctica). */
    @GetMapping("/tipos")
    public List<TipoDto> tipos() {
        return service.tipos();
    }

    @GetMapping("/preguntas")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PageResponse<PreguntaDto> buscar(@RequestParam(required = false) UUID tipo,
                                            @RequestParam(required = false) String nivel,
                                            @RequestParam(required = false) String estado,
                                            @RequestParam(required = false) String q,
                                            @RequestParam(defaultValue = "0") int page,
                                            @RequestParam(defaultValue = "10") int size) {
        return service.buscar(tipo, nivel, estado, q, page, size);
    }

    /** El postulante escribe qué quiere estudiar y recibe preguntas activas relacionadas (sin conceptos clave). */
    @GetMapping("/preguntas/sugeridas")
    @PreAuthorize("hasRole('POSTULANTE')")
    public List<PreguntaSugerida> sugeridas(@RequestParam(required = false) String q,
                                            @RequestParam(required = false) UUID tipo) {
        return service.sugerir(q, tipo);
    }

    @GetMapping("/preguntas/{id}")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PreguntaDto obtener(@PathVariable UUID id) {
        return service.obtener(id);
    }

    @PostMapping("/preguntas")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PreguntaDto crear(@Valid @RequestBody PreguntaRequest r) {
        return service.crear(r);
    }

    @PutMapping("/preguntas/{id}")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PreguntaDto editar(@PathVariable UUID id, @Valid @RequestBody PreguntaRequest r) {
        return service.editar(id, r);
    }

    @PatchMapping("/preguntas/{id}/desactivar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PreguntaDto desactivar(@PathVariable UUID id) {
        return service.cambiarEstado(id, Pregunta.DESACTIVADA);
    }

    @PatchMapping("/preguntas/{id}/activar")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public PreguntaDto activar(@PathVariable UUID id) {
        return service.cambiarEstado(id, Pregunta.ACTIVA);
    }

    @GetMapping("/estadisticas")
    @PreAuthorize("hasRole('ADMINISTRADOR')")
    public Estadisticas estadisticas() {
        return service.estadisticas();
    }
}
