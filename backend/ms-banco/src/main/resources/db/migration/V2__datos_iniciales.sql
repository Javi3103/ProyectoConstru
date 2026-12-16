-- Tipos de entrevista y banco base de preguntas (RSK-05: el administrador carga un banco inicial).

INSERT INTO tipo_entrevista (nombre, descripcion) VALUES
    ('Técnica',     'Conocimientos técnicos de la carrera: programación, arquitectura, bases de datos.'),
    ('Conductual',  'Experiencias pasadas y forma de actuar (método STAR).'),
    ('Situacional', 'Cómo resolverías una situación hipotética del trabajo.');

CREATE TEMP TABLE seed (tipo TEXT, enunciado TEXT, nivel TEXT, conceptos TEXT[]);

INSERT INTO seed VALUES
    ('Técnica', '¿Cómo manejas la escalabilidad en microservicios?', 'avanzado',
        ARRAY['escalabilidad horizontal', 'balanceador', 'cache', 'contenedores', 'base de datos']),
    ('Técnica', '¿Qué diferencia hay entre una base de datos relacional y una NoSQL?', 'intermedio',
        ARRAY['tablas', 'esquema', 'documentos', 'transacciones']),
    ('Técnica', 'Explica qué es una API REST y cuáles son sus principios.', 'basico',
        ARRAY['http', 'recursos', 'verbos', 'sin estado', 'json']),
    ('Técnica', '¿Cómo protegerías una aplicación web contra inyección SQL?', 'intermedio',
        ARRAY['consultas parametrizadas', 'validacion', 'privilegios', 'orm']),
    ('Conductual', 'Cuéntame de un proyecto en el que trabajaste en equipo y tu aporte.', 'basico',
        ARRAY['equipo', 'rol', 'resultado', 'comunicacion']),
    ('Conductual', 'Háblame de una vez en que cometiste un error y cómo lo resolviste.', 'intermedio',
        ARRAY['error', 'responsabilidad', 'solucion', 'aprendizaje']),
    ('Conductual', 'Describe una situación en la que tuviste que aprender una tecnología rápido.', 'intermedio',
        ARRAY['aprendizaje', 'documentacion', 'practica', 'resultado']),
    ('Situacional', '¿Qué harías si a un día de la entrega descubres un error crítico en producción?', 'avanzado',
        ARRAY['prioridad', 'comunicacion', 'equipo', 'pruebas', 'solucion']),
    ('Situacional', '¿Cómo actuarías si no estás de acuerdo con la decisión técnica de tu líder?', 'intermedio',
        ARRAY['argumentos', 'respeto', 'datos', 'acuerdo']),
    ('Situacional', 'Un cliente pide un cambio grande a mitad del sprint. ¿Qué haces?', 'intermedio',
        ARRAY['prioridad', 'product owner', 'backlog', 'impacto']);

WITH nuevas AS (
    INSERT INTO pregunta (id_tipo, enunciado, nivel, estado)
    SELECT t.id_tipo, s.enunciado, s.nivel, 'activa'
    FROM seed s JOIN tipo_entrevista t ON t.nombre = s.tipo
    RETURNING id_pregunta, enunciado
)
INSERT INTO concepto_clave (id_pregunta, descripcion)
SELECT n.id_pregunta, unnest(s.conceptos)
FROM nuevas n JOIN seed s ON s.enunciado = n.enunciado;

DROP TABLE seed;
