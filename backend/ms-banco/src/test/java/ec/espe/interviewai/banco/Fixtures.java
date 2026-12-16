package ec.espe.interviewai.banco;

import ec.espe.interviewai.banco.domain.Pregunta;
import ec.espe.interviewai.banco.domain.PropuestaPregunta;
import ec.espe.interviewai.banco.domain.TipoEntrevista;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.UUID;

public final class Fixtures {

    public static final String JWT_SECRET = "secreto-de-pruebas-con-mas-de-32-caracteres-para-hs256";
    public static final String INTERNAL_KEY = "clave-interna-de-pruebas";

    private Fixtures() {
    }

    public static TipoEntrevista tipo() {
        TipoEntrevista t = new TipoEntrevista();
        t.setId(UUID.randomUUID());
        t.setNombre("Técnica");
        t.setDescripcion("Preguntas técnicas");
        return t;
    }

    public static Pregunta pregunta(TipoEntrevista tipo) {
        Pregunta p = new Pregunta();
        p.setId(UUID.randomUUID());
        p.setTipo(tipo);
        p.setEnunciado("¿Qué es una API REST?");
        p.setNivel("basico");
        p.reemplazarConceptos(List.of("http", "recursos", "verbos"));
        return p;
    }

    public static PropuestaPregunta propuesta(TipoEntrevista tipo, UUID reclutador) {
        PropuestaPregunta p = new PropuestaPregunta();
        p.setId(UUID.randomUUID());
        p.setTipo(tipo);
        p.setIdReclutador(reclutador);
        p.setEnunciado("Explica el patrón repositorio");
        p.setNivel("intermedio");
        p.setConceptosClave("abstraccion, persistencia, interfaz");
        p.setJustificacion("Se pregunta en entrevistas reales");
        return p;
    }

    /** Token como los que emite ms-auth. */
    public static String token(String rol, boolean debeCambiar) {
        return token(rol, debeCambiar, JWT_SECRET, 60);
    }

    public static String token(String rol, boolean debeCambiar, String secreto, long minutos) {
        Instant ahora = Instant.now();
        return "Bearer " + Jwts.builder()
                .issuer("interviewai-auth")
                .subject(UUID.randomUUID().toString())
                .claim("correo", rol.toLowerCase() + "@x.com")
                .claim("rol", rol)
                .claim("mcp", debeCambiar)
                .issuedAt(Date.from(ahora))
                .expiration(Date.from(ahora.plusSeconds(minutos * 60)))
                .signWith(Keys.hmacShaKeyFor(secreto.getBytes(StandardCharsets.UTF_8)), Jwts.SIG.HS256)
                .compact();
    }
}
