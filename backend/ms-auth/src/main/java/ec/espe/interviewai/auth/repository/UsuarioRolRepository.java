package ec.espe.interviewai.auth.repository;

import ec.espe.interviewai.auth.domain.Usuario;
import ec.espe.interviewai.auth.domain.UsuarioRol;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UsuarioRolRepository extends JpaRepository<UsuarioRol, UUID> {

    Optional<UsuarioRol> findFirstByUsuarioAndEstado(Usuario usuario, String estado);

    boolean existsByRol_NombreAndEstado(String rolNombre, String estado);

    long countByRol_NombreAndEstadoAndUsuario_Estado(String rolNombre, String estado, String estadoUsuario);

    /**
     * Cuentas para el Administrador, filtradas por rol y estado ('' = sin filtro). El texto libre se filtra
     * en memoria porque nombres y correo están cifrados (RNF-04).
     */
    @Query("""
            select ur from UsuarioRol ur
              join ur.usuario u
              join ur.rol r
            where ur.estado = 'activo'
              and (:rol = '' or r.nombre = :rol)
              and (:estado = '' or u.estado = :estado)
            order by u.fechaCreacion desc
            """)
    List<UsuarioRol> buscar(@Param("rol") String rol, @Param("estado") String estado);
}
