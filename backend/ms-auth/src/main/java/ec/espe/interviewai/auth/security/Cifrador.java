package ec.espe.interviewai.auth.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * RNF-04: cifrado de datos personales en reposo.
 * <ul>
 *   <li>AES-256-GCM con IV aleatorio de 12 bytes: el mismo texto produce valores distintos.
 *       Formato guardado: {@code v1:<Base64(iv || texto cifrado || tag)>}.</li>
 *   <li>Índice ciego HMAC-SHA256: permite buscar por correo (login, duplicados) sin guardarlo en claro.</li>
 * </ul>
 * La clave maestra (DATA_ENCRYPTION_KEY, 32 bytes en Base64) no se guarda en la base de datos;
 * de ella se derivan dos subclaves independientes, una para cifrar y otra para el índice.
 */
@Component
public class Cifrador {

    public static final String PREFIJO = "v1:";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;

    private static volatile Cifrador instancia;

    private final SecretKeySpec claveCifrado;
    private final SecretKeySpec claveIndice;
    private final SecureRandom random = new SecureRandom();

    public Cifrador(@Value("${app.cifrado.clave}") String claveBase64) {
        byte[] maestra;
        try {
            maestra = Base64.getDecoder().decode(claveBase64 == null ? "" : claveBase64.trim());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException("DATA_ENCRYPTION_KEY no es Base64 válido.", e);
        }
        if (maestra.length != 32) {
            throw new IllegalStateException("DATA_ENCRYPTION_KEY debe tener 32 bytes (Base64 de 44 caracteres).");
        }
        this.claveCifrado = new SecretKeySpec(hmac(maestra, "interviewai-cifrado"), "AES");
        this.claveIndice = new SecretKeySpec(hmac(maestra, "interviewai-indice"), "HmacSHA256");
        instancia = this;
    }

    /** Lo usa el convertidor JPA, que Hibernate crea fuera del control de Spring. */
    public static Cifrador instancia() {
        Cifrador c = instancia;
        if (c == null) {
            throw new IllegalStateException("El cifrador aún no está inicializado.");
        }
        return c;
    }

    public static boolean estaCifrado(String valor) {
        return valor != null && valor.startsWith(PREFIJO);
    }

    public String cifrar(String texto) {
        if (texto == null) {
            return null;
        }
        try {
            byte[] iv = new byte[IV_BYTES];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, claveCifrado, new GCMParameterSpec(TAG_BITS, iv));
            byte[] cifrado = cipher.doFinal(texto.getBytes(StandardCharsets.UTF_8));
            byte[] salida = ByteBuffer.allocate(iv.length + cifrado.length).put(iv).put(cifrado).array();
            return PREFIJO + Base64.getEncoder().encodeToString(salida);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("No se pudo cifrar el dato.", e);
        }
    }

    /** Un valor sin prefijo es un dato antiguo en claro: se devuelve tal cual hasta que se migre. */
    public String descifrar(String valor) {
        if (valor == null || !estaCifrado(valor)) {
            return valor;
        }
        try {
            byte[] datos = Base64.getDecoder().decode(valor.substring(PREFIJO.length()));
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, claveCifrado, new GCMParameterSpec(TAG_BITS, datos, 0, IV_BYTES));
            byte[] claro = cipher.doFinal(datos, IV_BYTES, datos.length - IV_BYTES);
            return new String(claro, StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("No se pudo descifrar el dato (¿cambió DATA_ENCRYPTION_KEY?).", e);
        }
    }

    /** Índice ciego determinista (hex de 64 caracteres) para búsquedas exactas. */
    public String indice(String valor) {
        if (valor == null) {
            return null;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(claveIndice);
            return HexFormat.of().formatHex(mac.doFinal(valor.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("No se pudo calcular el índice.", e);
        }
    }

    private static byte[] hmac(byte[] clave, String etiqueta) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(clave, "HmacSHA256"));
            return mac.doFinal(etiqueta.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
