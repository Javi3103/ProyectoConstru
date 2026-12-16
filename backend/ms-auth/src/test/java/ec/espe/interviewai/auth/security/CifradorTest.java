package ec.espe.interviewai.auth.security;

import ec.espe.interviewai.auth.Fixtures;
import ec.espe.interviewai.auth.domain.CampoCifrado;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** RNF-04: cifrado de datos personales en reposo. */
class CifradorTest {

    private final Cifrador cifrador = Fixtures.cifrador();

    @Test
    void cifraYDescifraSinDejarElTextoVisible() {
        String guardado = cifrador.cifrar("María José Llumigusin");
        assertThat(guardado).startsWith(Cifrador.PREFIJO).doesNotContain("María");
        assertThat(cifrador.descifrar(guardado)).isEqualTo("María José Llumigusin");
    }

    @Test
    void elMismoTextoProduceValoresDistintos() {
        assertThat(cifrador.cifrar("ana@espe.edu.ec")).isNotEqualTo(cifrador.cifrar("ana@espe.edu.ec"));
    }

    @Test
    void losNulosSeMantienenNulos() {
        assertThat(cifrador.cifrar(null)).isNull();
        assertThat(cifrador.descifrar(null)).isNull();
        assertThat(cifrador.indice(null)).isNull();
    }

    @Test
    void unDatoAntiguoEnClaroSeDevuelveTalCual() {
        assertThat(cifrador.descifrar("Ana")).isEqualTo("Ana");
        assertThat(Cifrador.estaCifrado("Ana")).isFalse();
    }

    @Test
    void elIndiceEsDeterministaYNoRevelaElCorreo() {
        String a = cifrador.indice("ana@espe.edu.ec");
        assertThat(a).hasSize(64).isEqualTo(cifrador.indice("ana@espe.edu.ec")).doesNotContain("ana");
        assertThat(a).isNotEqualTo(cifrador.indice("otra@espe.edu.ec"));
    }

    @Test
    void conOtraClaveNoSePuedeDescifrar() {
        byte[] otra = new byte[32];
        Arrays.fill(otra, (byte) 7);
        Cifrador ajeno = new Cifrador(Base64.getEncoder().encodeToString(otra));
        String guardado = cifrador.cifrar("secreto");
        assertThatThrownBy(() -> ajeno.descifrar(guardado)).isInstanceOf(IllegalStateException.class);
        assertThat(ajeno.indice("x")).isNotEqualTo(cifrador.indice("x"));
    }

    @Test
    void detectaUnDatoManipulado() {
        String guardado = cifrador.cifrar("dato");
        char ultimo = guardado.charAt(guardado.length() - 3);
        String alterado = guardado.substring(0, guardado.length() - 3) + (ultimo == 'A' ? 'B' : 'A')
                + guardado.substring(guardado.length() - 2);
        assertThatThrownBy(() -> cifrador.descifrar(alterado)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void rechazaClavesInvalidas() {
        assertThatThrownBy(() -> new Cifrador("corta")).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new Cifrador(Base64.getEncoder().encodeToString(new byte[16])))
                .hasMessageContaining("32 bytes");
        assertThatThrownBy(() -> new Cifrador(null)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void elConvertidorJpaUsaElCifrador() {
        Fixtures.cifrador();
        CampoCifrado conv = new CampoCifrado();
        String columna = conv.convertToDatabaseColumn("Pérez");
        assertThat(columna).startsWith(Cifrador.PREFIJO);
        assertThat(conv.convertToEntityAttribute(columna)).isEqualTo("Pérez");
        assertThat(Cifrador.instancia()).isNotNull();
    }
}
