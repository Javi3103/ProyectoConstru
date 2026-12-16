package ec.espe.interviewai.banco.security;

import java.util.UUID;

/** Usuario autenticado extraído del JWT emitido por ms-auth. */
public record AuthUser(UUID id, String correo, String rol) {
}
