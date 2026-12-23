-- Recuperación de contraseña: nuevo tipo de enlace de un solo uso enviado por correo.
ALTER TABLE token_cuenta DROP CONSTRAINT IF EXISTS token_cuenta_tipo_check;
ALTER TABLE token_cuenta ADD CONSTRAINT token_cuenta_tipo_check
    CHECK (tipo IN ('verificacion_correo', 'invitacion', 'recuperacion_password'));
