package ec.espe.interviewai.auth.security;

import java.util.UUID;

/** Usuario autenticado extraído del JWT. */
public record AuthUser(UUID id, String correo, String rol, boolean debeCambiarPassword) {
}
