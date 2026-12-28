"""Prueba de rendimiento RNF-01: el reporte debe estar listo en 30 s o menos en al menos 18 de 20 envíos.

Hace N prácticas completas a través del gateway (iniciar práctica -> enviar audio) y mide cuánto tarda
el envío del audio, que responde cuando el análisis terminó. Solo usa la biblioteca estándar de Python.

Cada postulante puede enviar 10 respuestas al día, así que para 20 envíos hacen falta 2 cuentas.

Uso:
    python scripts/rnf01_rendimiento.py --audio respuesta.wav --cuenta postulante1@correo.com --cuenta postulante2@correo.com

La contraseña de cada cuenta se pide por teclado (no queda en el historial de la terminal).
Usa un audio de prueba, no la voz de una persona real sin su permiso.
"""
from __future__ import annotations

import argparse
import getpass
import json
import mimetypes
import ssl
import statistics
import sys
import time
import urllib.error
import urllib.request
import uuid
import wave
from pathlib import Path

LIMITE_SEG = 30.0


def contexto_ssl(verificar: bool) -> ssl.SSLContext:
    if verificar:
        return ssl.create_default_context()
    ctx = ssl.create_default_context()
    ctx.check_hostname = False          # certificado autofirmado del entorno local
    ctx.verify_mode = ssl.CERT_NONE
    return ctx


class Cliente:
    def __init__(self, base: str, ctx: ssl.SSLContext):
        self.base = base.rstrip("/")
        self.ctx = ctx
        self.token: str | None = None

    def pedir(self, metodo: str, ruta: str, cuerpo: bytes | None = None, tipo: str | None = None,
              timeout: float = 120) -> dict | list:
        req = urllib.request.Request(self.base + ruta, data=cuerpo, method=metodo)
        if tipo:
            req.add_header("Content-Type", tipo)
        if self.token:
            req.add_header("Authorization", f"Bearer {self.token}")
        try:
            with urllib.request.urlopen(req, context=self.ctx, timeout=timeout) as r:
                return json.loads(r.read() or b"null")
        except urllib.error.HTTPError as e:
            detalle = e.read().decode("utf-8", "replace")[:300]
            raise RuntimeError(f"{metodo} {ruta} -> HTTP {e.code}: {detalle}") from None

    def json(self, metodo: str, ruta: str, datos: dict) -> dict:
        return self.pedir(metodo, ruta, json.dumps(datos).encode(), "application/json")

    def login(self, correo: str, password: str) -> None:
        self.token = None
        self.token = self.json("POST", "/api/auth/login", {"correo": correo, "password": password})["token"]


def multipart(campos: dict[str, str], archivo: tuple[str, str, bytes]) -> tuple[bytes, str]:
    limite = uuid.uuid4().hex
    partes: list[bytes] = []
    for nombre, valor in campos.items():
        partes.append(f'--{limite}\r\nContent-Disposition: form-data; name="{nombre}"\r\n\r\n{valor}\r\n'.encode())
    campo, nombre_archivo, contenido = archivo
    tipo = mimetypes.guess_type(nombre_archivo)[0] or "application/octet-stream"
    partes.append(f'--{limite}\r\nContent-Disposition: form-data; name="{campo}"; filename="{nombre_archivo}"\r\n'
                  f"Content-Type: {tipo}\r\n\r\n".encode() + contenido + b"\r\n")
    partes.append(f"--{limite}--\r\n".encode())
    return b"".join(partes), f"multipart/form-data; boundary={limite}"


def duracion_wav(ruta: Path) -> int | None:
    try:
        with wave.open(str(ruta)) as w:
            return round(w.getnframes() / w.getframerate())
    except (wave.Error, EOFError):
        return None


def leer_clave(correo: str) -> str:
    if sys.stdin.isatty():
        return getpass.getpass(f"Contraseña de {correo}: ")
    return sys.stdin.readline().rstrip("\r\n")      # una contraseña por línea, p. ej. desde CI


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--url", default="https://localhost:9443", help="URL del gateway (por defecto el local)")
    ap.add_argument("--audio", required=True, type=Path, help="Audio de prueba de 10 a 180 segundos")
    ap.add_argument("--duracion", type=int, help="Duración del audio en segundos (se calcula sola si es .wav)")
    ap.add_argument("--cuenta", action="append", required=True, help="Correo de un postulante (repetible)")
    ap.add_argument("-n", "--envios", type=int, default=20, help="Cantidad de envíos (por defecto 20)")
    ap.add_argument("--tipo", default="Técnica", help="Tipo de entrevista (por defecto Técnica)")
    ap.add_argument("--pausa", type=float, default=2.0, help="Segundos entre envíos, por el límite de peticiones")
    ap.add_argument("--verificar-ssl", action="store_true", help="Verificar el certificado (servidor con dominio)")
    a = ap.parse_args()

    if not a.audio.is_file():
        ap.error(f"no existe el audio {a.audio} (revisa la carpeta montada con -v y el nombre del archivo)")
    contenido = a.audio.read_bytes()
    duracion = a.duracion or duracion_wav(a.audio)
    if not duracion:
        ap.error("no se pudo leer la duración: pásala con --duracion")
    claves = {c: leer_clave(c) for c in a.cuenta}
    por_cuenta = -(-a.envios // len(a.cuenta))
    if por_cuenta > 10:
        print(f"Aviso: {por_cuenta} envíos por cuenta superan el límite diario de 10; agrega más cuentas.")

    cli = Cliente(a.url, contexto_ssl(a.verificar_ssl))
    cli.login(a.cuenta[0], claves[a.cuenta[0]])
    tipos = cli.pedir("GET", "/api/banco/tipos")
    id_tipo = next((t["id"] for t in tipos if t["nombre"].lower() == a.tipo.lower()), None)
    if not id_tipo:
        ap.error(f"tipo '{a.tipo}' no existe; opciones: {', '.join(t['nombre'] for t in tipos)}")

    tiempos: list[float] = []
    fallos = 0
    dentro = 0
    print(f"\nRNF-01: {a.envios} envíos de {a.audio.name} ({duracion} s) a {a.url}\n")
    print(f"{'#':>3}  {'cuenta':<32} {'segundos':>9}  resultado")
    for i in range(a.envios):
        cuenta = a.cuenta[i // por_cuenta]
        if i % por_cuenta == 0:
            cli.login(cuenta, claves[cuenta])
        try:
            practica = cli.json("POST", "/api/practicas", {"id_tipo": id_tipo})
            cuerpo, tipo = multipart({"duracion_seg": str(duracion)}, ("audio", a.audio.name, contenido))
            inicio = time.perf_counter()
            r = cli.pedir("POST", f"/api/practicas/{practica['id_practica']}/audio", cuerpo, tipo)
            seg = time.perf_counter() - inicio
            tiempos.append(seg)
            ok = r["estado"] == "analizada" and seg <= LIMITE_SEG
            dentro += ok
            resultado = (f"puntaje {r.get('puntaje_general')}" if r["estado"] == "analizada"
                         else f"{r['estado']}: {r.get('mensaje') or ''}")
            print(f"{i + 1:>3}  {cuenta:<32} {seg:>9.2f}  {'OK ' if ok else 'NO '} {resultado}")
        except RuntimeError as e:
            fallos += 1
            print(f"{i + 1:>3}  {cuenta:<32} {'-':>9}  ERROR {e}")
        time.sleep(a.pausa)

    minimo = round(a.envios * 0.9)
    print("\n--------------------------------------------------------------")
    if tiempos:
        orden = sorted(tiempos)
        p90 = orden[max(0, round(0.9 * len(orden)) - 1)]
        print(f"Promedio {statistics.mean(tiempos):.2f} s | mediana {statistics.median(tiempos):.2f} s | "
              f"p90 {p90:.2f} s | máximo {max(tiempos):.2f} s")
    print(f"Analizadas en {LIMITE_SEG:.0f} s o menos: {dentro} de {a.envios} (se exige {minimo}); errores: {fallos}")
    cumple = dentro >= minimo
    print("RNF-01 CUMPLE" if cumple else "RNF-01 NO CUMPLE")
    return 0 if cumple else 1


if __name__ == "__main__":
    sys.exit(main())
