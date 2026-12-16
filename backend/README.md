# InterviewAI · Backend de microservicios

Backend del **Simulador de Entrevistas Laborales con IA (InterviewAI)**, Grupo 5, Construcción y Evolución del Software (ESPE).
Usa dos tecnologías (**Spring Boot** y **Python/FastAPI**), cuatro microservicios de negocio, un API Gateway y control de acceso basado en roles (**RBAC**) con JWT.

## Arquitectura

```
                         ┌──────────────────────────────────────────┐
  Frontend  ──HTTPS──▶   │ gateway  (Spring Cloud Gateway) :8443     │  TLS · valida JWT · 60 req/min por IP
                         └───┬──────────┬──────────────┬─────────┬──┘
                             │          │              │         │
              /api/auth/**   │  /api/banco/**  /api/practicas/** │ /api/analisis/**
              /api/admin/**  ▼          ▼              ▼         ▼
                     ┌──────────┐ ┌──────────┐  ┌────────────┐ ┌─────────────┐
                     │ ms-auth  │ │ ms-banco │◀─│ ms-practica│─▶│ ms-analisis │──▶ Servicio externo de
                     │ Spring   │ │ Spring   │  │ FastAPI    │ │ FastAPI     │    transcripción (IA)
                     │ :8081    │ │ :8082    │  │ :8083      │ │ :8084       │
                     └────┬─────┘ └────┬─────┘  └─────┬──────┘ └──────┬──────┘
                          │            │   /internal/** (X-Internal-Key)│
                     auth_db      banco_db      practica_db      analisis_db     (PostgreSQL 16)
                          │
                       Mailpit o SMTP real            backup ──▶ backups/ (pg_dump diario, RNF-10)
```

| Microservicio | Tecnología | Responsabilidad | Tablas (DER) |
|---|---|---|---|
| **ms-auth** | Spring Boot 3.4 · JPA · Security · Flyway | Registro, verificación de correo, inicio de sesión, bloqueo por intentos, invitaciones, cuentas, **emisión del JWT con el rol** | persona, usuario, rol, usuario_rol, token_cuenta |
| **ms-banco** | Spring Boot 3.4 · JPA · Security · Flyway | Tipos de entrevista, banco de preguntas, conceptos clave, propuestas y moderación | tipo_entrevista, pregunta, concepto_clave, propuesta_pregunta |
| **ms-practica** | Python 3.12 · FastAPI · SQLAlchemy | Simulación, audio temporal, cuota diaria, reintentos, historial, progreso | practica |
| **ms-analisis** | Python 3.12 · FastAPI · SQLAlchemy | Adaptador de transcripción, muletillas, PPM, cobertura, puntaje, recomendaciones | resultado_analisis, recomendacion, muletilla, detalle_muletilla |
| **gateway** | Spring Cloud Gateway 2024.0 | Punto único de entrada por HTTPS, validación del JWT, límite de peticiones, CORS | — |
| **backup** | PostgreSQL 16 (pg_dump + cron) | Respaldo diario de las 4 bases con retención de 7 días | — |

Cada microservicio tiene **su propia base de datos** (database-per-service). Las referencias entre servicios (por ejemplo `practica.id_usuario` o `propuesta_pregunta.id_reclutador`) se guardan como UUID sin clave foránea, porque viven en otra base.

## RBAC

1. **ms-auth** emite un JWT HS256 al iniciar sesión. El rol sale de la cuenta (`usuario_rol` activo), nunca lo elige el usuario (RF-02):
   ```json
   { "iss": "interviewai-auth", "sub": "<id_usuario>", "rol": "POSTULANTE", "correo": "...", "mcp": false, "exp": ... }
   ```
   `mcp = true` significa *must change password* (administrador inicial con contraseña temporal, RF-19): con ese token solo se permite cambiar la contraseña.
2. El **gateway** rechaza con 401 cualquier petición no pública sin un JWT válido y vigente. El token dura 60 min y el frontend lo renueva con `POST /api/auth/refresh` mientras haya actividad, así la sesión vence tras **60 min de inactividad** (RNF-03). Al renovar se vuelve a leer la cuenta: un usuario deshabilitado no puede seguir renovando.
3. **Cada microservicio vuelve a validar** el token y el rol en cada endpoint (RNF-02, defensa en profundidad):
   - Spring: autoridad `ROLE_<ROL>` + reglas en `SecurityConfig` + `@PreAuthorize`.
   - FastAPI: dependencia `requiere_rol("POSTULANTE")`.
4. Además del rol se valida la **propiedad**: un postulante solo ve sus prácticas y un reclutador solo edita sus propuestas. Los intentos fuera de rol o de propiedad responden `403 Acceso denegado` y quedan en el log.
5. Las rutas `/internal/**` (llamadas entre microservicios) se protegen con la cabecera `X-Internal-Key` y el gateway no las expone.

### Matriz de permisos

| Recurso / acción | POSTULANTE | RECLUTADOR | ADMINISTRADOR |
|---|:-:|:-:|:-:|
| Registrarse por sí mismo | ✔ (público) | ✘ | ✘ |
| Ver / cambiar su cuenta (`/api/auth/me`, `change-password`) | ✔ | ✔ | ✔ |
| Listar tipos de entrevista | ✔ | ✔ | ✔ |
| Iniciar práctica, grabar, ver su reporte, historial y progreso | ✔ (solo las suyas) | ✘ | ✘ |
| Proponer pregunta, editar la suya en revisión, ver sus propuestas | ✘ | ✔ | ✘ |
| Crear / editar / desactivar preguntas del banco | ✘ | ✘ | ✔ |
| Aprobar o rechazar propuestas (nota obligatoria) | ✘ | ✘ | ✔ |
| Invitar reclutadores y administradores, deshabilitar / reactivar cuentas | ✘ | ✘ | ✔ |
| Catálogo de muletillas | ✘ | ✘ | ✔ |
| Estadísticas agregadas (sin reportes individuales ni audios) | ✘ | ✘ | ✔ |

## Puesta en marcha

Requisitos: Docker Desktop.

```bash
cd backend
cp .env.example .env        # cambia JWT_SECRET, INTERNAL_API_KEY, DATA_ENCRYPTION_KEY y SSL_KEYSTORE_PASSWORD
docker compose up --build
```

| URL | Qué es |
|---|---|
| https://localhost:8443 | API (gateway, HTTPS). El certificado autofirmado se genera solo la primera vez: el navegador pedirá aceptarlo una vez y en curl se usa `-k` |
| http://localhost:8080 | Solo redirige (308) a la misma ruta en HTTPS |
| http://localhost:8025 | Mailpit: aquí llegan los correos de verificación e invitación |
| localhost:5432 | PostgreSQL (`auth_db`, `banco_db`, `practica_db`, `analisis_db`) |

Al primer arranque se crean:
- la **cuenta inicial de administrador** (`ADMIN_EMAIL` / `ADMIN_PASSWORD` del `.env`), que debe cambiar la contraseña en el primer ingreso (RF-19);
- los 3 tipos de entrevista y un banco base de 10 preguntas;
- el catálogo de muletillas de RN-04.

### Seguridad de los datos (RNF-04)

- **HTTPS**: el gateway solo atiende por TLS (puerto 8443) y envía `Strict-Transport-Security`. Para un certificado real, coloca un `gateway.p12` (alias `gateway`) en el volumen `certs` con la contraseña `SSL_KEYSTORE_PASSWORD`. Dentro de la red de Docker los microservicios se hablan por HTTP y no publican puertos.
- **Datos personales cifrados**: nombres, apellidos, teléfono, empresa y correo se guardan con **AES-256-GCM** (`ms-auth` `Cifrador` + convertidor JPA `CampoCifrado`). Para el login y la detección de duplicados se usa un **índice ciego HMAC-SHA256** del correo (`usuario.correo_hash`), así el correo nunca se busca en claro. Las contraseñas siguen con BCrypt.
- La clave maestra es `DATA_ENCRYPTION_KEY` (32 bytes en Base64, `openssl rand -base64 32`). **Si se pierde, los datos cifrados no se pueden recuperar**: guárdala aparte de los respaldos.
- Los datos que existían antes de la migración V2 se cifran solos al arrancar `ms-auth` (`CifradoInicialRunner`).
- **Audio**: se borra después del análisis o a las 24 h (RN-09).

### Respaldos (RNF-10)

El contenedor `backup` ejecuta `pg_dump` de las 4 bases al arrancar y luego todos los días a las 02:00 de Ecuador (`BACKUP_CRON=0 7 * * *`, en UTC). Cada respaldo queda en `backend/backups/AAAA-MM-DD_HHMM/` (fuera de los volúmenes de Docker) con un archivo `COMPLETO` al final; se conservan 7 días (`BACKUP_RETENCION_DIAS`).

```bash
sh db/restaurar.sh                         # lista los respaldos completos
sh db/restaurar.sh 2026-12-16_0700         # restaura las 4 bases (detiene y vuelve a levantar los servicios)
sh db/restaurar.sh 2026-12-16_0700 auth_db # restaura solo una base
```

### Correo

Por defecto los correos van a **Mailpit** (http://localhost:8025). Para enviarlos de verdad con Gmail, crea una *contraseña de aplicación* en tu cuenta de Google y en el `.env` pon `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_SMTP_AUTH=true`, `MAIL_STARTTLS=true`, `MAIL_USERNAME`, `MAIL_PASSWORD` y `MAIL_FROM`. Luego `docker compose up -d ms-auth`.

### Transcripción

`TRANSCRIPCION_PROVIDER=mock` (por defecto) no llama a ningún servicio externo: devuelve un texto fijo o el campo `texto_simulado` que se envíe junto al audio. Sirve para desarrollar y probar sin costo.
**Gemini** (`TRANSCRIPCION_PROVIDER=gemini`): pon en `TRANSCRIPCION_API_KEY` una clave de Google AI Studio y en `TRANSCRIPCION_MODEL` el modelo (por ejemplo `gemini-3.5-transcribe`). El audio se envía en base64 a `generateContent` con la instrucción de transcribir literalmente, sin quitar las muletillas.

Para usar otro proveedor real, configura `TRANSCRIPCION_PROVIDER=openai_compatible` con `TRANSCRIPCION_BASE_URL`, `TRANSCRIPCION_API_KEY` y `TRANSCRIPCION_MODEL` (cualquier API compatible con `/audio/transcriptions`, por ejemplo Whisper). Cambiar de proveedor solo toca `ms-analisis/app/transcripcion.py` (RNF-09).

## Endpoints

Todas las rutas pasan por `https://localhost:8443`. Las respuestas de error tienen la forma `{"error": "...", "status": 400}`.

### ms-auth
| Método | Ruta | Rol |
|---|---|---|
| POST | `/api/auth/register` | público (solo crea POSTULANTE) |
| GET | `/api/auth/verify?token=` | público |
| POST | `/api/auth/resend-verification` | público |
| POST | `/api/auth/login` | público |
| GET | `/api/auth/invitacion?token=` | público |
| POST | `/api/auth/activate` | público (token de invitación) |
| POST | `/api/auth/change-password` | autenticado |
| GET | `/api/auth/me` | autenticado |
| POST | `/api/auth/refresh` | autenticado (renueva la sesión, RNF-03) |
| GET | `/api/admin/usuarios?rol=&estado=&q=&page=` | ADMINISTRADOR |
| GET | `/api/admin/resumen` | ADMINISTRADOR |
| POST | `/api/admin/reclutadores` | ADMINISTRADOR |
| POST | `/api/admin/administradores` | ADMINISTRADOR |
| POST | `/api/admin/usuarios/{id}/reenviar-invitacion` | ADMINISTRADOR |
| POST | `/api/admin/usuarios/{id}/deshabilitar` · `/reactivar` | ADMINISTRADOR |

### ms-banco
| Método | Ruta | Rol |
|---|---|---|
| GET | `/api/banco/tipos` | autenticado |
| GET | `/api/banco/preguntas?tipo=&nivel=&estado=&q=&page=` | ADMINISTRADOR |
| POST / PUT | `/api/banco/preguntas` · `/api/banco/preguntas/{id}` | ADMINISTRADOR |
| PATCH | `/api/banco/preguntas/{id}/desactivar` · `/activar` | ADMINISTRADOR |
| GET | `/api/banco/estadisticas` | ADMINISTRADOR |
| POST | `/api/banco/propuestas` | RECLUTADOR |
| PUT | `/api/banco/propuestas/{id}` | RECLUTADOR (autor, en revisión) |
| GET | `/api/banco/propuestas/mias?estado=` | RECLUTADOR |
| GET | `/api/banco/propuestas?estado=` · `/{id}` | ADMINISTRADOR |
| POST | `/api/banco/propuestas/{id}/aprobar` · `/rechazar` | ADMINISTRADOR |

### ms-practica
| Método | Ruta | Rol |
|---|---|---|
| POST | `/api/practicas` `{id_tipo, nerviosismo_antes?}` | POSTULANTE |
| POST | `/api/practicas/{id}/audio` (multipart: `audio`, `duracion_seg`, `texto_simulado?`) | POSTULANTE (dueño) |
| POST | `/api/practicas/{id}/reintentar` | POSTULANTE (dueño) |
| PATCH | `/api/practicas/{id}/nerviosismo` | POSTULANTE (dueño) |
| GET | `/api/practicas?tipo=&desde=&hasta=&page=` (10 por página) | POSTULANTE |
| GET | `/api/practicas/progreso?tipo=` | POSTULANTE |
| GET | `/api/practicas/{id}` · `/{id}/reporte` | POSTULANTE (dueño) |
| GET | `/api/practicas/estadisticas` | ADMINISTRADOR |

### ms-analisis
| Método | Ruta | Rol |
|---|---|---|
| GET / POST | `/api/analisis/muletillas` | ADMINISTRADOR |
| PATCH | `/api/analisis/muletillas/{id}` `{activa}` | ADMINISTRADOR |

## Reglas de negocio implementadas

| Regla | Dónde |
|---|---|
| RN-01 bloqueo de 15 min tras 5 intentos | `ms-auth` `AuthService.login` |
| RN-02 un rol por usuario; registro público solo de postulantes | índice único parcial en `usuario_rol`, `AuthService.registrar` |
| RN-03 respuesta de 10 a 180 s | `ms-practica` `service.finalizar_grabacion` |
| RN-04 lista de muletillas y tasa por minuto; transcripción vacía → pendiente | `ms-analisis` `analysis/metrics.py` |
| RN-05 rúbrica 30/25/30/15 | `ms-analisis` `analysis/metrics.py` |
| RN-06 aprobar publica; rechazar exige nota | `ms-banco` `PropuestaService` + CHECK en la tabla |
| RN-07 enunciado, tipo, nivel y 3+ conceptos | `ms-banco` `Reglas` |
| RN-08 10 análisis por día | `ms-practica` `service.verificar_cuota` |
| RN-09 el audio se borra tras el análisis o a las 24 h | `ms-practica` `service.procesar_analisis` y tarea de mantenimiento |
| RN-10 % de mejora con 6+ prácticas del mismo tipo | `ms-practica` `progreso.py` |
| RN-11 enlaces de 24 h (verificación) y 48 h (invitación) | `ms-auth` `TokenService` |
| RNF-02 token y rol validados en cada petición | gateway + cada microservicio |
| RNF-03 sesión de 60 min por inactividad; bloqueo tras 5 intentos | `JwtService` + `POST /api/auth/refresh` + RN-01 |
| RNF-04 HTTPS, datos personales cifrados, audio eliminado | gateway (TLS), `ms-auth` `Cifrador`, RN-09 |
| RNF-06 60 peticiones/min por IP | gateway `RateLimitFilter` |
| RNF-09 cambiar de proveedor solo toca el adaptador; cobertura ≥ 60 % | `ms-analisis/app/transcripcion.py`; JaCoCo y pytest-cov en cada build |
| RNF-10 respaldo diario y restauración | contenedor `backup` + `db/restaurar.sh` |

## Pruebas

Las pruebas se ejecutan **al construir cada imagen** (`docker compose build`). Si una prueba falla o la cobertura de líneas baja del **60 %** (RNF-09), la imagen no se construye.

| Servicio | Pruebas | Cobertura de líneas | Herramienta |
|---|---:|---:|---|
| ms-auth | 65 | 97 % | JUnit 5 + Mockito + MockMvc, JaCoCo |
| ms-banco | 21 | 99 % | JUnit 5 + Mockito + MockMvc, JaCoCo |
| gateway | 5 | 100 % | JUnit 5, JaCoCo |
| ms-analisis | 47 | 98 % | pytest + TestClient, pytest-cov |
| ms-practica | 33 | 98 % | pytest + TestClient, pytest-cov |

Qué cubren: la matriz RBAC completa (401 sin token o con token vencido, 403 fuera de rol, rutas internas solo con `X-Internal-Key`), el bloqueo de RN-01, el cifrado (RNF-04), la renovación de sesión, las reglas RN-03 a RN-10, la rúbrica con los dos ejemplos del documento (81/100 y 82/100), el adaptador de transcripción (mock, Gemini, OpenAI-compatible) y el ciclo de la práctica con reintentos y borrado del audio. Las pruebas de Python usan SQLite temporal y servicios simulados: nunca llaman a la base real ni a Gemini.

```bash
docker compose build                          # pruebas + cobertura de todos los servicios
docker compose build ms-auth 2>&1 | grep Cobertura
```

## Flujo de prueba rápido (curl)

```bash
API=https://localhost:8443
alias curl='curl -k'     # certificado autofirmado de desarrollo

# 1. Registro de postulante -> abre Mailpit (http://localhost:8025) y copia el token del enlace
curl -X POST $API/api/auth/register -H "Content-Type: application/json" \
  -d '{"nombres":"Ana","apellidos":"Pérez","correo":"ana@espe.edu.ec","password":"Secreta123","consentimientoVoz":true}'
curl "$API/api/auth/verify?token=<TOKEN_DEL_CORREO>"

# 2. Login
TOKEN=$(curl -s -X POST $API/api/auth/login -H "Content-Type: application/json" \
  -d '{"correo":"ana@espe.edu.ec","password":"Secreta123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')

# 3. Elegir tipo e iniciar práctica
curl -H "Authorization: Bearer $TOKEN" $API/api/banco/tipos
curl -X POST $API/api/practicas -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"id_tipo":"<ID_TIPO>"}'

# 4. Enviar el audio (con el proveedor mock se puede simular el texto)
curl -X POST $API/api/practicas/<ID_PRACTICA>/audio -H "Authorization: Bearer $TOKEN" \
  -F "audio=@respuesta.webm" -F "duracion_seg=90" -F "texto_simulado=Bueno, eh, usé contenedores y cache..."

# 5. Reporte
curl -H "Authorization: Bearer $TOKEN" $API/api/practicas/<ID_PRACTICA>/reporte

# RBAC: el postulante no puede gestionar el banco -> 403 Acceso denegado
curl -i -H "Authorization: Bearer $TOKEN" $API/api/banco/preguntas
```
