package ec.espe.interviewai.banco.repository;

import ec.espe.interviewai.banco.domain.Pregunta;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PreguntaRepository extends JpaRepository<Pregunta, UUID>, JpaSpecificationExecutor<Pregunta> {

    @Query(value = "SELECT id_pregunta FROM pregunta WHERE id_tipo = :tipo AND estado = 'activa' ORDER BY random() LIMIT 1",
            nativeQuery = true)
    Optional<UUID> idAleatorioActivo(@Param("tipo") UUID tipo);

    List<Pregunta> findByEstado(String estado);

    /** KPI-04: preguntas activas por tipo. Cada fila: [nombre del tipo, cantidad]. */
    @Query("select t.nombre, count(p) from TipoEntrevista t left join Pregunta p on p.tipo = t and p.estado = 'activa' "
            + "group by t.nombre order by t.nombre")
    List<Object[]> activasPorTipo();
}
