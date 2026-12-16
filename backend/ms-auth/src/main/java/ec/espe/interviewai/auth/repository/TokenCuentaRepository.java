package ec.espe.interviewai.auth.repository;

import ec.espe.interviewai.auth.domain.TokenCuenta;
import ec.espe.interviewai.auth.domain.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface TokenCuentaRepository extends JpaRepository<TokenCuenta, UUID> {

    Optional<TokenCuenta> findByTokenHashAndTipo(String tokenHash, String tipo);

    @Modifying
    @Query("update TokenCuenta t set t.usado = true where t.usuario = :usuario and t.tipo = :tipo and t.usado = false")
    int invalidarPendientes(@Param("usuario") Usuario usuario, @Param("tipo") String tipo);
}
