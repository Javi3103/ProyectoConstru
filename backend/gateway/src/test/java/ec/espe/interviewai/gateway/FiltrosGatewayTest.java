package ec.espe.interviewai.gateway;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpStatus;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class FiltrosGatewayTest {

    private static final String SECRETO = "secreto-de-pruebas-con-mas-de-32-caracteres-para-hs256";

    /** Cadena que solo cuenta cuántas peticiones dejó pasar el filtro. */
    private static final class Cadena implements GatewayFilterChain {
        final AtomicInteger pasaron = new AtomicInteger();

        @Override
        public Mono<Void> filter(org.springframework.web.server.ServerWebExchange exchange) {
            pasaron.incrementAndGet();
            return Mono.empty();
        }
    }

    private static String token(String secreto, long segundos) {
        Instant ahora = Instant.now();
        return Jwts.builder().issuer("interviewai-auth").subject("u").claim("rol", "POSTULANTE")
                .issuedAt(Date.from(ahora)).expiration(Date.from(ahora.plusSeconds(segundos)))
                .signWith(Keys.hmacShaKeyFor(secreto.getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256).compact();
    }

    private static HttpStatus pasar(GlobalFilterChainHelper f, MockServerHttpRequest req, Cadena c) {
        MockServerWebExchange ex = MockServerWebExchange.from(req);
        f.filtrar(ex, c).block();
        return (HttpStatus) ex.getResponse().getStatusCode();
    }

    @FunctionalInterface
    private interface GlobalFilterChainHelper {
        Mono<Void> filtrar(MockServerWebExchange ex, GatewayFilterChain c);
    }

    // ------------------------------------------------------------ JWT (RNF-02)

    @Test
    void lasRutasPublicasNoPidenToken() {
        JwtGatewayFilter f = new JwtGatewayFilter(SECRETO);
        Cadena c = new Cadena();
        pasar(f::filter, MockServerHttpRequest.post("/api/auth/login").build(), c);
        pasar(f::filter, MockServerHttpRequest.get("/api/auth/verify").build(), c);
        pasar(f::filter, MockServerHttpRequest.options("/api/banco/tipos").build(), c);
        pasar(f::filter, MockServerHttpRequest.get("/actuator/health").build(), c);
        assertThat(c.pasaron).hasValue(4);
        assertThat(f.getOrder()).isEqualTo(-50);
    }

    @Test
    void lasDemasRutasExigenUnJwtValido() {
        JwtGatewayFilter f = new JwtGatewayFilter(SECRETO);
        Cadena c = new Cadena();
        assertThat(pasar(f::filter, MockServerHttpRequest.get("/api/banco/tipos").build(), c))
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(pasar(f::filter, MockServerHttpRequest.get("/api/banco/tipos").header("Authorization", "Basic x").build(), c))
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(pasar(f::filter, MockServerHttpRequest.get("/api/banco/tipos")
                .header("Authorization", "Bearer " + token(SECRETO, -10)).build(), c)).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(pasar(f::filter, MockServerHttpRequest.get("/api/auth/refresh")
                .header("Authorization", "Bearer " + token("otra-clave-de-mas-de-32-caracteres-distinta", 60)).build(), c))
                .isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(c.pasaron).hasValue(0);

        pasar(f::filter, MockServerHttpRequest.get("/api/banco/tipos").header("Authorization", "Bearer " + token(SECRETO, 60)).build(), c);
        assertThat(c.pasaron).hasValue(1);
    }

    // ------------------------------------------------------------ Rate limit (RNF-06)

    @Test
    void masDeSesentaPeticionesPorMinutoPorIpSeRechazan() {
        RateLimitFilter f = new RateLimitFilter(60);
        Cadena c = new Cadena();
        InetSocketAddress ip = new InetSocketAddress("10.0.0.1", 5000);
        HttpStatus ultimo = null;
        for (int i = 0; i < 61; i++) {
            ultimo = pasar(f::filter, MockServerHttpRequest.get("/api/x").remoteAddress(ip).build(), c);
        }
        assertThat(c.pasaron).hasValue(60);
        assertThat(ultimo).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);

        // otra IP (detrás de un proxy) tiene su propio cupo
        pasar(f::filter, MockServerHttpRequest.get("/api/x").header("X-Forwarded-For", "10.0.0.2, 172.16.0.1").build(), c);
        pasar(f::filter, MockServerHttpRequest.get("/api/x").build(), c);
        assertThat(c.pasaron).hasValue(62);
        f.limpiar();
        assertThat(f.getOrder()).isEqualTo(-100);
    }

    // ------------------------------------------------------------ Redirección HTTP -> HTTPS (RNF-04)

    @Test
    void calculaLaUrlHttps() {
        RedireccionHttps r = new RedireccionHttps(8080, 8443, true);
        assertThat(r.destino("localhost:8080", "/api/banco/tipos?x=1")).isEqualTo("https://localhost:8443/api/banco/tipos?x=1");
        assertThat(r.destino("[::1]:8080", "/")).isEqualTo("https://[::1]:8443/");
        assertThat(r.destino(null, "/a")).isEqualTo("https://localhost:8443/a");
        assertThat(r.destino("midominio.ec", "/a")).isEqualTo("https://midominio.ec:8443/a");
    }

    @Test
    void elPuertoHttpRespondeConRedireccionPermanente() throws Exception {
        int puerto;
        try (ServerSocket s = new ServerSocket(0)) {
            puerto = s.getLocalPort();
        }
        RedireccionHttps r = new RedireccionHttps(puerto, 8443, true);
        r.iniciar();
        try {
            HttpResponse<String> res = HttpClient.newBuilder().followRedirects(HttpClient.Redirect.NEVER).build()
                    .send(HttpRequest.newBuilder(URI.create("http://localhost:" + puerto + "/api/auth/login")).build(),
                            HttpResponse.BodyHandlers.ofString());
            assertThat(res.statusCode()).isEqualTo(308);
            assertThat(res.headers().firstValue("Location")).contains("https://localhost:8443/api/auth/login");
        } finally {
            r.detener();
        }
        // sin SSL o con puerto 0 no se abre nada
        new RedireccionHttps(0, 8443, true).iniciar();
        new RedireccionHttps(puerto, 8443, false).iniciar();
        new RedireccionHttps(puerto, 8443, false).detener();
    }
}
