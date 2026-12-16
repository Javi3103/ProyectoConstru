package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.security.Cifrador;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;

/**
 * RNF-04: cifra los datos personales que se guardaron en claro antes de la migración V2.
 * Es idempotente: solo toca las filas sin índice de correo o sin prefijo de cifrado.
 * Se ejecuta antes que AdminInicialRunner.
 */
@Component
@Order(0)
public class CifradoInicialRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CifradoInicialRunner.class);

    private final JdbcTemplate jdbc;
    private final Cifrador cifrador;

    public CifradoInicialRunner(JdbcTemplate jdbc, Cifrador cifrador) {
        this.jdbc = jdbc;
        this.cifrador = cifrador;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        int usuarios = 0;
        for (Map<String, Object> f : jdbc.queryForList(
                "select id_usuario, correo from usuario where correo_hash is null")) {
            String correo = cifrador.descifrar((String) f.get("correo"));
            String normal = CuentaService.normalizarCorreo(correo);
            jdbc.update("update usuario set correo = ?, correo_hash = ? where id_usuario = ?",
                    cifrador.cifrar(normal), cifrador.indice(normal), f.get("id_usuario"));
            usuarios++;
        }

        int personas = 0;
        List<Map<String, Object>> filas = jdbc.queryForList(
                "select id_persona, nombres, apellidos, telefono, empresa from persona where nombres not like 'v1:%'");
        for (Map<String, Object> f : filas) {
            jdbc.update("update persona set nombres = ?, apellidos = ?, telefono = ?, empresa = ? where id_persona = ?",
                    cifrarSiHaceFalta(f.get("nombres")), cifrarSiHaceFalta(f.get("apellidos")),
                    cifrarSiHaceFalta(f.get("telefono")), cifrarSiHaceFalta(f.get("empresa")),
                    f.get("id_persona"));
            personas++;
        }
        if (usuarios + personas > 0) {
            log.info("RNF-04: se cifraron {} correos y {} registros de persona existentes.", usuarios, personas);
        }
    }

    private String cifrarSiHaceFalta(Object valor) {
        String v = (String) valor;
        return (v == null || Cifrador.estaCifrado(v)) ? v : cifrador.cifrar(v);
    }
}
