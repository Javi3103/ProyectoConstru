"""Carga datos de prueba en InterviewAI usando la API (así se aplican el cifrado, las reglas y el RBAC reales).

Crea postulantes, reclutadores, propuestas y prácticas analizadas con el proveedor de transcripción `mock`.
Después reparte las fechas de las prácticas en las últimas semanas para que el progreso tenga historia.

Uso (con el backend levantado y desde la carpeta backend):
    python db/seed/datos_prueba.py

Requisitos: TRANSCRIPCION_PROVIDER=mock, Mailpit publicado en MAILPIT_URL y Docker Compose disponible.
Las contraseñas de abajo son SOLO de prueba para el entorno local.
"""
from __future__ import annotations

import io
import math
import os
import random
import re
import subprocess
import sys
import time
import wave
from datetime import datetime, timedelta, timezone
from pathlib import Path

import requests
import urllib3

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)  # certificado autofirmado de desarrollo

API = os.environ.get("API_URL", "https://localhost:8443")
MAILPIT = os.environ.get("MAILPIT_URL", "http://localhost:8026")
BACKEND = Path(__file__).resolve().parents[2]

# ------------------------------------------------------------------ credenciales de prueba
ADMIN_PASSWORD_PRUEBA = "AdminPrueba#2026"   # reemplaza la contraseña temporal del administrador inicial (RF-19)
PASSWORD_PRUEBA = "Prueba#2026"              # para todos los postulantes y reclutadores de prueba

POSTULANTES = [
    {"nombres": "Ana", "apellidos": "Pérez Logroño", "correo": "ana.perez@interviewai.test", "telefono": "0991234567"},
    {"nombres": "Carlos", "apellidos": "Andrade Ruiz", "correo": "carlos.andrade@interviewai.test", "telefono": "0987654321"},
    {"nombres": "Valeria", "apellidos": "Mena Torres", "correo": "valeria.mena@interviewai.test", "telefono": None},
]
RECLUTADORES = [
    {"nombres": "Luis", "apellidos": "Mora Salazar", "correo": "luis.mora@interviewai.test", "empresa": "Andes Software", "telefono": "0998877665"},
    {"nombres": "Daniela", "apellidos": "Vega Cárdenas", "correo": "daniela.vega@interviewai.test", "empresa": "Pacífico Tech", "telefono": None},
]

PROPUESTAS = [
    # (reclutador, tipo, nivel, enunciado, conceptos, justificación, decisión)
    (0, "Técnica", "intermedio", "¿Qué es la integración continua y cómo la aplicarías en un proyecto?",
     ["pipeline", "pruebas automatizadas", "build", "repositorio"],
     "Es una práctica que esperamos de cualquier desarrollador junior en nuestros equipos.", "aprobar"),
    (0, "Técnica", "basico", "¿Para qué sirve Git?",
     ["commits", "ramas", "historial"],
     "Pregunta rápida para validar lo básico.", "rechazar"),
    (1, "Conductual", "intermedio", "Cuéntame de una vez en la que tuviste que aprender una tecnología nueva en poco tiempo.",
     ["situacion", "aprendizaje", "plazo", "resultado"],
     "Medimos adaptabilidad, que es clave en proyectos con clientes nuevos.", None),
    (1, "Situacional", "avanzado", "Tu servicio en producción empieza a responder lento en horas pico. ¿Qué haces?",
     ["monitoreo", "logs", "cuello de botella", "escalar", "comunicar"],
     "Evalúa criterio técnico y comunicación bajo presión.", None),
    (0, "Situacional", "basico", "Un compañero no entrega su parte a tiempo y afecta tu trabajo. ¿Cómo lo manejas?",
     ["conversar", "empatia", "acuerdo"],
     "Situación frecuente en equipos de practicantes.", None),
]
NOTA_RECHAZO = "La pregunta es muy corta y fácil de responder con una sola frase. Pide un caso práctico, por ejemplo cómo resolver un conflicto de merge."

# ------------------------------------------------------------------ prácticas
# (postulante, tipo, calidad 0..1, nervios antes, nervios después, días atrás)
PRACTICAS = [
    (0, "Técnica", 0.10, 5, 4, 24), (0, "Técnica", 0.25, 4, 4, 21), (0, "Conductual", 0.35, 4, 3, 19),
    (0, "Técnica", 0.40, 4, 3, 16), (0, "Técnica", 0.55, 3, 3, 13), (0, "Conductual", 0.60, 3, 2, 10),
    (0, "Técnica", 0.70, 3, 2, 7), (0, "Técnica", 0.85, 2, 2, 4), (0, "Técnica", 0.95, 2, 1, 1),
    (1, "Situacional", 0.30, 4, 4, 12), (1, "Situacional", 0.50, 4, 3, 8), (1, "Técnica", 0.45, 3, 3, 5),
    (1, "Situacional", 0.75, 3, 2, 2),
    (2, "Conductual", 0.55, 3, 3, 3),
]

MULETILLAS = ["eh", "o sea", "este", "pues", "ehm"]
RELLENO = ("en mi experiencia trabajé con el equipo para resolver el problema de forma ordenada y clara "
           "revisando cada paso con calma y documentando lo que hicimos para que todos lo entendieran").split()


# ------------------------------------------------------------------ HTTP con límite de 60 peticiones/min
class Api:
    def __init__(self) -> None:
        self.s = requests.Session()
        self.s.verify = False
        self.ultimo = 0.0

    def llamar(self, metodo: str, ruta: str, token: str | None = None, **kw) -> requests.Response:
        for _ in range(6):
            espera = 1.05 - (time.monotonic() - self.ultimo)   # RNF-06: 60 req/min por IP
            if espera > 0:
                time.sleep(espera)
            self.ultimo = time.monotonic()
            h = kw.pop("headers", {})
            if token:
                h["Authorization"] = f"Bearer {token}"
            r = self.s.request(metodo, API + ruta, headers=h, timeout=120, **kw)
            if r.status_code != 429 or "análisis por día" in r.text:
                return r
            print("  límite de peticiones alcanzado, espero 20 s…")
            time.sleep(20)
        return r

    def ok(self, metodo: str, ruta: str, token: str | None = None, esperado=(200, 201), **kw):
        r = self.llamar(metodo, ruta, token, **kw)
        if r.status_code not in esperado:
            raise SystemExit(f"{metodo} {ruta} -> {r.status_code}: {r.text[:300]}")
        return r.json() if r.content else None


api = Api()


def enlace_de_correo(correo: str, ruta: str) -> str:
    """Busca en Mailpit el último correo enviado a `correo` y devuelve el token del enlace `/ruta?token=`."""
    for _ in range(20):
        r = requests.get(f"{MAILPIT}/api/v1/search", params={"query": f'to:"{correo}"'}, timeout=10).json()
        for m in r.get("messages", []):
            texto = requests.get(f"{MAILPIT}/api/v1/message/{m['ID']}", timeout=10).json().get("Text", "")
            hallado = re.search(rf"/{ruta}\?token=([\w\-]+)", texto)
            if hallado:
                return hallado.group(1)
        time.sleep(1)
    raise SystemExit(f"No llegó a Mailpit el correo para {correo}")


def login(correo: str, password: str) -> dict | None:
    r = api.llamar("POST", "/api/auth/login", json={"correo": correo, "password": password})
    return r.json() if r.status_code == 200 else None


def silencio_wav(segundos: int) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(8000)
        w.writeframes(b"\x00\x00" * 8000 * segundos)
    return buf.getvalue()


def respuesta_simulada(conceptos: list[str], calidad: float, duracion: int, rnd: random.Random) -> str:
    """Texto que el transcriptor mock devolverá: más calidad = menos muletillas, más conceptos y mejor ritmo."""
    ppm = 95 + calidad * 45                                   # de ~95 a ~140 palabras por minuto
    total = max(25, int(ppm * duracion / 60))
    usados = conceptos[: max(1, math.ceil(len(conceptos) * (0.25 + 0.75 * calidad)))]
    n_mul = round((1 - calidad) * 7 * duracion / 60)          # de ~7 a 0 muletillas por minuto
    palabras: list[str] = []
    for c in usados:
        palabras += ["usaría", *c.split(), "porque", "ayuda", "al", "objetivo"]
    while len(palabras) < total:
        palabras.append(RELLENO[len(palabras) % len(RELLENO)])
    for _ in range(n_mul):
        palabras.insert(rnd.randrange(len(palabras)), rnd.choice(MULETILLAS) + ",")
    texto = " ".join(palabras[:total + n_mul])
    return texto[0].upper() + texto[1:] + "."


def sql(db: str, sentencia: str) -> None:
    env = os.environ.copy()
    usuario = env.get("DB_USER") or leer_env().get("DB_USER", "interviewai")
    subprocess.run(["docker", "compose", "exec", "-T", "postgres", "psql", "-U", usuario, "-d", db, "-v", "ON_ERROR_STOP=1", "-qc", sentencia],
                   cwd=BACKEND, check=True)


def leer_env() -> dict[str, str]:
    datos = {}
    for linea in (BACKEND / ".env").read_text(encoding="utf-8").splitlines():
        if "=" in linea and not linea.lstrip().startswith("#"):
            k, v = linea.split("=", 1)
            datos[k.strip()] = v.strip()
    return datos


# ------------------------------------------------------------------ pasos
def token_admin() -> str:
    env = leer_env()
    correo = env["ADMIN_EMAIL"]
    r = login(correo, env["ADMIN_PASSWORD"])
    if r and r["usuario"]["debeCambiarPassword"]:
        print("· Administrador: cambio la contraseña temporal por la de prueba")
        r = api.ok("POST", "/api/auth/change-password", r["token"],
                   json={"passwordActual": env["ADMIN_PASSWORD"], "passwordNueva": ADMIN_PASSWORD_PRUEBA})
        return r["token"]
    if r:
        return r["token"]
    r = login(correo, ADMIN_PASSWORD_PRUEBA)
    if not r:
        raise SystemExit("No pude entrar como administrador: su contraseña ya no es la temporal ni la de prueba.")
    return r["token"]


def crear_postulantes() -> list[str]:
    tokens = []
    for p in POSTULANTES:
        r = login(p["correo"], PASSWORD_PRUEBA)
        if not r:
            print(f"· Postulante {p['correo']}: registro y verificación")
            api.ok("POST", "/api/auth/register", json={**p, "password": PASSWORD_PRUEBA, "consentimientoVoz": True})
            api.ok("GET", "/api/auth/verify", params={"token": enlace_de_correo(p["correo"], "verificar")})
            r = login(p["correo"], PASSWORD_PRUEBA)
        else:
            print(f"· Postulante {p['correo']}: ya existía")
        tokens.append(r["token"])
    return tokens


def crear_reclutadores(admin: str) -> list[str]:
    tokens = []
    for rc in RECLUTADORES:
        r = login(rc["correo"], PASSWORD_PRUEBA)
        if not r:
            print(f"· Reclutador {rc['correo']}: invitación y activación")
            api.ok("POST", "/api/admin/reclutadores", admin, json=rc)
            r = api.ok("POST", "/api/auth/activate",
                       json={"token": enlace_de_correo(rc["correo"], "activar"), "password": PASSWORD_PRUEBA})
        else:
            print(f"· Reclutador {rc['correo']}: ya existía")
        tokens.append(r["token"])
    return tokens


def crear_propuestas(admin: str, reclutadores: list[str], tipos: dict[str, str]) -> None:
    ya = {p["enunciado"] for t in reclutadores for p in api.ok("GET", "/api/banco/propuestas/mias", t, params={"size": 100})["content"]}
    for rec, tipo, nivel, enunciado, conceptos, just, decision in PROPUESTAS:
        if enunciado in ya:
            continue
        p = api.ok("POST", "/api/banco/propuestas", reclutadores[rec],
                   json={"idTipo": tipos[tipo], "enunciado": enunciado, "nivel": nivel, "conceptos": conceptos, "justificacion": just})
        if decision == "aprobar":
            api.ok("POST", f"/api/banco/propuestas/{p['id']}/aprobar", admin)
        elif decision == "rechazar":
            api.ok("POST", f"/api/banco/propuestas/{p['id']}/rechazar", admin, json={"nota": NOTA_RECHAZO})
    print(f"· Propuestas: {len(PROPUESTAS)} (1 aprobada, 1 rechazada, el resto en revisión)")


def crear_practicas(admin: str, postulantes: list[str], tipos: dict[str, str]) -> None:
    conceptos = {q["enunciado"]: q["conceptos"]
                 for q in api.ok("GET", "/api/banco/preguntas", admin, params={"size": 100})["content"]}
    rnd = random.Random(2026)
    ahora = datetime.now(timezone.utc)
    for i, token in enumerate(postulantes):
        if api.ok("GET", "/api/practicas", token)["totalElements"] > 0:
            print(f"· Prácticas de {POSTULANTES[i]['correo']}: ya tenía, no agrego")
            continue
        fechas: list[tuple[str, datetime]] = []
        for (quien, tipo, calidad, antes, despues, dias) in [x for x in PRACTICAS if x[0] == i]:
            p = api.ok("POST", "/api/practicas", token, json={"id_tipo": tipos[tipo], "nerviosismo_antes": antes})
            q = conceptos.get(p["enunciado_pregunta"], [])
            duracion = rnd.randint(p["tiempo_recomendado"]["min_seg"], p["tiempo_recomendado"]["max_seg"])
            texto = respuesta_simulada(q, calidad, duracion, rnd)
            r = api.ok("POST", f"/api/practicas/{p['id_practica']}/audio", token,
                       files={"audio": ("respuesta.wav", silencio_wav(duracion), "audio/wav")},
                       data={"duracion_seg": str(duracion), "texto_simulado": texto})
            api.ok("PATCH", f"/api/practicas/{p['id_practica']}/nerviosismo", token, json={"nerviosismo_despues": despues})
            print(f"  {tipo:<11} {r['estado']:<10} puntaje {r['puntaje_general']}")
            fechas.append((p["id_practica"], ahora - timedelta(days=dias, hours=rnd.randint(0, 8))))

        if i == 2:  # un caso pendiente (transcripción vacía, RN-04) y uno sin enviar, para ver esos estados
            p = api.ok("POST", "/api/practicas", token, json={"id_tipo": tipos["Técnica"]})
            api.ok("POST", f"/api/practicas/{p['id_practica']}/audio", token,
                   files={"audio": ("respuesta.wav", silencio_wav(40), "audio/wav")}, data={"duracion_seg": "40", "texto_simulado": " "})
            fechas.append((p["id_practica"], ahora - timedelta(hours=2)))
            api.ok("POST", "/api/practicas", token, json={"id_tipo": tipos["Situacional"]})
            print("  + 1 pendiente de análisis y 1 sin enviar")

        # Reparte las fechas hacia atrás para que el progreso muestre una evolución
        for id_practica, f in fechas:
            iso = f.isoformat()
            sql("practica_db", f"UPDATE practica SET fecha_inicio='{iso}', fecha_envio_analisis='{iso}', "
                               f"fecha_analisis=CASE WHEN fecha_analisis IS NULL THEN NULL ELSE '{iso}'::timestamptz + interval '1 minute' END "
                               f"WHERE id_practica='{id_practica}'")
            sql("analisis_db", f"UPDATE resultado_analisis SET fecha_analisis='{iso}'::timestamptz + interval '1 minute' WHERE id_practica='{id_practica}'")


def main() -> None:
    print(f"API: {API} · Mailpit: {MAILPIT}")
    admin = token_admin()
    tipos = {t["nombre"]: t["id"] for t in api.ok("GET", "/api/banco/tipos", admin)}
    postulantes = crear_postulantes()
    reclutadores = crear_reclutadores(admin)
    crear_propuestas(admin, reclutadores, tipos)
    crear_practicas(admin, postulantes, tipos)
    print("Listo.")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
