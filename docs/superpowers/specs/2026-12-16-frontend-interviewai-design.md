# Frontend InterviewAI — diseño

## Intención
Interfaz web del simulador de entrevistas InterviewAI que consume el backend existente (gateway `https://localhost:8443`) y cubre los tres roles, para demostrar el proyecto completo de Construcción y Evolución del Software.

## Objetivos
- Flujos públicos: login, registro (consentimiento de voz), verificación de correo (`/verificar?token=`), activación de invitación (`/activar?token=`), cambio de contraseña obligatorio (`mcp`/`debeCambiarPassword`).
- POSTULANTE: panel con progreso y % de mejora (RN-10), nueva práctica (tipo, nerviosismo, pregunta, grabación 10–180 s con MediaRecorder, envío multipart), reporte (puntaje, rúbrica 30/25/30/15, transcripción con muletillas resaltadas, conceptos, recomendaciones), historial filtrable con reintento.
- RECLUTADOR: proponer preguntas (≥3 conceptos, justificación), ver y editar las propias en revisión.
- ADMINISTRADOR: resumen y estadísticas, usuarios (invitar reclutador/administrador, reenviar invitación, deshabilitar/reactivar), banco de preguntas (CRUD, activar/desactivar), moderación de propuestas (rechazo con nota obligatoria), catálogo de muletillas.
- Transversal: rutas protegidas por rol, renovación automática del JWT con actividad (RNF-03), cierre de sesión por inactividad de 60 min, errores `{error,status}` visibles, estados de carga/vacío, responsive.

## No objetivos
- No se modifica el backend. Sin pruebas e2e; verificación manual en navegador más `tsc`/`build`.

## Restricciones
- Puerto 5173 (CORS del gateway y enlaces de los correos).
- Certificado autofirmado: la pantalla de login indica aceptar `https://localhost:8443` una vez.
- 60 req/min por IP: sin polling agresivo.

## Enfoques
1. **React + TS + Vite + Tailwind (elegido)**: puerto 5173 nativo, tipado contra los DTOs, rápido de construir.
2. Next.js: SSR innecesario para una SPA detrás de JWT; más peso.
3. HTML/JS sin framework: demasiadas pantallas y estado de sesión para mantenerlo ordenado.

## Decisiones (de Claude)
- React Router, fetch propio con token en memoria + `sessionStorage`, Recharts para el progreso, lucide-react para íconos.
- `VITE_API_URL` configurable (por defecto `https://localhost:8443`).
- Estilo definido con las skills ui-ux-pro-max / frontend-design. Se descartó el "Dark OLED + verde" sugerido por ui-ux-pro-max por ser un cliché genérico.
  - Color: tinta `#1B2A41` (texto, barra lateral), lienzo `#EEF1F5`, superficie `#FFFFFF`, primario petróleo `#0E7C7B`, resaltador ámbar `#F2C14E` (muletillas), peligro `#B83A2B`, éxito `#2E7D4F`.
  - Tipografía: Schibsted Grotesk (títulos) + Public Sans (texto), números tabulares.
  - Layout: barra lateral de tinta en escritorio, barra superior con menú en móvil; contenido alineado a la izquierda, ancho máx. ~1120 px.
  - Momento memorable: anillo de grabación con temporizador y la transcripción con muletillas resaltadas como con marcador. Todo lo demás sobrio.
- Ubicación: `frontend/` en la raíz del repositorio.
