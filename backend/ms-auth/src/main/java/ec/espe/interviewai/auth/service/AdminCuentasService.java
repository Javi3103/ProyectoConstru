package ec.espe.interviewai.auth.service;

import ec.espe.interviewai.auth.domain.Rol;
import ec.espe.interviewai.auth.domain.TokenCuenta;
import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.domain.UsuarioRol;
import ec.espe.interviewai.auth.repository.UsuarioRepository;
import ec.espe.interviewai.auth.repository.UsuarioRolRepository;
import ec.espe.interviewai.auth.security.AuthUser;
import ec.espe.interviewai.auth.web.ApiException;
import ec.espe.interviewai.auth.web.dto.Dtos.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/** Gestión de cuentas por el Administrador (PR-04, RF-17, RF-19). */
@Service
public class AdminCuentasService {

    private static final Logger log = LoggerFactory.getLogger(AdminCuentasService.class);
    private static final Set<String> ROLES_INVITABLES = Set.of(Rol.RECLUTADOR, Rol.ADMINISTRADOR);

    private final UsuarioRepository usuarios;
    private final UsuarioRolRepository usuarioRoles;
    private final CuentaService cuentas;
    private final TokenService tokens;
    private final MailService mail;
    private final String frontendUrl;

    public AdminCuentasService(UsuarioRepository usuarios, UsuarioRolRepository usuarioRoles, CuentaService cuentas,
                               TokenService tokens, MailService mail, @Value("${app.frontend-url}") String frontendUrl) {
        this.usuarios = usuarios;
        this.usuarioRoles = usuarioRoles;
        this.cuentas = cuentas;
        this.tokens = tokens;
        this.mail = mail;
        this.frontendUrl = frontendUrl;
    }

    @Transactional
    public UsuarioInfo invitarReclutador(InvitarReclutadorRequest r, AuthUser admin) {
        Usuario u = cuentas.crear(r.nombres(), r.apellidos(), r.telefono(), r.empresa().trim(), r.correo(), null,
                Usuario.PENDIENTE, Rol.RECLUTADOR, false, false);
        enviarInvitacion(u, Rol.RECLUTADOR);
        log.info("Administrador {} invitó al reclutador {}", admin.correo(), u.getCorreo());
        return cuentas.info(u, Rol.RECLUTADOR);
    }

    @Transactional
    public UsuarioInfo invitarAdministrador(InvitarAdministradorRequest r, AuthUser admin) {
        Usuario u = cuentas.crear(r.nombres(), r.apellidos(), null, null, r.correo(), null,
                Usuario.PENDIENTE, Rol.ADMINISTRADOR, false, false);
        enviarInvitacion(u, Rol.ADMINISTRADOR);
        log.info("Administrador {} invitó al administrador {}", admin.correo(), u.getCorreo());
        return cuentas.info(u, Rol.ADMINISTRADOR);
    }

    public PageResponse<UsuarioInfo> listar(String rol, String estado, String q, int page, int size) {
        String rolF = rol == null ? "" : rol.trim().toUpperCase(Locale.ROOT);
        String estadoF = estado == null ? "" : estado.trim().toLowerCase(Locale.ROOT);
        String qF = q == null ? "" : q.trim().toLowerCase(Locale.ROOT);
        int tamano = Math.min(Math.max(size, 1), 50);
        int pagina = Math.max(page, 0);
        // RNF-04: nombres y correo están cifrados en la BD, así que el texto libre se busca ya descifrado.
        List<UsuarioInfo> todos = usuarioRoles.buscar(rolF, estadoF).stream()
                .map(ur -> cuentas.info(ur.getUsuario(), ur.getRol().getNombre()))
                .filter(i -> qF.isEmpty() || coincide(i, qF))
                .toList();
        int desde = Math.min(pagina * tamano, todos.size());
        int hasta = Math.min(desde + tamano, todos.size());
        int totalPaginas = (todos.size() + tamano - 1) / tamano;
        return new PageResponse<>(todos.subList(desde, hasta), pagina, tamano, todos.size(), totalPaginas);
    }

    private static boolean coincide(UsuarioInfo i, String q) {
        return contiene(i.correo(), q) || contiene(i.nombres(), q) || contiene(i.apellidos(), q) || contiene(i.empresa(), q);
    }

    private static boolean contiene(String campo, String q) {
        return campo != null && campo.toLowerCase(Locale.ROOT).contains(q);
    }

    public ResumenCuentas resumen() {
        return new ResumenCuentas(
                usuarioRoles.countByRol_NombreAndEstadoAndUsuario_Estado(Rol.RECLUTADOR, UsuarioRol.ACTIVO, Usuario.ACTIVA),
                usuarioRoles.countByRol_NombreAndEstadoAndUsuario_Estado(Rol.RECLUTADOR, UsuarioRol.ACTIVO, Usuario.PENDIENTE),
                usuarioRoles.countByRol_NombreAndEstadoAndUsuario_Estado(Rol.RECLUTADOR, UsuarioRol.ACTIVO, Usuario.DESHABILITADA));
    }

    @Transactional
    public Mensaje reenviarInvitacion(UUID id) {
        Usuario u = buscar(id);
        String rol = cuentas.rolActivo(u);
        if (!ROLES_INVITABLES.contains(rol)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Solo se reenvían invitaciones de reclutadores o administradores.");
        }
        if (!Usuario.PENDIENTE.equals(u.getEstado())) {
            throw new ApiException(HttpStatus.CONFLICT, "La cuenta ya fue activada.");
        }
        enviarInvitacion(u, rol);
        return new Mensaje("Invitación reenviada a " + u.getCorreo() + ".");
    }

    @Transactional
    public UsuarioInfo deshabilitar(UUID id, AuthUser admin) {
        Usuario u = buscar(id);
        if (u.getId().equals(admin.id())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "No puedes deshabilitar tu propia cuenta.");
        }
        String rol = cuentas.rolActivo(u);
        if (!ROLES_INVITABLES.contains(rol)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Solo se deshabilitan cuentas de reclutador o administrador.");
        }
        u.setEstado(Usuario.DESHABILITADA);
        usuarios.save(u);
        log.info("Administrador {} deshabilitó la cuenta {}", admin.correo(), u.getCorreo());
        return cuentas.info(u, rol);
    }

    @Transactional
    public UsuarioInfo reactivar(UUID id, AuthUser admin) {
        Usuario u = buscar(id);
        if (!Usuario.DESHABILITADA.equals(u.getEstado())) {
            throw new ApiException(HttpStatus.CONFLICT, "Solo se reactivan cuentas deshabilitadas.");
        }
        u.setEstado(Usuario.ACTIVA);
        u.setIntentosFallidos(0);
        u.setBloqueadoHasta(null);
        usuarios.save(u);
        log.info("Administrador {} reactivó la cuenta {}", admin.correo(), u.getCorreo());
        return cuentas.info(u, cuentas.rolActivo(u));
    }

    private Usuario buscar(UUID id) {
        return usuarios.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Cuenta no encontrada."));
    }

    private void enviarInvitacion(Usuario u, String rol) {
        String codigo = tokens.crear(u, TokenCuenta.INVITACION, TokenService.VIGENCIA_INVITACION);
        String rolTexto = Rol.RECLUTADOR.equals(rol) ? "reclutador" : "administrador";
        mail.enviar(u.getCorreo(), "InterviewAI · Invitación como " + rolTexto,
                "Hola " + u.getPersona().getNombres() + ",\n\n"
                        + "Fuiste invitado a InterviewAI como " + rolTexto + ". Define tu contraseña aquí:\n"
                        + frontendUrl + "/activar?token=" + codigo + "\n\n"
                        + "La invitación vence en 48 horas.");
    }
}
