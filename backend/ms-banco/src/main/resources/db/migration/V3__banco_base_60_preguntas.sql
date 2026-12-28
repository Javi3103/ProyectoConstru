-- Banco base completo: con V2 suma 20 preguntas activas por tipo, 60 en total
-- (OBJ-04 y KPI-04: mínimo 20 por tipo; RSK-05: banco base de 60 preguntas).
-- Los conceptos clave son palabras cortas que el postulante diría al responder: el análisis
-- ignora tildes y mayúsculas y acepta derivaciones por raíz (prueba → pruebas).
-- No se insertan enunciados que ya existan (por ejemplo, aprobados desde una propuesta).

CREATE TEMP TABLE seed (tipo TEXT, enunciado TEXT, nivel TEXT, tmin INT, tmax INT, conceptos TEXT[]);

INSERT INTO seed VALUES
-- ---------------------------------------------------------------- Técnica (16 nuevas)
    ('Técnica', '¿Qué es la programación orientada a objetos y cuáles son sus pilares?', 'basico', 60, 120,
        ARRAY['clase', 'objeto', 'encapsulamiento', 'herencia', 'polimorfismo']),
    ('Técnica', '¿Para qué sirve un sistema de control de versiones como Git?', 'basico', 60, 120,
        ARRAY['repositorio', 'commit', 'rama', 'historial', 'merge']),
    ('Técnica', '¿Qué diferencia hay entre una prueba unitaria y una prueba de integración?', 'basico', 60, 120,
        ARRAY['unitaria', 'integración', 'componente', 'aislado', 'automatizada']),
    ('Técnica', '¿Qué es la normalización de una base de datos y para qué sirve?', 'intermedio', 60, 120,
        ARRAY['redundancia', 'forma normal', 'tabla', 'clave', 'dependencia']),
    ('Técnica', 'Explica qué son los principios SOLID y da un ejemplo de alguno.', 'intermedio', 60, 150,
        ARRAY['responsabilidad', 'abierto', 'sustitución', 'interfaz', 'dependencia']),
    ('Técnica', '¿Qué diferencia hay entre autenticación y autorización?', 'basico', 60, 120,
        ARRAY['identidad', 'permiso', 'rol', 'token', 'contraseña']),
    ('Técnica', '¿Cómo funciona un token JWT y cómo lo protegerías?', 'intermedio', 60, 150,
        ARRAY['firma', 'payload', 'expiración', 'cabecera', 'https']),
    ('Técnica', '¿Qué es un índice en una base de datos y cuándo conviene usarlo?', 'intermedio', 60, 120,
        ARRAY['consulta', 'rendimiento', 'columna', 'búsqueda', 'escritura']),
    ('Técnica', '¿Qué es un contenedor Docker y en qué se diferencia de una máquina virtual?', 'intermedio', 60, 150,
        ARRAY['imagen', 'contenedor', 'kernel', 'aislamiento', 'portabilidad']),
    ('Técnica', '¿Qué es la integración continua y qué beneficios aporta a un equipo?', 'intermedio', 60, 150,
        ARRAY['pipeline', 'pruebas', 'automatización', 'build', 'despliegue']),
    ('Técnica', '¿Qué son las propiedades ACID de una transacción?', 'intermedio', 60, 150,
        ARRAY['atomicidad', 'consistencia', 'aislamiento', 'durabilidad', 'transacción']),
    ('Técnica', 'Explica la diferencia entre programación síncrona y asíncrona.', 'intermedio', 60, 120,
        ARRAY['bloqueo', 'espera', 'promesa', 'hilo', 'respuesta']),
    ('Técnica', '¿Cómo diseñarías la arquitectura de una aplicación web con alta disponibilidad?', 'avanzado', 90, 180,
        ARRAY['redundancia', 'balanceador', 'réplica', 'monitoreo', 'falla']),
    ('Técnica', '¿Qué patrones de diseño conoces y en qué caso aplicarías uno de ellos?', 'avanzado', 90, 180,
        ARRAY['patrón', 'singleton', 'fábrica', 'observador', 'estrategia']),
    ('Técnica', '¿Cómo identificarías y resolverías un problema de rendimiento en una aplicación?', 'avanzado', 90, 180,
        ARRAY['medir', 'perfil', 'consulta', 'cache', 'cuello de botella']),
    ('Técnica', '¿Qué estrategias usarías para mantener la consistencia de datos entre microservicios?', 'avanzado', 90, 180,
        ARRAY['evento', 'saga', 'transacción', 'compensación', 'consistencia eventual']),

-- ---------------------------------------------------------------- Conductual (17 nuevas)
    ('Conductual', 'Háblame de ti y de por qué te interesa este puesto.', 'basico', 60, 120,
        ARRAY['formación', 'experiencia', 'interés', 'empresa', 'objetivo']),
    ('Conductual', '¿Cuáles consideras que son tus principales fortalezas y debilidades?', 'basico', 60, 120,
        ARRAY['fortaleza', 'debilidad', 'ejemplo', 'mejorar']),
    ('Conductual', 'Cuéntame de una vez en que tuviste que cumplir una fecha de entrega muy ajustada.', 'basico', 60, 120,
        ARRAY['plazo', 'organización', 'prioridad', 'resultado']),
    ('Conductual', 'Describe un logro académico o profesional del que te sientas orgulloso.', 'basico', 60, 120,
        ARRAY['logro', 'esfuerzo', 'acción', 'resultado']),
    ('Conductual', 'Cuéntame de una vez en que recibiste una crítica y qué hiciste con ella.', 'basico', 60, 120,
        ARRAY['crítica', 'escuchar', 'cambio', 'aprendizaje']),
    ('Conductual', 'Describe un conflicto que tuviste con un compañero de equipo y cómo lo resolviste.', 'intermedio', 60, 150,
        ARRAY['conflicto', 'diálogo', 'escuchar', 'acuerdo', 'resultado']),
    ('Conductual', 'Háblame de una vez en que tuviste que liderar un grupo.', 'intermedio', 60, 150,
        ARRAY['liderazgo', 'objetivo', 'tarea', 'motivación', 'resultado']),
    ('Conductual', 'Cuéntame de una situación en la que tuviste que manejar varias tareas a la vez.', 'intermedio', 60, 120,
        ARRAY['prioridad', 'planificación', 'tiempo', 'resultado']),
    ('Conductual', 'Describe una ocasión en la que propusiste una mejora en un proceso.', 'intermedio', 60, 150,
        ARRAY['problema', 'propuesta', 'mejora', 'impacto']),
    ('Conductual', 'Cuéntame de un proyecto que no salió como esperabas. ¿Qué aprendiste?', 'intermedio', 60, 150,
        ARRAY['situación', 'causa', 'responsabilidad', 'aprendizaje']),
    ('Conductual', 'Háblame de una vez en que tuviste que explicar algo técnico a alguien sin conocimientos técnicos.', 'intermedio', 60, 150,
        ARRAY['explicar', 'ejemplo', 'lenguaje', 'comprensión']),
    ('Conductual', 'Describe una situación en la que tuviste que adaptarte a un cambio inesperado.', 'intermedio', 60, 120,
        ARRAY['cambio', 'adaptación', 'acción', 'resultado']),
    ('Conductual', 'Cuéntame de una vez en que ayudaste a un compañero que tenía dificultades.', 'basico', 60, 120,
        ARRAY['compañero', 'apoyo', 'equipo', 'resultado']),
    ('Conductual', 'Háblame de una decisión difícil que tuviste que tomar y cómo la tomaste.', 'avanzado', 90, 150,
        ARRAY['decisión', 'opciones', 'riesgo', 'análisis', 'resultado']),
    ('Conductual', 'Describe una situación en la que trabajaste bajo mucha presión.', 'intermedio', 60, 120,
        ARRAY['presión', 'calma', 'prioridad', 'resultado']),
    ('Conductual', 'Cuéntame de una vez en que fuiste más allá de lo que se esperaba de ti.', 'avanzado', 90, 150,
        ARRAY['iniciativa', 'esfuerzo', 'impacto', 'reconocimiento']),
    ('Conductual', 'Háblame de una ocasión en la que tuviste que convencer a otros de tu idea.', 'avanzado', 90, 150,
        ARRAY['argumento', 'datos', 'escuchar', 'acuerdo', 'resultado']),

-- ---------------------------------------------------------------- Situacional (17 nuevas)
    ('Situacional', '¿Qué harías si un compañero no cumple con su parte del trabajo en un proyecto?', 'basico', 60, 120,
        ARRAY['diálogo', 'causa', 'apoyo', 'líder', 'equipo']),
    ('Situacional', 'Es tu primer día y no te asignan ninguna tarea. ¿Qué haces?', 'basico', 60, 120,
        ARRAY['iniciativa', 'preguntar', 'documentación', 'equipo']),
    ('Situacional', 'Te asignan una tarea con una tecnología que nunca has usado. ¿Cómo la abordas?', 'basico', 60, 120,
        ARRAY['investigar', 'documentación', 'práctica', 'ayuda', 'plazo']),
    ('Situacional', '¿Qué harías si te das cuenta de que no vas a llegar a una fecha de entrega?', 'basico', 60, 120,
        ARRAY['avisar', 'líder', 'prioridad', 'plan', 'alternativa']),
    ('Situacional', '¿Cómo reaccionarías si un cliente está molesto por una falla del sistema?', 'intermedio', 60, 150,
        ARRAY['escuchar', 'empatía', 'disculpa', 'solución', 'seguimiento']),
    ('Situacional', 'Tienes dos tareas urgentes de dos jefes distintos al mismo tiempo. ¿Qué haces?', 'intermedio', 60, 150,
        ARRAY['prioridad', 'comunicar', 'impacto', 'acuerdo']),
    ('Situacional', 'Descubres que un compañero subió contraseñas al repositorio público. ¿Cómo actúas?', 'intermedio', 60, 150,
        ARRAY['seguridad', 'avisar', 'cambiar', 'contraseña', 'historial']),
    ('Situacional', '¿Qué harías si el equipo no se pone de acuerdo sobre qué tecnología usar?', 'intermedio', 60, 150,
        ARRAY['criterio', 'prueba', 'datos', 'votación', 'decisión']),
    ('Situacional', 'Revisando código de un compañero encuentras muchos errores. ¿Cómo se lo comunicas?', 'intermedio', 60, 120,
        ARRAY['respeto', 'ejemplo', 'sugerencia', 'aprendizaje']),
    ('Situacional', 'El cliente no tiene claro lo que necesita. ¿Cómo levantarías los requisitos?', 'intermedio', 60, 150,
        ARRAY['entrevista', 'preguntas', 'prototipo', 'validar', 'requisito']),
    ('Situacional', 'Te piden estimar una tarea que no conoces bien. ¿Cómo lo haces?', 'intermedio', 60, 150,
        ARRAY['dividir', 'experiencia', 'riesgo', 'margen', 'revisar']),
    ('Situacional', 'Tu jefe te pide saltarte las pruebas para entregar más rápido. ¿Qué haces?', 'intermedio', 60, 150,
        ARRAY['riesgo', 'calidad', 'explicar', 'alternativa', 'pruebas']),
    ('Situacional', '¿Qué harías si te das cuenta de que cometiste un error que afectó a todo el equipo?', 'basico', 60, 120,
        ARRAY['reconocer', 'avisar', 'solución', 'aprendizaje']),
    ('Situacional', 'Un usuario reporta un error que tú no puedes reproducir. ¿Cómo lo investigas?', 'avanzado', 90, 150,
        ARRAY['información', 'registro', 'entorno', 'pasos', 'prueba']),
    ('Situacional', 'El sistema se cae en plena madrugada y estás de guardia. ¿Qué haces?', 'avanzado', 90, 180,
        ARRAY['diagnóstico', 'registro', 'restaurar', 'comunicar', 'causa']),
    ('Situacional', 'Heredas un proyecto sin documentación y con código difícil de entender. ¿Cómo empiezas?', 'avanzado', 90, 180,
        ARRAY['leer', 'pruebas', 'documentar', 'refactorizar', 'preguntar']),
    ('Situacional', 'Te ofrecen liderar un proyecto nuevo con un equipo que no conoces. ¿Cómo lo organizas?', 'avanzado', 90, 180,
        ARRAY['objetivo', 'conocer', 'roles', 'planificación', 'comunicación']);

WITH nuevas AS (
    INSERT INTO pregunta (id_tipo, enunciado, nivel, tiempo_min_seg, tiempo_max_seg, estado)
    SELECT t.id_tipo, s.enunciado, s.nivel, s.tmin, s.tmax, 'activa'
    FROM seed s JOIN tipo_entrevista t ON t.nombre = s.tipo
    WHERE NOT EXISTS (SELECT 1 FROM pregunta p WHERE p.enunciado = s.enunciado)
    RETURNING id_pregunta, enunciado
)
INSERT INTO concepto_clave (id_pregunta, descripcion)
SELECT n.id_pregunta, unnest(s.conceptos)
FROM nuevas n JOIN seed s ON s.enunciado = n.enunciado;

DROP TABLE seed;
