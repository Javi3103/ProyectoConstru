package ec.espe.interviewai.auth.repository;

import ec.espe.interviewai.auth.domain.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UsuarioRepository extends JpaRepository<Usuario, UUID> {

    Optional<Usuario> findByCorreoHash(String correoHash);

    boolean existsByCorreoHash(String correoHash);
}
