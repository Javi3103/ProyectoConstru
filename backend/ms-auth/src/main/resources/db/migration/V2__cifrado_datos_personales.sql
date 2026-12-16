-- RNF-04: los datos personales se guardan cifrados (AES-256-GCM) y el correo se busca por su índice ciego.
-- El texto cifrado es más largo que el original, por eso las columnas pasan a TEXT.
-- Los datos que ya existían los cifra CifradoInicialRunner al arrancar el servicio.

ALTER TABLE persona
    ALTER COLUMN nombres   TYPE TEXT,
    ALTER COLUMN apellidos TYPE TEXT,
    ALTER COLUMN telefono  TYPE TEXT,
    ALTER COLUMN empresa   TYPE TEXT;

ALTER TABLE usuario ALTER COLUMN correo TYPE TEXT;

-- El correo cifrado cambia en cada escritura: la unicidad pasa al índice ciego.
ALTER TABLE usuario DROP CONSTRAINT IF EXISTS usuario_correo_key;
ALTER TABLE usuario ADD COLUMN correo_hash VARCHAR(64);
CREATE UNIQUE INDEX ux_usuario_correo_hash ON usuario (correo_hash);
