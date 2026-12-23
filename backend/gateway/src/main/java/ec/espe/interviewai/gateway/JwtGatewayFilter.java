package ec.espe.interviewai.gateway;

import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Set;

/**
 * Primera barrera: toda ruta no pública necesita un JWT válido y vigente.
 * La autorización por rol la vuelve a hacer cada microservicio (defensa en profundidad, RNF-02).
 */
@Component
public class JwtGatewayFilter implements GlobalFilter, Ordered {

    private static final Set<String> PUBLICAS = Set.of(
            "/api/auth/register", "/api/auth/login", "/api/auth/verify",
            "/api/auth/resend-verification", "/api/auth/invitacion", "/api/auth/activate",
            "/api/auth/forgot-password", "/api/auth/reset-password");

    private final SecretKey key;

    public JwtGatewayFilter(@Value("${app.jwt.secret}") String secret) {
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        var req = exchange.getRequest();
        String path = req.getPath().value();
        if (HttpMethod.OPTIONS.equals(req.getMethod()) || PUBLICAS.contains(path) || path.startsWith("/actuator/health")) {
            return chain.filter(exchange);
        }
        String header = req.getHeaders().getFirst(HttpHeaders.AUTHORIZATION);
        if (header == null || !header.startsWith("Bearer ")) {
            return Respuestas.error(exchange, HttpStatus.UNAUTHORIZED, "Debes iniciar sesión.");
        }
        try {
            Jwts.parser().verifyWith(key).requireIssuer("interviewai-auth").build().parseSignedClaims(header.substring(7));
        } catch (JwtException | IllegalArgumentException e) {
            return Respuestas.error(exchange, HttpStatus.UNAUTHORIZED, "Token inválido o expirado. Inicia sesión de nuevo.");
        }
        return chain.filter(exchange);
    }

    @Override
    public int getOrder() {
        return -50;
    }
}
