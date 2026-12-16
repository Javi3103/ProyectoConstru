package ec.espe.interviewai.banco.repository;

import ec.espe.interviewai.banco.domain.PropuestaPregunta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.UUID;

public interface PropuestaPreguntaRepository
        extends JpaRepository<PropuestaPregunta, UUID>, JpaSpecificationExecutor<PropuestaPregunta> {

    long countByEstado(String estado);
}
