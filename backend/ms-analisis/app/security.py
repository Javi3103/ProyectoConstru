"""RBAC: valida el JWT emitido por ms-auth y el rol en cada petición (RNF-02)."""
import hmac
import logging
import uuid
from dataclasses import dataclass

import jwt
from fastapi import Depends, Header, HTTPException, Request

from .config import get_settings

log = logging.getLogger("seguridad")

ISSUER = "interviewai-auth"


@dataclass(frozen=True)
class AuthUser:
    id: uuid.UUID
    correo: str
    rol: str


def usuario_actual(authorization: str | None = Header(default=None)) -> AuthUser:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Debes iniciar sesión.")
    try:
        claims = jwt.decode(authorization[7:], get_settings().jwt_secret, algorithms=["HS256"], issuer=ISSUER,
                            options={"require": ["exp", "sub", "iss"]})
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Token inválido o expirado. Inicia sesión de nuevo.")
    if claims.get("mcp"):
        raise HTTPException(status_code=403, detail="Debes cambiar tu contraseña temporal antes de continuar.")
    return AuthUser(id=uuid.UUID(claims["sub"]), correo=claims.get("correo", ""), rol=claims.get("rol", ""))


def requiere_rol(*roles: str):
    def dependencia(request: Request, user: AuthUser = Depends(usuario_actual)) -> AuthUser:
        if user.rol not in roles:
            log.warning("Acceso denegado: usuario=%s rol=%s %s %s", user.correo, user.rol,
                        request.method, request.url.path)
            raise HTTPException(status_code=403, detail="Acceso denegado")
        return user
    return dependencia


def llamada_interna(x_internal_key: str | None = Header(default=None)) -> None:
    esperado = get_settings().internal_api_key.encode()
    if not x_internal_key or not hmac.compare_digest(esperado, x_internal_key.encode()):
        raise HTTPException(status_code=401, detail="Llamada interna no autorizada.")
