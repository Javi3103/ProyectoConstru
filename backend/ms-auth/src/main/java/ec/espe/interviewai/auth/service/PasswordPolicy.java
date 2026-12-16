package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.web.ApiException;
import org.springframework.http.HttpStatus;

/** Requisitos de seguridad de la pantalla "Activar cuenta" del prototipo. */
public final class PasswordPolicy {

    private PasswordPolicy() {
    }

    public static void validarFuerte(String password) {
        if (password == null || password.length() < 8 || password.length() > 72
                || !password.chars().anyMatch(Character::isUpperCase)
                || !password.chars().anyMatch(Character::isDigit)
                || password.chars().allMatch(Character::isLetterOrDigit)) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "La contraseña debe tener al menos 8 caracteres, una mayúscula, un número y un carácter especial.");
        }
    }
}
