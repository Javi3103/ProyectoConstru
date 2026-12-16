package ec.espe.interviewai.gateway;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.net.InetSocketAddress;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * RNF-06: máximo 60 peticiones por minuto por IP (ventana fija de 1 minuto, en memoria).
 * Con varias réplicas del gateway habría que moverlo a Redis.
 */
@Component
@EnableScheduling
public class RateLimitFilter implements GlobalFilter, Ordered {

    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);

    private final int limite;
    private final ConcurrentHashMap<String, Ventana> ventanas = new ConcurrentHashMap<>();

    public RateLimitFilter(@Value("${app.rate-limit.peticiones-por-minuto:60}") int limite) {
        this.limite = limite;
    }

    private record Ventana(long minuto, AtomicInteger contador) {
    }

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        String ip = ipCliente(exchange);
        long minuto = System.currentTimeMillis() / 60_000;
        Ventana v = ventanas.compute(ip, (k, actual) ->
                (actual == null || actual.minuto() != minuto) ? new Ventana(minuto, new AtomicInteger()) : actual);
        if (v.contador().incrementAndGet() > limite) {
            log.warn("RNF-06: límite de {} peticiones/min superado por {}", limite, ip);
            exchange.getResponse().getHeaders().add("Retry-After", "60");
            return Respuestas.error(exchange, HttpStatus.TOO_MANY_REQUESTS,
                    "Demasiadas peticiones. Espera un minuto e intenta de nuevo.");
        }
        return chain.filter(exchange);
    }

    private String ipCliente(ServerWebExchange exchange) {
        String xff = exchange.getRequest().getHeaders().getFirst("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        InetSocketAddress remoto = exchange.getRequest().getRemoteAddress();
        return remoto != null && remoto.getAddress() != null ? remoto.getAddress().getHostAddress() : "desconocida";
    }

    /** Limpia las ventanas viejas para no acumular IPs en memoria. */
    @Scheduled(fixedRate = 120_000)
    void limpiar() {
        long minuto = System.currentTimeMillis() / 60_000;
        ventanas.entrySet().removeIf(e -> e.getValue().minuto() < minuto);
    }

    @Override
    public int getOrder() {
        return -100;
    }
}
