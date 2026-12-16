package ec.espe.interviewai.banco.repository;

import ec.espe.interviewai.banco.domain.TipoEntrevista;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface TipoEntrevistaRepository extends JpaRepository<TipoEntrevista, UUID> {
}
