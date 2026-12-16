package ec.espe.interviewai.banco.service;

import ec.espe.interviewai.banco.web.ApiException;
import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** RN-07: calidad mínima de una pregunta del banco. */
class ReglasTest {

    @Test
    void normalizaElNivel() {
        assertThat(Reglas.nivel(" Básico ")).isEqualTo("basico");
        assertThat(Reglas.nivel("AVANZADO")).isEqualTo("avanzado");
        assertThatThrownBy(() -> Reglas.nivel("experto")).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> Reglas.nivel(null)).isInstanceOf(ApiException.class);
    }

    @Test
    void exigeAlMenosTresConceptosDistintos() {
        assertThat(Reglas.conceptos(List.of(" http ", "json", "verbos", "json", " ")))
                .containsExactly("http", "json", "verbos");
        assertThatThrownBy(() -> Reglas.conceptos(List.of("http", "http", "json")))
                .hasMessageContaining("al menos 3");
        assertThatThrownBy(() -> Reglas.conceptos(null)).isInstanceOf(ApiException.class);
        assertThat(Reglas.conceptos(Arrays.asList("a", null, "b", "c"))).hasSize(3);
    }

    @Test
    void rechazaConceptosConComasOMuyLargos() {
        assertThatThrownBy(() -> Reglas.conceptos(List.of("a,b", "c", "d"))).hasMessageContaining("comas");
        assertThatThrownBy(() -> Reglas.conceptos(List.of("x".repeat(101), "c", "d"))).hasMessageContaining("100");
    }

    @Test
    void elTiempoMinimoDebeSerMenorQueElMaximo() {
        Reglas.tiempos(60, 120);
        assertThatThrownBy(() -> Reglas.tiempos(120, 120)).isInstanceOf(ApiException.class);
    }
}
