package ec.espe.interviewai.auth.security;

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
import java.util.List;
import java.util.Set;

/**
 * Lee el JWT de cada petición y registra el rol como autoridad ROLE_xxx (RNF-02).
 * Si la cuenta tiene contraseña temporal (RF-19), solo permite cambiarla.
 */
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final Set<String> PERMITIDAS_CON_CAMBIO_PENDIENTE =
            Set.of("/api/auth/change-password", "/api/auth/me");

    private final JwtService jwtService;

    public JwtAuthFilter(JwtService jwtService) {
        this.jwtService = jwtService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            AuthUser user;
            try {
                user = jwtService.validar(header.substring(7));
            } catch (JwtException | IllegalArgumentException e) {
                JsonErrorWriter.escribir(response, 401, "Token inválido o expirado. Inicia sesión de nuevo.");
                return;
            }
            if (user.debeCambiarPassword() && !PERMITIDAS_CON_CAMBIO_PENDIENTE.contains(request.getRequestURI())) {
                JsonErrorWriter.escribir(response, 403, "Debes cambiar tu contraseña temporal antes de continuar.");
                return;
            }
            var auth = new UsernamePasswordAuthenticationToken(
                    user, null, List.of(new SimpleGrantedAuthority("ROLE_" + user.rol())));
            SecurityContextHolder.getContext().setAuthentication(auth);
        }
        chain.doFilter(request, response);
    }
}
