package ec.espe.interviewai.banco.security;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import static org.springframework.http.HttpMethod.*;

/**
 * Matriz RBAC del banco de preguntas (sección 5 del documento de requisitos):
 * - ADMINISTRADOR: gestiona el banco, modera propuestas y ve estadísticas.
 * - RECLUTADOR: propone preguntas, edita las suyas en revisión y consulta su estado.
 * - Cualquier usuario autenticado: lista los tipos de entrevista.
 */
@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private static final Logger log = LoggerFactory.getLogger(SecurityConfig.class);

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, JwtValidator validator,
                                           @Value("${app.internal-api-key}") String internalKey) throws Exception {
        http
                .csrf(AbstractHttpConfigurer::disable)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(a -> a
                        .requestMatchers("/error", "/actuator/health").permitAll()
                        .requestMatchers("/internal/**").permitAll() // protegido por InternalKey
                        .requestMatchers(GET, "/api/banco/tipos").authenticated()
                        .requestMatchers(GET, "/api/banco/preguntas/sugeridas").hasRole("POSTULANTE")
                        .requestMatchers("/api/banco/preguntas/**", "/api/banco/estadisticas").hasRole("ADMINISTRADOR")
                        .requestMatchers(GET, "/api/banco/propuestas/mias").hasRole("RECLUTADOR")
                        .requestMatchers(POST, "/api/banco/propuestas").hasRole("RECLUTADOR")
                        .requestMatchers(PUT, "/api/banco/propuestas/*").hasRole("RECLUTADOR")
                        .requestMatchers(GET, "/api/banco/propuestas", "/api/banco/propuestas/*").hasRole("ADMINISTRADOR")
                        .requestMatchers(POST, "/api/banco/propuestas/*/aprobar", "/api/banco/propuestas/*/rechazar")
                        .hasRole("ADMINISTRADOR")
                        .anyRequest().denyAll())
                .exceptionHandling(e -> e
                        .authenticationEntryPoint((req, res, ex) ->
                                JsonErrorWriter.escribir(res, 401, "Debes iniciar sesión."))
                        .accessDeniedHandler((req, res, ex) -> {
                            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
                            log.warn("Acceso denegado: usuario={} {} {}",
                                    auth != null ? auth.getPrincipal() : "anónimo", req.getMethod(), req.getRequestURI());
                            JsonErrorWriter.escribir(res, 403, "Acceso denegado");
                        }))
                .addFilterBefore(new AuthFilters.InternalKey(internalKey), UsernamePasswordAuthenticationFilter.class)
                .addFilterBefore(new AuthFilters.Jwt(validator), UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
