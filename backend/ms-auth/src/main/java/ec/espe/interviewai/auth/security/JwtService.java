package ec.espe.interviewai.auth.security;

import ec.espe.interviewai.auth.domain.Usuario;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Date;
import java.util.UUID;

/**
 * Emite y valida el JWT. El rol viaja en el claim "rol" y lo toma de la cuenta (RF-02):
 * el usuario nunca elige su rol al iniciar sesión.
 */
@Service
public class JwtService {

    public static final String ISSUER = "interviewai-auth";

    private final SecretKey key;
    private final long expiracionMinutos;

    public JwtService(@Value("${app.jwt.secret}") String secret,
                      @Value("${app.jwt.expiration-minutes:60}") long expiracionMinutos) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expiracionMinutos = expiracionMinutos;
    }

    public String generar(Usuario usuario, String rol) {
        Instant ahora = Instant.now();
        return Jwts.builder()
                .issuer(ISSUER)
                .subject(usuario.getId().toString())
                .claim("correo", usuario.getCorreo())
                .claim("rol", rol)
                .claim("nombre", usuario.getPersona().nombreCompleto())
                .claim("mcp", usuario.isDebeCambiarPassword())
                .issuedAt(Date.from(ahora))
                .expiration(Date.from(ahora.plus(expiracionMinutos, ChronoUnit.MINUTES)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    public AuthUser validar(String token) {
        Claims c = Jwts.parser()
                .verifyWith(key)
                .requireIssuer(ISSUER)
                .build()
                .parseSignedClaims(token)
                .getPayload();
        return new AuthUser(
                UUID.fromString(c.getSubject()),
                c.get("correo", String.class),
                c.get("rol", String.class),
                Boolean.TRUE.equals(c.get("mcp", Boolean.class)));
    }

    public long expiracionSegundos() {
        return expiracionMinutos * 60;
    }
}
