package ec.espe.interviewai.banco.web;

import ec.espe.interviewai.banco.service.PreguntaService;
import ec.espe.interviewai.banco.web.dto.Dtos.PreguntaInterna;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Endpoints para otros microservicios (protegidos con X-Internal-Key, no expuestos por el gateway).
 * Incluyen los conceptos clave, que el postulante nunca ve directamente.
 */
@RestController
@RequestMapping("/internal/preguntas")
public class InternalController {

    private final PreguntaService service;

    public InternalController(PreguntaService service) {
        this.service = service;
    }

    @GetMapping("/aleatoria")
    public PreguntaInterna aleatoria(@RequestParam UUID tipo) {
        return service.aleatoriaActiva(tipo);
    }

    @GetMapping("/{id}")
    public PreguntaInterna obtener(@PathVariable UUID id) {
        return service.interna(id);
    }
}
