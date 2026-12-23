# InterviewAI · Simulador de Entrevistas Laborales con IA

Proyecto del **Grupo 5** · Construcción y Evolución del Software · Universidad de las Fuerzas Armadas ESPE.

## Contenido

1. [Contexto del proyecto](#1-contexto-del-proyecto)
2. [Arquitectura del proyecto](#2-arquitectura-del-proyecto)
3. [Microservicio 1 · ms-auth: análisis estático, pruebas unitarias e integración](#3-microservicio-1--ms-auth)
4. [Microservicio 2 · ms-banco: funcionamiento](#4-microservicio-2--ms-banco)
5. [Microservicio 3 · ms-practica: funcionamiento](#5-microservicio-3--ms-practica)
6. [Cómo ejecutar el proyecto](#6-cómo-ejecutar-el-proyecto)

---

## 1. Contexto del proyecto

Muchos estudiantes y recién graduados llegan a su primera entrevista de trabajo sin haber practicado nunca en voz alta. Saben la respuesta, pero al decirla usan muchas muletillas ("eh", "este", "o sea"), hablan demasiado rápido o demasiado lento, se pasan del tiempo u olvidan los puntos clave que el entrevistador espera escuchar.

**InterviewAI** es una aplicación web para practicar entrevistas en voz alta y recibir retroalimentación objetiva:

1. El postulante elige un tipo de entrevista (**conductual**, **situacional** o **técnica**) o busca una pregunta por tema.
2. Lee la pregunta, graba su respuesta con el micrófono (o sube un audio) y la envía.
3. Un servicio de IA (Gemini) transcribe la respuesta palabra por palabra, **sin eliminar las muletillas**.
4. El sistema calcula un **puntaje de 0 a 100** con una rúbrica de cuatro criterios y genera recomendaciones.
5. El postulante ve su historial y su evolución en una gráfica.

| Criterio | Peso | Qué mide |
|---|---:|---|
| Contenido | 30 % | Porcentaje de conceptos clave de la pregunta que se mencionaron |
| Fluidez | 30 % | Muletillas por minuto (≤ 2 → 100; ≤ 4 → 75; ≤ 6 → 50; más → 25) |
| Ritmo | 25 % | Palabras por minuto (120–160 → 100; 100–119 o 161–180 → 70; resto → 40) |
| Duración | 15 % | Si la respuesta cae en el tiempo recomendado de la pregunta (100) o no (60) |

### Roles

| Rol | Qué hace |
|---|---|
| **Postulante** | Se registra solo, practica, ve sus reportes, su historial y su progreso. |
| **Reclutador** | Invitado por el administrador. Propone preguntas reales de procesos de selección. |
| **Administrador** | Gestiona cuentas, aprueba o rechaza propuestas, mantiene el banco de preguntas y el catálogo de muletillas. |

---

## 2. Arquitectura del proyecto

Arquitectura de **microservicios** con dos tecnologías (Spring Boot y Python/FastAPI), un **API Gateway** como único punto de entrada, **una base de datos por servicio** y control de acceso por roles (**RBAC**) con JWT.

```
                      ┌───────────────────────────────┐
   Navegador          │  Frontend · React 19 + Vite    │
   (postulante,       │  TypeScript · React Router     │
    reclutador,       └──────────────┬────────────────┘
    administrador)                   │ HTTPS  /api/**
                      ┌──────────────▼────────────────────────────────────┐
                      │ gateway · Spring Cloud Gateway · :8443             │
                      │ TLS · valida el JWT · 60 peticiones/min por IP     │
                      └──┬──────────────┬─────────────────┬────────────┬──┘
           /api/auth/**  │ /api/banco/** │ /api/practicas/** │ /api/analisis/**
           /api/admin/** │               │                   │
                ┌────────▼───┐  ┌────────▼───┐  ┌───────────▼──┐  ┌──────▼───────┐
                │  ms-auth   │  │  ms-banco  │◀─│ ms-practica  │─▶│ ms-analisis  │──▶ Gemini
                │ Spring Boot│  │ Spring Boot│  │   FastAPI    │  │   FastAPI    │   (transcripción)
                │   (MS1)    │  │   (MS2)    │  │    (MS3)     │  │              │
                └─────┬──────┘  └─────┬──────┘  └──────┬───────┘  └──────┬───────┘
                      │               │  /internal/** con X-Internal-Key │
                   auth_db         banco_db        practica_db       analisis_db
                      │                    (PostgreSQL 16)
                   Mailpit / SMTP                      backup: pg_dump diario
```

| Componente | Tecnología | Responsabilidad | Base de datos |
|---|---|---|---|
| **frontend** | React 19, TypeScript, Vite 8, React Router 7 | Interfaz de los tres roles | — |
| **gateway** | Spring Cloud Gateway | Punto único de entrada por HTTPS, valida el JWT, limita peticiones, CORS | — |
| **ms-auth** (MS1) | Spring Boot 3.4, JPA, Security, Flyway | Registro, verificación por correo, login, bloqueo por intentos, invitaciones, cuentas, emisión del JWT | `auth_db` |
| **ms-banco** (MS2) | Spring Boot 3.4, JPA, Security, Flyway | Tipos de entrevista, banco de preguntas, conceptos clave, propuestas y moderación | `banco_db` |
| **ms-practica** (MS3) | Python 3.12, FastAPI, SQLAlchemy | Sesiones de práctica, audio temporal, cuota diaria, historial, progreso | `practica_db` |
| **ms-analisis** | Python 3.12, FastAPI, SQLAlchemy | Transcripción con IA, muletillas, palabras por minuto, cobertura de conceptos, puntaje y recomendaciones | `analisis_db` |
| **backup** | PostgreSQL 16 (pg_dump + cron) | Respaldo diario de las 4 bases, retención de 7 días | — |

### Decisiones de arquitectura

- **Base de datos por servicio.** Ningún servicio lee la base de otro. Las referencias entre servicios (por ejemplo, `practica.id_usuario`) se guardan como UUID sin clave foránea.
- **Seguridad en profundidad.** El gateway rechaza peticiones sin JWT válido, y cada microservicio **vuelve a validar** el token, el rol y la propiedad del recurso (un postulante solo ve sus prácticas; un reclutador solo edita sus propuestas).
- **Comunicación interna.** Los servicios se llaman entre sí por HTTP en rutas `/internal/**` protegidas con la cabecera `X-Internal-Key`. El gateway no expone esas rutas.
- **Proveedor de IA intercambiable.** La transcripción está detrás de un adaptador (`ms-analisis/app/transcripcion.py`) con tres implementaciones: `mock`, `gemini` y `openai_compatible`. Cambiar de proveedor es cambiar una variable de entorno.
- **Datos personales cifrados.** Nombres, teléfono y correo se guardan con AES-256-GCM; el login busca el correo por un índice ciego HMAC-SHA256.
- **Las pruebas son parte del build.** `docker compose build` ejecuta las pruebas de cada servicio y falla si alguna falla o si la cobertura baja del 60 %.

### Estructura del repositorio

```
ProyectoConstru/
├── backend/
│   ├── docker-compose.yml        # levanta todo el backend
│   ├── .env.example              # variables de entorno (copiar a .env)
│   ├── gateway/                  # Spring Cloud Gateway
│   ├── ms-auth/                  # Microservicio 1 (Spring Boot)
│   ├── ms-banco/                 # Microservicio 2 (Spring Boot)
│   ├── ms-practica/              # Microservicio 3 (FastAPI)
│   ├── ms-analisis/              # Análisis con IA (FastAPI)
│   └── db/                       # creación de bases, respaldo y restauración
└── frontend/                     # React + Vite
```

---

## 3. Microservicio 1 · ms-auth

**Responsabilidad:** identidad y acceso. Registra postulantes, verifica el correo, inicia sesión, bloquea la cuenta tras 5 intentos fallidos (15 min), invita reclutadores y administradores, deshabilita o reactiva cuentas y **emite el JWT con el rol** que usan los demás servicios.

Paquetes: `domain` (entidades JPA) · `repository` · `service` (reglas de negocio) · `security` (JWT, cifrado, filtros) · `web` (controladores, DTO, manejo de errores).

### 3.1 Análisis estático

SonarCloud analiza automáticamente el repositorio (`Javi3103_ProyectoConstru`), pero su análisis automático **no incluye Java**: el reparto de líneas analizadas es TypeScript, Python, CSS, SQL, Docker y YAML. Para analizar el código Java de ms-auth se usaron tres herramientas estándar de Maven sobre el código compilado:

| Herramienta | Qué revisa | Resultado en ms-auth |
|---|---|---|
| **PMD 7** (reglas por defecto de Maven) | Malas prácticas, código muerto, complejidad | **4 avisos de prioridad 4 (la más baja)**, ninguno de prioridad 1, 2 o 3 |
| **CPD** (detector de código copiado) | Bloques duplicados | **0 duplicaciones** |
| **SpotBugs 4.8** | Errores probables en el bytecode | **0 errores de prioridad alta**; 14 de prioridad media en 44 clases |

**Detalle de los hallazgos**

| Hallazgo | Dónde | Valoración |
|---|---|---|
| PMD `UnnecessaryImport`: `import …Dtos.*` | `AuthService`, `AdminCuentasService`, `AuthController`, `AdminController` | Falso positivo: el comodín importa los `record` anidados en `Dtos`, que sí se usan. Se puede reemplazar por imports explícitos. |
| SpotBugs `EI_EXPOSE_REP` / `EI_EXPOSE_REP2` (10) | Entidades JPA `Usuario`, `UsuarioRol`, `TokenCuenta`, `PageResponse` y `CifradoInicialRunner` | Esperado en entidades JPA con Lombok: los getters devuelven las relaciones gestionadas por Hibernate. No se exponen fuera del servicio porque los controladores responden con DTO. |
| SpotBugs `CT_CONSTRUCTOR_THROW` (2) | `Cifrador`, `JwtService` | Intencional: si la clave de cifrado o el secreto del JWT no son válidos, el servicio **no debe arrancar**. |
| SpotBugs `ST_WRITE_TO_STATIC_FROM_INSTANCE_METHOD` (1) | `Cifrador` | El cifrador se registra en un campo estático para que el convertidor JPA `CampoCifrado` (que instancia Hibernate) pueda usarlo. Se asigna una sola vez al arrancar. |

Para reproducir el análisis (requiere Docker):

```bash
cd backend/ms-auth
docker run --rm -v "$PWD:/app" -w /app maven:3.9-eclipse-temurin-21 mvn -B verify \
  org.apache.maven.plugins:maven-pmd-plugin:3.26.0:pmd \
  org.apache.maven.plugins:maven-pmd-plugin:3.26.0:cpd \
  com.github.spotbugs:spotbugs-maven-plugin:4.8.6.6:spotbugs
# Reportes: target/pmd.xml, target/cpd.xml, target/spotbugsXml.xml, target/site/jacoco/index.html
```

### 3.2 Pruebas unitarias

JUnit 5 + Mockito. Los repositorios, el correo y el reloj se simulan; cada prueba verifica una regla de negocio.

**Resultado: 65 pruebas, 0 fallos, 0 errores · cobertura de líneas 97,3 % (502 de 516) · cobertura de ramas 88,5 %** (JaCoCo). El build se detiene si la cobertura baja del 60 %.

| Clase de prueba | Pruebas | Qué verifica |
|---|---:|---|
| `AuthServiceTest` | 17 | Registro de postulante pendiente con correo de verificación; consentimiento de voz obligatorio; el registro público no puede pedir otro rol; **bloqueo de 15 min al quinto intento fallido** y desbloqueo pasado el tiempo; cuentas pendientes o deshabilitadas no entran; el token lleva el rol de la cuenta; renovación de sesión; activación de invitación; cambio de clave temporal; reenviar verificación no revela si el correo existe |
| `SoporteTest` | 12 | Política de contraseñas (5 claves débiles rechazadas, una fuerte aceptada); enlaces inexistentes, usados o vencidos; solo se guarda el hash del enlace; administrador inicial solo si no hay ninguno; un fallo del servidor de correo no tumba el registro; cifrado de datos antiguos |
| `CifradorTest` | 9 | AES-256-GCM: cifra y descifra sin dejar el texto visible; el mismo texto produce valores distintos; detecta datos manipulados; con otra clave no se puede descifrar; el índice ciego del correo es determinista y no revela el correo |
| `AdminCuentasServiceTest` | 8 | Invitar reclutador o administrador con enlace de activación; reenviar invitación solo a pendientes; deshabilitar y reactivar; un administrador no se deshabilita a sí mismo ni a postulantes; filtros, paginación y resumen |
| `CuentaServiceTest` | 6 | Correo normalizado e índice ciego; correo repetido → 409; búsqueda por índice; rol activo |
| `JwtServiceTest` | 4 | El token lleva el rol; la sesión dura 60 minutos; un token vencido o firmado con otra clave se rechaza |

### 3.3 Pruebas de integración

**a) Integración de la capa web (automatizada, en cada build).** `SeguridadWebTest` usa `@WebMvcTest`: levanta los controladores reales con la configuración real de Spring Security, el filtro JWT y el manejador global de errores, y envía peticiones HTTP con MockMvc. Son 9 pruebas que verifican:

- login, registro y enlaces de verificación e invitación son públicos;
- sin token o con token falso → **401**;
- un postulante no entra a `/api/admin/**` → **403**;
- un token con clave temporal (`mcp = true`) solo permite cambiar la contraseña;
- datos inválidos devuelven **400** con la lista de campos; los errores del servicio conservan su código HTTP;
- el administrador gestiona cuentas y la sesión se renueva con un token válido.

**b) Integración de extremo a extremo (contra el sistema levantado con Docker).** Se ejecutó un flujo real a través de **gateway (HTTPS) → ms-auth → PostgreSQL → Mailpit**, con una cuenta de prueba nueva. Resultado del 17/12/2026:

| # | Paso | Resultado | Esperado |
|---:|---|:-:|:-:|
| 1 | `GET /api/auth/me` sin token | 401 | 401 |
| 2 | `POST /api/auth/register` (postulante nuevo) | 201 | 201 |
| 3 | `POST /api/auth/login` antes de verificar el correo | 403 | 403 |
| 4 | El correo de verificación llega a Mailpit con el enlace `/verificar?token=…` | sí | sí |
| 5 | `GET /api/auth/verify?token=…` con el token del correo | 200 | 200 |
| 6 | `GET /api/auth/verify` con un token inválido | 400 | 400 |
| 7 | `POST /api/auth/login` con contraseña incorrecta | 401 | 401 |
| 8 | `POST /api/auth/login` correcto | JWT emitido | JWT |
| 9 | Rol dentro del JWT | `POSTULANTE` | `POSTULANTE` |
| 10 | `GET /api/auth/me` con el token | 200 | 200 |
| 11 | `GET /api/admin/usuarios` como postulante (RBAC) | 403 | 403 |
| 12 | `POST /api/auth/refresh` (renovar la sesión) | 200 | 200 |
| 13 | `GET /api/auth/me` con el token alterado | 401 | 401 |
| 14 | Correos guardados en claro en `auth_db` | 0 de 8 (se guardan como `v1:…` cifrado) | 0 |

**14 de 14 pasos correctos.** Esto confirma que el gateway, la validación del JWT, el envío de correo, la persistencia y el cifrado funcionan juntos.

---

## 4. Microservicio 2 · ms-banco

**Responsabilidad:** el contenido de las entrevistas. Guarda los tipos de entrevista, el banco de preguntas con sus conceptos clave y el flujo de propuestas de los reclutadores con su moderación.

### 4.1 Modelo

| Entidad | Contenido |
|---|---|
| `tipo_entrevista` | Conductual (experiencias pasadas, método STAR), Situacional (casos hipotéticos), Técnica (conocimientos) |
| `pregunta` | Enunciado, tipo, nivel (básico, intermedio, avanzado), tiempo recomendado (por defecto 60–120 s), estado activa o inactiva |
| `concepto_clave` | Ideas que una buena respuesta debería mencionar (mínimo 3 por pregunta). Se usan para calcular el criterio de contenido |
| `propuesta_pregunta` | Pregunta propuesta por un reclutador, con justificación, estado y nota del administrador |

### 4.2 Cómo funciona

**Ciclo de una propuesta**

```
 Reclutador                      Administrador
 ──────────                      ─────────────
 propone ──▶ [en_revision] ──┬── aprueba ──▶ [aprobada] ──▶ se crea la pregunta activa en el banco
     ▲            │          │
     └── edita ───┘          └── rechaza (nota obligatoria) ──▶ [rechazada]
   (solo mientras está en revisión)
```

1. El **reclutador** propone una pregunta con enunciado, tipo, nivel, **al menos 3 conceptos clave** y una justificación.
2. Mientras está **en revisión** puede editarla. Después ya no (409).
3. El **administrador** la aprueba (se publica como pregunta activa del banco) o la rechaza con una **nota obligatoria** que el reclutador lee.
4. El administrador también crea, edita, activa y desactiva preguntas directamente.

**Cómo llega una pregunta al postulante**

- **Al azar por tipo:** ms-practica pide a ms-banco `GET /internal/preguntas/aleatoria?tipo=…` una pregunta activa del tipo elegido.
- **Por tema:** el postulante escribe un tema y ms-banco busca con `GET /api/banco/preguntas/sugeridas?q=…`. La búsqueda ignora tildes y palabras vacías, y ordena por relevancia (coincidencia en el enunciado 3 puntos, en un concepto 2, en el tipo 1). Devuelve hasta 8 resultados **sin los conceptos clave**, para que el postulante no vea "las respuestas".

### 4.3 Endpoints

| Método | Ruta | Rol |
|---|---|---|
| GET | `/api/banco/tipos` | cualquier usuario autenticado |
| GET | `/api/banco/preguntas/sugeridas?q=&tipo=` | POSTULANTE |
| GET · POST · PUT | `/api/banco/preguntas` · `/api/banco/preguntas/{id}` | ADMINISTRADOR |
| PATCH | `/api/banco/preguntas/{id}/activar` · `/desactivar` | ADMINISTRADOR |
| GET | `/api/banco/estadisticas` | ADMINISTRADOR |
| POST | `/api/banco/propuestas` | RECLUTADOR |
| PUT | `/api/banco/propuestas/{id}` | RECLUTADOR (autor, solo en revisión) |
| GET | `/api/banco/propuestas/mias?estado=` | RECLUTADOR |
| GET | `/api/banco/propuestas?estado=` · `/{id}` | ADMINISTRADOR |
| POST | `/api/banco/propuestas/{id}/aprobar` · `/rechazar` | ADMINISTRADOR |
| GET | `/internal/preguntas/aleatoria?tipo=` · `/internal/preguntas/{id}` | solo otros microservicios (`X-Internal-Key`) |

### 4.4 Evidencia de funcionamiento

Flujo real contra el sistema levantado (17/12/2026), con un reclutador, el administrador y un postulante de prueba:

| # | Paso | Resultado | Esperado |
|---:|---|:-:|:-:|
| 1 | `GET /api/banco/tipos` como postulante → Conductual, Situacional, Técnica | 200 | 200 |
| 2 | Propuesta con solo 2 conceptos clave | 400 | 400 |
| 3 | `POST /api/banco/propuestas` como reclutador → estado `en_revision` | 201 | 201 |
| 4 | Un postulante intenta proponer (RBAC) | 403 | 403 |
| 5 | Un reclutador intenta aprobar (RBAC) | 403 | 403 |
| 6 | Rechazar sin nota | 400 | 400 |
| 7 | `POST /api/banco/propuestas/{id}/aprobar` como administrador → estado `aprobada` | 200 | 200 |
| 8 | Editar una propuesta ya aprobada | 409 | 409 |
| 9 | `GET /api/banco/preguntas/sugeridas?q=versiones API` como postulante | 200 | 200 |
| 10 | La pregunta recién aprobada aparece en la búsqueda, sin conceptos clave | sí | sí |
| 11 | Un postulante intenta listar el banco completo (RBAC) | 403 | 403 |

**Pruebas automatizadas:** 23 pruebas JUnit 5 + Mockito + MockMvc (reglas de validación, servicios de preguntas y propuestas, búsqueda por tema y la matriz RBAC completa), cobertura de líneas del 99,1 % (JaCoCo).

---

## 5. Microservicio 3 · ms-practica

**Responsabilidad:** la sesión de práctica del postulante, de principio a fin. Coordina a ms-banco (la pregunta) y a ms-analisis (la evaluación), controla las reglas de uso y guarda el historial.

### 5.1 Cómo funciona

```
Postulante            ms-practica                    ms-banco          ms-analisis ──▶ Gemini
    │  POST /api/practicas  │                              │                  │
    │  {id_tipo, id_pregunta?}──▶ pide la pregunta ───────▶│                  │
    │                       │◀── enunciado, tiempos, conceptos                │
    │◀─ práctica "grabando" ┤   (descarta otros intentos sin enviar)          │
    │                       │                              │                  │
    │  POST …/{id}/audio    │                              │                  │
    │  (audio, duración) ──▶│ valida duración y cuota diaria                  │
    │                       │ guarda el audio temporalmente                   │
    │                       │──────── audio + conceptos + tiempos ───────────▶│ transcribe y calcula
    │                       │◀─────────────── puntaje y métricas ─────────────│
    │                       │ borra el audio                                  │
    │◀─ práctica "analizada"┤                                                 │
    │  GET …/{id}/reporte ─▶│ combina la práctica con el resultado del análisis
```

**Estados de una práctica**

| Estado | Significado |
|---|---|
| `grabando` | Se asignó una pregunta y se espera la respuesta. Si el postulante empieza otra práctica, este intento se descarta. |
| `pendiente` | El audio se recibió pero el análisis no terminó (por ejemplo, la IA no respondió). Una tarea periódica lo reintenta durante 24 h. |
| `analizada` | Ya tiene puntaje y reporte. |
| `fallida` | No se pudo analizar: la respuesta duró menos de 10 s o pasaron 24 h sin éxito. |

**Reglas que aplica**

| Regla | Comportamiento |
|---|---|
| Duración de la respuesta | Entre **10 y 180 s**. Con menos de 10 s la práctica queda `fallida` con un mensaje para repetirla; con más de 180 s se rechaza (422). |
| Cuota diaria | Hasta **10 análisis por día** por postulante, para controlar el costo de la IA. |
| Privacidad del audio | El audio se **borra** después del análisis o a las 24 h. Solo se conservan la transcripción y las métricas. |
| Propiedad | Un postulante solo ve y envía sus propias prácticas. |
| Pregunta elegida | Si el postulante eligió una pregunta por tema, debe ser del tipo indicado y estar activa (400 si no). |
| Progreso | El porcentaje de mejora se muestra cuando hay al menos 6 prácticas del mismo tipo. |

### 5.2 Endpoints

| Método | Ruta | Rol |
|---|---|---|
| POST | `/api/practicas` `{id_tipo, id_pregunta?}` | POSTULANTE |
| POST | `/api/practicas/{id}/audio` (multipart: `audio`, `duracion_seg`) | POSTULANTE (dueño) |
| POST | `/api/practicas/{id}/reintentar` | POSTULANTE (dueño) |
| GET | `/api/practicas?tipo=&desde=&hasta=&page=` (historial, 10 por página) | POSTULANTE |
| GET | `/api/practicas/progreso?tipo=` | POSTULANTE |
| GET | `/api/practicas/{id}` · `/api/practicas/{id}/reporte` | POSTULANTE (dueño) |
| GET | `/api/practicas/estadisticas` (agregadas, sin datos individuales) | ADMINISTRADOR |

### 5.3 Evidencia de funcionamiento

Continuación del mismo flujo real (17/12/2026), usando la pregunta que el administrador acababa de aprobar en ms-banco:

| # | Paso | Resultado | Esperado |
|---:|---|:-:|:-:|
| 12 | Iniciar práctica con una pregunta de otro tipo | 400 | 400 |
| 13 | Un reclutador intenta practicar (RBAC) | 403 | 403 |
| 14 | Respuesta de 5 s → la práctica queda `fallida` con el mensaje "La respuesta duró menos de 10 segundos y no se analizó" | 200, `fallida` | 200, `fallida` |
| 15 | `POST /api/practicas` con la pregunta elegida → estado `grabando` | 201 | 201 |
| 16 | `POST /api/practicas/{id}/audio` con un audio real de 75 s → estado `analizada` (2,8 s, transcripción con Gemini) | 200 | 200 |
| 17 | `GET /api/practicas/{id}/reporte` | 200 | 200 |
| 18 | Un reclutador intenta ver el reporte (RBAC) | 403 | 403 |
| 19 | `GET /api/practicas` (historial) | 200 | 200 |
| 20 | La práctica nueva es la primera del historial | sí | sí |
| 21 | `GET /api/practicas/progreso` | 200 | 200 |
| 22 | Reenviar audio a una práctica ya analizada | 409 | 409 |

**22 de 22 pasos correctos** entre ms-banco y ms-practica.

**El reporte obtenido muestra cómo se aplica la rúbrica.** El audio de prueba no respondía a la pregunta (era una frase corta), y el puntaje lo refleja:

| Criterio | Dato medido | Nota | Peso | Aporte |
|---|---|---:|---:|---:|
| Fluidez | 0 muletillas por minuto | 100 | 0,30 | 30 |
| Ritmo | 3,2 palabras por minuto (muy por debajo de 120) | 40 | 0,25 | 10 |
| Contenido | 0 de 4 conceptos (versionado, compatibilidad, deprecación, documentación) | 0 | 0,30 | 0 |
| Duración | 75 s, dentro del rango recomendado de 60–120 s | 100 | 0,15 | 15 |
| **Puntaje general** | | | | **55** |

**Pruebas automatizadas:** 35 pruebas pytest + TestClient (ciclo completo de la práctica, límites de duración, cuota diaria, reintentos, borrado del audio, propiedad, pregunta elegida y cálculo del progreso) sobre SQLite temporal y servicios simulados, con cobertura de líneas del 94,9 % (pytest-cov).

---

## 6. Cómo ejecutar el proyecto

Requisitos: Docker Desktop y Node.js 20 o superior.

```bash
# Backend (gateway, 4 microservicios, PostgreSQL, Mailpit y respaldos)
cd backend
cp .env.example .env      # cambiar JWT_SECRET, INTERNAL_API_KEY, DATA_ENCRYPTION_KEY, SSL_KEYSTORE_PASSWORD
docker compose up --build # construye las imágenes y ejecuta todas las pruebas

# Frontend
cd ../frontend
npm install
npm run dev               # http://localhost:5173 (reenvía /api al gateway https://localhost:8443)
```

| Dirección | Qué es |
|---|---|
| http://localhost:5173 | Aplicación web |
| https://localhost:8443 | API (gateway). El certificado de desarrollo es autofirmado: el navegador pide aceptarlo una vez |
| http://localhost:8025 | Mailpit: bandeja donde llegan los correos de verificación e invitación |

En el primer arranque se crean la cuenta inicial de administrador (`ADMIN_EMAIL` y `ADMIN_PASSWORD` del `.env`, que pide cambiar la contraseña al entrar), los 3 tipos de entrevista, un banco base de preguntas y el catálogo de muletillas.

**Transcripción con IA:** por defecto `TRANSCRIPCION_PROVIDER=mock` (sin costo, para desarrollo). Para usar Gemini, en el `.env` poner `TRANSCRIPCION_PROVIDER=gemini`, la clave de Google AI Studio en `TRANSCRIPCION_API_KEY` y el modelo en `TRANSCRIPCION_MODEL`.

### Despliegue en un servidor (máquina virtual Ubuntu)

En el servidor no se usa `npm run dev`: el servicio `frontend` del `docker-compose.yml` compila la aplicación y la sirve con **Nginx por HTTPS** (el navegador solo permite el micrófono en HTTPS), y reenvía `/api` al gateway por la red interna de Docker. Todo se levanta con un solo comando y se reinicia solo si el servidor se reinicia.

```bash
git clone https://github.com/Javi3103/ProyectoConstru.git interviewai
cd interviewai/backend
cp .env.example .env
# En .env: claves nuevas (openssl rand), PUBLIC_HOST=<IP del servidor> y FRONTEND_URL=https://<IP del servidor>
docker compose up -d --build
```

| Dirección | Qué es |
|---|---|
| https://IP-del-servidor | Aplicación web (`http://` redirige a `https://`). El certificado es autofirmado: el navegador pide aceptarlo una vez |
| http://IP-del-servidor:8025 | Mailpit (correos de verificación, invitación y recuperación de contraseña) |

Si algún puerto ya está ocupado por otro proyecto, cámbialo en el `.env` (`FRONTEND_HTTPS_PORT`, `FRONTEND_HTTP_PORT`, `GATEWAY_HTTPS_PORT`, `GATEWAY_HTTP_PORT`, `MAILPIT_PORT`, `POSTGRES_PORT`). La base de datos solo se publica en `127.0.0.1` del servidor.

La documentación técnica completa del backend (matriz de permisos, endpoints de ms-auth y ms-analisis, cifrado, respaldos y reglas de negocio) está en [backend/README.md](backend/README.md).
