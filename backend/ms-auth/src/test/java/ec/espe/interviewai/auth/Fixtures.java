package ec.espe.interviewai.auth;

import ec.espe.interviewai.auth.domain.Persona;
import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.domain.UsuarioRol;
import ec.espe.interviewai.auth.security.Cifrador;

import java.util.Base64;
import java.util.UUID;

/** Datos de prueba compartidos. */
public final class Fixtures {

    public static final String JWT_SECRET = "secreto-de-pruebas-con-mas-de-32-caracteres-para-hs256";
    public static final String CLAVE_CIFRADO = Base64.getEncoder().encodeToString(new byte[32]);

    private Fixtures() {
    }

    public static Cifrador cifrador() {
        return new Cifrador(CLAVE_CIFRADO);
    }

    public static Usuario usuario(String correo, String estado, String passwordHash) {
        Persona p = new Persona();
        p.setId(UUID.randomUUID());
        p.setNombres("Ana");
        p.setApellidos("Pérez");
        p.setEmpresa("ESPE");
        Usuario u = new Usuario();
        u.setId(UUID.randomUUID());
        u.setPersona(p);
        u.setCorreo(correo);
        u.setEstado(estado);
        u.setPasswordHash(passwordHash);
        return u;
    }

    public static UsuarioRol usuarioRol(Usuario u, String rolNombre) {
        Rol r = new Rol();
        r.setId(UUID.randomUUID());
        r.setNombre(rolNombre);
        r.setEstado("activo");
        UsuarioRol ur = new UsuarioRol();
        ur.setId(UUID.randomUUID());
        ur.setUsuario(u);
        ur.setRol(r);
        return ur;
    }
}
