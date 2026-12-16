package ec.espe.interviewai.auth.domain;

import ec.espe.interviewai.auth.security.Cifrador;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/** RNF-04: la columna se guarda cifrada y la entidad la ve en claro. */
@Converter
public class CampoCifrado implements AttributeConverter<String, String> {

    @Override
    public String convertToDatabaseColumn(String valor) {
        return Cifrador.instancia().cifrar(valor);
    }

    @Override
    public String convertToEntityAttribute(String columna) {
        return Cifrador.instancia().descifrar(columna);
    }
}
