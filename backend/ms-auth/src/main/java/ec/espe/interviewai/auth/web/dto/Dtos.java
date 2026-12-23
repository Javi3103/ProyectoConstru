package ec.espe.interviewai.auth.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** DTOs de entrada y salida del microservicio de autenticación. */
public final class Dtos {

    private Dtos() {
    }

    /** RF-01. El campo rol existe solo para detectar peticiones manipuladas (RN-02). */
    public record RegistroRequest(
            @NotBlank @Size(max = 100) String nombres,
            @NotBlank @Size(max = 100) String apellidos,
            @NotBlank @Email @Size(max = 150) String correo,
            @NotBlank @Size(min = 8, max = 72, message = "La contraseña debe tener al menos 8 caracteres") String password,
            @Size(max = 15) String telefono,
            Boolean consentimientoVoz,
            String rol) {
    }

    public record LoginRequest(@NotBlank @Email String correo, @NotBlank String password) {
    }

    public record CorreoRequest(@NotBlank @Email String correo) {
    }

    public record ActivarRequest(@NotBlank String token, @NotBlank String password) {
    }

    public record RestablecerPasswordRequest(@NotBlank String token, @NotBlank String password) {
    }

    public record CambiarPasswordRequest(@NotBlank String passwordActual, @NotBlank String passwordNueva) {
    }

    public record InvitarReclutadorRequest(
            @NotBlank @Size(max = 100) String nombres,
            @NotBlank @Size(max = 100) String apellidos,
            @NotBlank @Email @Size(max = 150) String correo,
            @NotBlank @Size(max = 120) String empresa,
            @Size(max = 15) String telefono) {
    }

    public record InvitarAdministradorRequest(
            @NotBlank @Size(max = 100) String nombres,
            @NotBlank @Size(max = 100) String apellidos,
            @NotBlank @Email @Size(max = 150) String correo) {
    }

    public record UsuarioInfo(UUID id, String correo, String nombres, String apellidos, String empresa,
                              String rol, String estado, boolean debeCambiarPassword,
                              Instant fechaCreacion, Instant ultimoAcceso) {
    }

    public record LoginResponse(String token, String tipo, long expiraEnSegundos, UsuarioInfo usuario) {
    }

    public record InvitacionInfo(String nombres, String apellidos, String correo, String empresa, String rol) {
    }

    public record Mensaje(String mensaje) {
    }

    public record ResumenCuentas(long reclutadoresActivos, long invitacionesPendientes, long cuentasDeshabilitadas) {
    }

    public record PageResponse<T>(List<T> content, int page, int size, long totalElements, int totalPages) {
    }
}
