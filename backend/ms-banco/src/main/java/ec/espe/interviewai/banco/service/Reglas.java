package ec.espe.interviewai.banco.service;

import ec.espe.interviewai.banco.web.ApiException;
import org.springframework.http.HttpStatus;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Reglas de calidad del banco (RN-07). */
final class Reglas {

    static final Set<String> NIVELES = Set.of("basico", "intermedio", "avanzado");

    private Reglas() {
    }

    static String nivel(String nivel) {
        String n = nivel == null ? "" : nivel.trim().toLowerCase(Locale.ROOT)
                .replace("á", "a").replace("é", "e").replace("í", "i").replace("ó", "o");
        if (!NIVELES.contains(n)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Nivel inválido. Usa: basico, intermedio o avanzado.");
        }
        return n;
    }

    /** Limpia, quita duplicados y exige al menos 3 conceptos (RN-07). */
    static List<String> conceptos(List<String> conceptos) {
        Set<String> limpios = new LinkedHashSet<>();
        if (conceptos != null) {
            for (String c : conceptos) {
                if (c != null && !c.isBlank()) {
                    String v = c.trim();
                    if (v.length() > 100) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "Cada concepto clave admite hasta 100 caracteres.");
                    }
                    if (v.contains(",")) {
                        throw new ApiException(HttpStatus.BAD_REQUEST, "Un concepto clave no puede contener comas.");
                    }
                    limpios.add(v);
                }
            }
        }
        if (limpios.size() < 3) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "La pregunta debe tener al menos 3 conceptos clave distintos.");
        }
        return List.copyOf(limpios);
    }

    static void tiempos(int min, int max) {
        if (min >= max) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "El tiempo mínimo debe ser menor que el máximo.");
        }
    }
}
