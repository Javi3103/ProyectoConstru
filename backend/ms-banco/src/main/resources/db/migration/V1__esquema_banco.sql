-- ms-banco: TipoEntrevista, Pregunta, ConceptoClave, PropuestaPregunta (DER de InterviewAI)
-- id_reclutador e id_revisor son ids de usuario de ms-auth: no hay FK entre bases distintas.

CREATE TABLE tipo_entrevista (
    id_tipo      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre       VARCHAR(50)  NOT NULL UNIQUE,
    descripcion  VARCHAR(200)
);

CREATE TABLE pregunta (
    id_pregunta     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tipo         UUID        NOT NULL REFERENCES tipo_entrevista (id_tipo),
    enunciado       TEXT        NOT NULL,
    nivel           VARCHAR(20) NOT NULL CHECK (nivel IN ('basico', 'intermedio', 'avanzado')),
    tiempo_min_seg  INTEGER     NOT NULL DEFAULT 60,
    tiempo_max_seg  INTEGER     NOT NULL DEFAULT 120,
    estado          VARCHAR(20) NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'desactivada')),
    fecha_creacion  TIMESTAMP   NOT NULL DEFAULT now(),
    CHECK (tiempo_min_seg >= 10 AND tiempo_max_seg <= 180 AND tiempo_min_seg < tiempo_max_seg)
);

CREATE INDEX ix_pregunta_tipo_estado ON pregunta (id_tipo, estado);

CREATE TABLE concepto_clave (
    id_concepto  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_pregunta  UUID         NOT NULL REFERENCES pregunta (id_pregunta) ON DELETE CASCADE,
    descripcion  VARCHAR(100) NOT NULL
);

CREATE TABLE propuesta_pregunta (
    id_propuesta     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_tipo          UUID        NOT NULL REFERENCES tipo_entrevista (id_tipo),
    id_pregunta      UUID UNIQUE REFERENCES pregunta (id_pregunta),
    id_reclutador    UUID        NOT NULL,
    id_revisor       UUID,
    enunciado        TEXT        NOT NULL,
    nivel            VARCHAR(20) NOT NULL CHECK (nivel IN ('basico', 'intermedio', 'avanzado')),
    conceptos_clave  TEXT        NOT NULL,
    justificacion    TEXT        NOT NULL,
    estado           VARCHAR(20) NOT NULL DEFAULT 'en_revision'
        CHECK (estado IN ('en_revision', 'aprobada', 'rechazada')),
    nota_revision    TEXT,
    fecha_envio      TIMESTAMP   NOT NULL DEFAULT now(),
    fecha_revision   TIMESTAMP,
    -- RN-06: rechazar exige una nota
    CHECK (estado <> 'rechazada' OR (nota_revision IS NOT NULL AND length(trim(nota_revision)) > 0))
);

CREATE INDEX ix_propuesta_reclutador ON propuesta_pregunta (id_reclutador, estado);
CREATE INDEX ix_propuesta_estado ON propuesta_pregunta (estado);
