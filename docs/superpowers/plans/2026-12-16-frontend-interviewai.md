# Frontend InterviewAI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** SPA React que cubre los flujos de postulante, reclutador y administrador sobre el gateway de InterviewAI.

**Architecture:** Vite + React Router. Un cliente `api()` único añade el JWT, parsea `{error,status}` y dispara la renovación con actividad. `AuthContext` guarda token y usuario; `RequireRole` protege las rutas. Las páginas viven en carpetas por rol.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router 7, Recharts, lucide-react, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-frontend-interviewai-design.md`

## Global Constraints
- Puerto 5173; `VITE_API_URL` por defecto `https://localhost:8443`.
- Rutas públicas fijadas por los correos: `/verificar?token=`, `/activar?token=`.
- Grabación de 10 a 180 s; cuota de 10 análisis por día; 60 req/min (sin polling).
- Paleta y tipografía del spec; textos en español, en sentence case, sin emojis como íconos.

## Review Focus
- Token vencido o 401 en cualquier llamada → se cierra la sesión y se va a `/login` con un mensaje.
- `debeCambiarPassword=true` → solo se accede a `/cambiar-password`.
- Grabación menor de 10 s → el botón de enviar queda deshabilitado; a los 180 s se detiene sola.
- Navegador sin permiso de micrófono → mensaje claro, sin pantalla rota.
- Práctica `pendiente_analisis` o `fallida` → el reporte muestra el estado y el botón de reintentar en lugar de un error 409.

---

### Task 1: Base del proyecto, cliente API y sesión
**Files:** `frontend/` (vite, tailwind, index.css con tokens), `src/lib/api.ts`, `src/lib/jwt.ts`, `src/lib/format.ts`, `src/auth/AuthContext.tsx`, `src/types.ts`, tests `src/lib/*.test.ts`
**Produces:** `api<T>(path, {method, body, form, query}) : Promise<T>`, `ApiError{status,message,campos}`, `decodeJwt(token)`, `useAuth(): {user, token, login(resp), logout(msg?), setSession(resp)}`, `fmtFecha`, `fmtDuracion(seg)`, `etiquetaEstado(estado)`.
- [ ] Tests: ApiError con cuerpo `{error,status}`; decodeJwt devuelve `rol` y `mcp`; fmtDuracion(95) == "1:35".
- [ ] Implementar y ejecutar `npx vitest run` → PASS. Commit.

### Task 2: Shell, rutas y páginas públicas
**Files:** `src/App.tsx`, `src/components/{Shell,ui}.tsx`, `src/pages/public/{Login,Registro,Verificar,Activar,CambiarPassword}.tsx`
- [ ] RequireRole redirige según rol y `debeCambiarPassword`. Build (`npm run build`) → OK. Commit.

### Task 3: Postulante
**Files:** `src/pages/postulante/{Panel,NuevaPractica,Grabadora,Reporte,Historial}.tsx`, `src/lib/useRecorder.ts`
- [ ] Grabación con MediaRecorder, límites 10–180 s, envío multipart (`audio`, `duracion_seg`, `texto_simulado` opcional). Reporte con segmentos resaltados. Build OK. Commit.

### Task 4: Reclutador y administrador
**Files:** `src/pages/reclutador/Propuestas.tsx`, `src/pages/admin/{Resumen,Usuarios,Banco,Moderacion,Muletillas}.tsx`, `src/components/PreguntaForm.tsx`
- [ ] Rechazo con nota obligatoria; conceptos ≥ 3. Build OK. Commit.

### Task 5: Verificación en navegador
- [ ] Levantar `npm run dev`, recorrer login y las pantallas principales contra el backend (o sin él, revisando estados de error). Corregir y hacer commit.
