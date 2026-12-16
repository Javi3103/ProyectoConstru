package ec.espe.interviewai.banco.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.UUID;

/** Valida el JWT de ms-auth con el secreto compartido. Este servicio no emite tokens. */
@Component
public class JwtValidator {

    private final SecretKey key;

    public JwtValidator(@Value("${app.jwt.secret}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    /** Devuelve null si el token tiene contraseña temporal pendiente de cambio. */
    public AuthUser validar(String token) {
        Claims c = Jwts.parser()
                .verifyWith(key)
                .requireIssuer("interviewai-auth")
                .build()
                .parseSignedClaims(token)
                .getPayload();
        if (Boolean.TRUE.equals(c.get("mcp", Boolean.class))) {
            return null;
        }
        return new AuthUser(UUID.fromString(c.getSubject()), c.get("correo", String.class), c.get("rol", String.class));
    }
}
