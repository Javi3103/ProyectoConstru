package ec.espe.interviewai.auth.repository;

import ec.espe.interviewai.auth.domain.Persona;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface PersonaRepository extends JpaRepository<Persona, UUID> {
}
