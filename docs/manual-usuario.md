# Manual de usuario — InterviewAI

**InterviewAI** es un simulador de entrevistas laborales. El postulante responde en voz alta una pregunta de entrevista y la aplicación evalúa su respuesta: qué dijo (conceptos clave), cómo lo dijo (muletillas y velocidad) y cuánto tardó.

Hay tres roles. Cada uno ve solo su propio menú:

| Rol | Qué hace | Cómo obtiene su cuenta |
|---|---|---|
| **Postulante** | Practica entrevistas y revisa su progreso | Se registra solo, desde la página de inicio |
| **Reclutador** | Propone preguntas para el banco | Un administrador lo invita por correo |
| **Administrador** | Gestiona preguntas, cuentas, propuestas y muletillas | Cuenta inicial creada en la instalación, o invitación de otro administrador |

**Requisitos:** un navegador actualizado (Chrome, Edge o Firefox) y un micrófono para practicar. La aplicación funciona en computadora, tablet y celular.

---

## 1. Acceso a la cuenta (todos los roles)

### Registrarse (solo postulantes)
1. En la página de inicio pulsa **Crear cuenta**.
2. Escribe tus nombres, apellidos, correo y una contraseña de **al menos 8 caracteres**. El ícono del ojo muestra u oculta la contraseña.
3. Marca la casilla de **tratamiento de datos de voz**. Es obligatoria, porque la aplicación procesa tu audio.
4. Pulsa **Crear cuenta**. Recibirás un correo de verificación.
5. Abre el correo y pulsa el enlace. **El enlace dura 24 horas.** Si no lo ves, revisa la carpeta de *spam*.

> Mientras no verifiques el correo, no podrás iniciar sesión.

### Activar una cuenta invitada (reclutadores y administradores)
1. El administrador te invita y recibes un correo de **InterviewAI**.
2. Pulsa el enlace y define tu contraseña. **La invitación dura 48 horas.** Si vence, pide al administrador que te la reenvíe.

### Iniciar sesión
1. Pulsa **Iniciar sesión** y escribe tu correo y contraseña.
2. La aplicación te lleva al panel de tu rol. El rol lo define tu cuenta: no se elige al entrar.

### Olvidé mi contraseña
1. En la pantalla de inicio de sesión pulsa **¿Olvidaste tu contraseña?**
2. Escribe tu correo. Te llegará un enlace para crear una contraseña nueva. **El enlace dura 30 minutos.**

### Cambiar la contraseña temporal
La primera vez que entras con una contraseña temporal, la aplicación te pide cambiarla antes de continuar.

### Cierre de sesión
- Para salir, usa el botón de la esquina del menú lateral.
- La sesión se cierra sola tras **60 minutos sin actividad**. Mientras uses la aplicación, se mantiene abierta.

---

## 2. Postulante

### Panel
Muestra tu puntaje promedio, tu velocidad al hablar, la tendencia de tus muletillas y tus prácticas recientes. Pulsa **+ Iniciar práctica** para empezar.

### Hacer una práctica
1. Entra en **Simulador**.
2. Elige cómo obtener la pregunta:
   - **Por tipo de entrevista**: *Técnica*, *Conductual* o *Situacional*. Recibes una pregunta al azar; si no te convence, pulsa **Darme otra pregunta**.
   - **Por tema**: escribe lo que quieres estudiar (por ejemplo, "bases de datos") y elige una de las preguntas encontradas.
3. Lee la pregunta y el **tiempo recomendado** (por ejemplo, de 60 a 120 segundos).
4. Pulsa el **botón del micrófono** y acepta el permiso. Habla con claridad.
5. Vuelve a pulsar el botón para detener. Puedes escuchar tu grabación o pulsar **Descartar y regrabar**.
6. Pulsa **Finalizar y ver evaluación**. En unos segundos verás tu reporte.

> ¿No tienes micrófono? Abre **Sube un archivo de audio** y elige un archivo (mp3, wav o webm).

**Reglas de las prácticas**
- La grabación debe durar **entre 10 segundos y 3 minutos**.
- Puedes enviar **hasta 10 respuestas al día**. Pedir o cambiar preguntas no cuenta.
- Si la evaluación falla, la práctica queda **"Pendiente de análisis"** y puedes reintentarla durante **24 horas** desde su reporte.
- Tu audio se usa solo para obtener la transcripción y **se borra** al terminar la evaluación, o a las 24 horas como máximo.

### Leer el reporte
El puntaje va de **0 a 100** y combina cuatro notas:

| Parte | Peso | Qué mide |
|---|---|---|
| Contenido | 30 % | Porcentaje de conceptos clave que mencionaste |
| Fluidez | 30 % | Muletillas por minuto ("eh", "este", "o sea", "bueno"…). Mientras menos, mejor |
| Ritmo | 25 % | Palabras por minuto. Lo ideal es **entre 120 y 160** |
| Duración | 15 % | Si respetaste el tiempo recomendado |

El reporte también muestra tu **transcripción con las muletillas marcadas**, los **conceptos que mencionaste y los que te faltaron**, y **recomendaciones** para mejorar.

### Historial y evolución
- **Historial** lista todas tus prácticas. Puedes filtrarlas por categoría y estado y abrir cualquier reporte.
- La **gráfica de evolución** muestra tu puntaje (línea verde) y tus muletillas por minuto (línea roja punteada) a lo largo del tiempo. Si la verde sube y la roja baja, estás mejorando.
- Debajo de la gráfica verás la reducción de muletillas, el ritmo promedio y la mejora de puntaje.

En **Ayuda** del menú tienes la explicación completa de cada número.

---

## 3. Reclutador

### Proponer una pregunta
1. Entra en **Proponer pregunta**.
2. Completa el formulario:
   - **Enunciado**: una sola pregunta, escrita como la harías en una entrevista real.
   - **Categoría**: Técnica, Conductual o Situacional.
   - **Nivel**: básico, intermedio o avanzado.
   - **Conceptos clave**: **al menos 3**, separados por comas. Usa palabras cortas que alguien diría hablando (por ejemplo: *rama, merge, conflicto, commit*).
   - **Justificación**: por qué se pregunta en tus procesos de selección.
3. Pulsa **Enviar**. La propuesta queda **En revisión**.

### Seguir tus propuestas
En **Mis propuestas** verás el estado de cada una:

| Estado | Qué significa |
|---|---|
| **En revisión** | El administrador aún no la revisa. Es el único momento en que puedes **editarla** |
| **Aprobada** | Ya está en el banco oficial y los postulantes pueden practicarla |
| **Rechazada** | Lee la observación del administrador y envía una propuesta nueva con los cambios |

**Consejos para que se apruebe:** que se responda hablando entre 1 y 2 minutos, que pida un caso o una explicación (no un dato suelto), y que no exista ya en el banco. Encontrarás más ejemplos en **Ayuda** del menú.

---

## 4. Administrador

> La primera cuenta de administrador se crea durante la instalación con una **contraseña temporal**. El primer ingreso exige cambiarla.

### Banco de preguntas
En **Preguntas** puedes:
- **Buscar y filtrar** por tipo, nivel y estado.
- **Crear** una pregunta con enunciado, categoría, nivel, al menos 3 conceptos clave y un tiempo recomendado entre 10 y 180 segundos (el mínimo no puede superar al máximo).
- **Editar** una pregunta existente.
- **Retirar** una pregunta para que deje de presentarse a los postulantes, sin borrar el historial de quienes la respondieron, y **Reactivar** cuando quieras.

El banco base trae **60 preguntas, 20 por tipo**.

### Solicitudes (propuestas de reclutadores)
1. En **Solicitudes** aparecen las propuestas pendientes, con su justificación y sus conceptos clave.
2. Pulsa **Aprobar para el banco** para publicarla, o **Rechazar con nota**. **La nota es obligatoria al rechazar**: el reclutador la verá.

### Cuentas
- Filtra los usuarios por rol (postulantes, reclutadores, administradores) y por estado.
- **+ Invitar reclutador**: escribe nombres, correo y empresa. El reclutador recibe un correo para activar su cuenta. También puedes invitar a otro **administrador**.
- **Reenviar correo** a una invitación o verificación pendiente.
- **Suspender** el acceso de una cuenta, y reactivarla después.

### Muletillas
En **Muletillas** está la lista de palabras de relleno que detecta el análisis:
- Agrega una nueva con **Nueva muletilla**.
- Pulsa una muletilla para **activarla o desactivarla**. Las tachadas no se detectan.

---

## 5. Preguntas frecuentes

**No me llega el correo de verificación.** Revisa *spam* o *promociones*. Desde la pantalla "Revisa tu correo" pulsa **Reenviar enlace de confirmación**.

**Dice "Demasiadas peticiones".** Por seguridad, la aplicación limita las peticiones por minuto. Espera un minuto y vuelve a intentarlo.

**El navegador no me deja grabar.** Revisa que diste permiso al micrófono (ícono del candado junto a la dirección) y que ninguna otra aplicación lo esté usando.

**Mi práctica quedó "Pendiente de análisis".** Ábrela desde el historial y pulsa **Reintentar análisis**. Tienes 24 horas.

**Llegué al límite de 10 envíos.** El límite se reinicia al día siguiente.
