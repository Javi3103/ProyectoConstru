package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.domain.TokenCuenta;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.repository.TokenCuentaRepository;
import ec.espe.interviewai.auth.web.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Enlaces de verificación (24 h) e invitación (48 h) — RN-11.
 * Solo se guarda el hash SHA-256 del código; el código original viaja únicamente en el correo.
 */
@Service
public class TokenService {

    public static final Duration VIGENCIA_VERIFICACION = Duration.ofHours(24);
    public static final Duration VIGENCIA_INVITACION = Duration.ofHours(48);
    /** Corto a propósito: quien tiene el enlace puede cambiar la contraseña. */
    public static final Duration VIGENCIA_RECUPERACION = Duration.ofMinutes(30);

    private final SecureRandom random = new SecureRandom();
    private final TokenCuentaRepository repo;

    public TokenService(TokenCuentaRepository repo) {
        this.repo = repo;
    }

    /** Invalida los enlaces anteriores del mismo tipo y devuelve el código del nuevo. */
    @Transactional
    public String crear(Usuario usuario, String tipo, Duration vigencia) {
        repo.invalidarPendientes(usuario, tipo);
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String codigo = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        TokenCuenta t = new TokenCuenta();
        t.setUsuario(usuario);
        t.setTipo(tipo);
        t.setTokenHash(hash(codigo));
        t.setFechaExpiracion(Instant.now().plus(vigencia));
        repo.save(t);
        return codigo;
    }

    /** Busca un enlace vigente y sin usar; lanza 400 si no existe o 410 si venció. */
    public TokenCuenta buscarVigente(String codigo, String tipo) {
        TokenCuenta t = repo.findByTokenHashAndTipo(hash(codigo), tipo)
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Enlace inválido."));
        if (t.isUsado()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Este enlace ya fue utilizado.");
        }
        if (Instant.now().isAfter(t.getFechaExpiracion())) {
            throw new ApiException(HttpStatus.GONE, "El enlace venció. Solicita uno nuevo.");
        }
        return t;
    }

    public void marcarUsado(TokenCuenta t) {
        t.setUsado(true);
        repo.save(t);
    }

    static String hash(String codigo) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(codigo.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
