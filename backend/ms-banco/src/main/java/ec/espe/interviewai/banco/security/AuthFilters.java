package ec.espe.interviewai.banco.security;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;

/** Filtros de seguridad: JWT para usuarios y clave interna para llamadas entre microservicios. */
public final class AuthFilters {

    private AuthFilters() {
    }

    /** Autentica con el JWT y registra el rol como ROLE_xxx (RNF-02). */
    public static class Jwt extends OncePerRequestFilter {
        private final JwtValidator validator;

        public Jwt(JwtValidator validator) {
            this.validator = validator;
        }

        @Override
        protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                throws ServletException, IOException {
            String header = req.getHeader("Authorization");
            if (header != null && header.startsWith("Bearer ")) {
                AuthUser user;
                try {
                    user = validator.validar(header.substring(7));
                } catch (JwtException | IllegalArgumentException e) {
                    JsonErrorWriter.escribir(res, 401, "Token inválido o expirado. Inicia sesión de nuevo.");
                    return;
                }
                if (user == null) {
                    JsonErrorWriter.escribir(res, 403, "Debes cambiar tu contraseña temporal antes de continuar.");
                    return;
                }
                SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                        user, null, List.of(new SimpleGrantedAuthority("ROLE_" + user.rol()))));
            }
            chain.doFilter(req, res);
        }
    }

    /** Protege /internal/** con la cabecera X-Internal-Key. El gateway no enruta esas rutas. */
    public static class InternalKey extends OncePerRequestFilter {
        private final byte[] clave;

        public InternalKey(String clave) {
            this.clave = clave.getBytes(StandardCharsets.UTF_8);
        }

        @Override
        protected boolean shouldNotFilter(HttpServletRequest req) {
            return !req.getRequestURI().startsWith("/internal/");
        }

        @Override
        protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                throws ServletException, IOException {
            String recibida = req.getHeader("X-Internal-Key");
            if (recibida == null || !MessageDigest.isEqual(clave, recibida.getBytes(StandardCharsets.UTF_8))) {
                JsonErrorWriter.escribir(res, 401, "Llamada interna no autorizada.");
                return;
            }
            chain.doFilter(req, res);
        }
    }
}
