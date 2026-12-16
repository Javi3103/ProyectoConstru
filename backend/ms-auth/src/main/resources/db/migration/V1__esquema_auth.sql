-- ms-auth: Persona, Usuario, Rol, UsuarioRol, TokenCuenta (DER de InterviewAI)

CREATE TABLE persona (
    id_persona      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombres         VARCHAR(100) NOT NULL,
    apellidos       VARCHAR(100) NOT NULL,
    telefono        VARCHAR(15),
    empresa         VARCHAR(120),
    fecha_creacion  TIMESTAMP    NOT NULL DEFAULT now()
);

CREATE TABLE usuario (
    id_usuario             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_persona             UUID         NOT NULL UNIQUE REFERENCES persona (id_persona),
    correo                 VARCHAR(150) NOT NULL UNIQUE,
    password_hash          VARCHAR(255) NOT NULL,
    estado                 VARCHAR(30)  NOT NULL
        CHECK (estado IN ('pendiente_verificacion', 'activa', 'bloqueada', 'deshabilitada')),
    debe_cambiar_password  BOOLEAN      NOT NULL DEFAULT FALSE,
    consentimiento_voz     BOOLEAN      NOT NULL DEFAULT FALSE,
    -- Observación del documento de diagramas (sección 8): control de RN-01
    intentos_fallidos      INTEGER      NOT NULL DEFAULT 0,
    bloqueado_hasta        TIMESTAMP,
    fecha_creacion         TIMESTAMP    NOT NULL DEFAULT now(),
    ultimo_acceso          TIMESTAMP
);

CREATE TABLE rol (
    id_rol       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre       VARCHAR(50)  NOT NULL UNIQUE,
    descripcion  VARCHAR(200),
    estado       VARCHAR(20)  NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo'))
);

CREATE TABLE usuario_rol (
    id_usuario_rol    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario        UUID        NOT NULL REFERENCES usuario (id_usuario),
    id_rol            UUID        NOT NULL REFERENCES rol (id_rol),
    fecha_asignacion  TIMESTAMP   NOT NULL DEFAULT now(),
    estado            VARCHAR(20) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'revocado'))
);

-- RN-02: un único rol activo por usuario
CREATE UNIQUE INDEX ux_usuario_rol_activo ON usuario_rol (id_usuario) WHERE estado = 'activo';

CREATE TABLE token_cuenta (
    id_token          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    id_usuario        UUID         NOT NULL REFERENCES usuario (id_usuario),
    tipo              VARCHAR(30)  NOT NULL CHECK (tipo IN ('verificacion_correo', 'invitacion')),
    token_hash        VARCHAR(255) NOT NULL UNIQUE,
    fecha_expiracion  TIMESTAMP    NOT NULL,
    usado             BOOLEAN      NOT NULL DEFAULT FALSE,
    fecha_creacion    TIMESTAMP    NOT NULL DEFAULT now()
);

CREATE INDEX ix_token_usuario ON token_cuenta (id_usuario, tipo);

INSERT INTO rol (nombre, descripcion) VALUES
    ('POSTULANTE',    'Practica entrevistas, ve sus reportes, historial y progreso.'),
    ('RECLUTADOR',    'Propone preguntas y consulta el estado de sus propuestas.'),
    ('ADMINISTRADOR', 'Gestiona el banco, modera propuestas y administra cuentas.');
