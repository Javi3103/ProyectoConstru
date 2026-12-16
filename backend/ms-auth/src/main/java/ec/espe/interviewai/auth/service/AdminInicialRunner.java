package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.domain.UsuarioRol;
import ec.espe.interviewai.auth.repository.UsuarioRolRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * RF-19: al desplegar, si no existe ningún administrador se crea la cuenta inicial
 * con contraseña temporal de cambio obligatorio.
 */
@Component
@Order(1)
public class AdminInicialRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(AdminInicialRunner.class);

    private final UsuarioRolRepository usuarioRoles;
    private final CuentaService cuentas;
    private final String correo;
    private final String password;

    public AdminInicialRunner(UsuarioRolRepository usuarioRoles, CuentaService cuentas,
                              @Value("${app.admin-inicial.correo}") String correo,
                              @Value("${app.admin-inicial.password}") String password) {
        this.usuarioRoles = usuarioRoles;
        this.cuentas = cuentas;
        this.correo = correo;
        this.password = password;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (usuarioRoles.existsByRol_NombreAndEstado(Rol.ADMINISTRADOR, UsuarioRol.ACTIVO)) {
            return;
        }
        cuentas.crear("Administrador", "Inicial", null, null, correo, password,
                Usuario.ACTIVA, Rol.ADMINISTRADOR, false, true);
        log.info("Cuenta inicial de administrador creada ({}). Debe cambiar la contraseña en el primer ingreso.", correo);
    }
}
