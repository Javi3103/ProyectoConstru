package ec.espe.interviewai.gateway;

import io.netty.handler.codec.http.HttpResponseStatus;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import reactor.netty.DisposableServer;
import reactor.netty.http.server.HttpServer;

/**
 * RNF-04: un segundo puerto en HTTP que solo responde 308 hacia la misma ruta en HTTPS.
 * Así nadie usa la API sin cifrar por error. Se desactiva con app.http-redirect-port=0
 * o cuando SSL está apagado.
 */
@Component
public class RedireccionHttps {

    private static final Logger log = LoggerFactory.getLogger(RedireccionHttps.class);

    private final int puertoHttp;
    private final int puertoHttps;
    private final boolean sslActivo;
    private DisposableServer servidor;

    public RedireccionHttps(@Value("${app.http-redirect-port:8080}") int puertoHttp,
                            @Value("${server.port:8443}") int puertoHttps,
                            @Value("${server.ssl.enabled:false}") boolean sslActivo) {
        this.puertoHttp = puertoHttp;
        this.puertoHttps = puertoHttps;
        this.sslActivo = sslActivo;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void iniciar() {
        if (!sslActivo || puertoHttp <= 0) {
            return;
        }
        servidor = HttpServer.create()
                .port(puertoHttp)
                .handle((req, res) -> res.status(HttpResponseStatus.PERMANENT_REDIRECT)
                        .header("Location", destino(req.requestHeaders().get("Host"), req.uri()))
                        .send())
                .bindNow();
        log.info("HTTP :{} redirige a HTTPS :{}", puertoHttp, puertoHttps);
    }

    String destino(String host, String uri) {
        String nombre = (host == null || host.isBlank()) ? "localhost" : host;
        if (nombre.startsWith("[")) {               // IPv6 con puerto: [::1]:8080
            int fin = nombre.indexOf(']');
            nombre = nombre.substring(0, fin + 1);
        } else if (nombre.contains(":")) {
            nombre = nombre.substring(0, nombre.indexOf(':'));
        }
        return "https://" + nombre + ":" + puertoHttps + uri;
    }

    @PreDestroy
    public void detener() {
        if (servidor != null) {
            servidor.disposeNow();
        }
    }
}
