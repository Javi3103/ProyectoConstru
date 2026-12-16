"""Endpoints de ms-practica: ciclo de la práctica (RF-03 a RF-05), historial (RF-11), progreso (RF-12) y RBAC."""
import os
import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app import clients, service
from app.config import get_settings
from app.db import SessionLocal
from app.models import ANALIZADA, FALLIDA, GRABANDO, PENDIENTE, Practica
from tests.conftest import TIPO, Usuario

AUDIO = {"audio": ("r.webm", b"audio-de-prueba", "audio/webm")}


def iniciar(client, u, **body):
    return client.post("/api/practicas", headers=u.h, json={"id_tipo": str(TIPO), **body})


def responder(client, u, id_p, duracion=40):
    return client.post(f"/api/practicas/{id_p}/audio", headers=u.h, files=AUDIO, data={"duracion_seg": str(duracion)})


def practica_en_bd(u, **campos) -> Practica:
    datos = dict(id_usuario=u.id, id_pregunta=uuid.uuid4(), id_tipo=TIPO, tipo_nombre="Técnica",
                 enunciado_pregunta="E", estado=ANALIZADA)
    datos.update(campos)
    with SessionLocal() as db:
        p = Practica(**datos)
        db.add(p)
        db.commit()
        return p


def test_health(client):
    assert client.get("/health").json() == {"status": "UP"}


def test_flujo_completo_y_borrado_del_audio(client, falsos):
    u = Usuario()
    r = iniciar(client, u, nerviosismo_antes=4)
    assert r.status_code == 201
    p = r.json()
    assert p["enunciado_pregunta"] == "¿Qué es una API REST?"
    assert "conceptos" not in p                       # el postulante no ve los conceptos clave
    assert p["analisis_restantes_hoy"] == 10
    assert p["limites_grabacion"] == {"min_seg": 10, "max_seg": 180}

    r = responder(client, u, p["id_practica"])
    assert r.status_code == 200
    assert r.json()["estado"] == ANALIZADA and r.json()["puntaje_general"] == 81
    assert os.listdir(get_settings().audio_dir) == []          # RN-09

    rep = client.get(f"/api/practicas/{p['id_practica']}/reporte", headers=u.h)
    assert rep.status_code == 200 and rep.json()["resultado"] == {"transcripcion": "hola"}
    assert client.get(f"/api/practicas/{p['id_practica']}", headers=u.h).json()["estado"] == ANALIZADA
    assert responder(client, u, p["id_practica"]).status_code == 409   # ya tiene respuesta


def test_limites_de_duracion_rn03(client):
    u = Usuario()
    corta = iniciar(client, u).json()["id_practica"]
    r = responder(client, u, corta, duracion=5)
    assert r.json()["estado"] == FALLIDA and "menos de 10 segundos" in r.json()["mensaje"]

    larga = iniciar(client, u).json()["id_practica"]
    assert responder(client, u, larga, duracion=181).status_code == 422
    vacia = client.post(f"/api/practicas/{larga}/audio", headers=u.h,
                        files={"audio": ("r.webm", b"", "audio/webm")}, data={"duracion_seg": "30"})
    assert vacia.status_code == 400


def test_audio_demasiado_grande(client, monkeypatch):
    u = Usuario()
    id_p = iniciar(client, u).json()["id_practica"]
    monkeypatch.setattr(get_settings(), "tamano_max_audio_mb", 0)
    assert responder(client, u, id_p).status_code == 413


def test_analisis_pendiente_y_reintento(client, falsos):
    u = Usuario()
    id_p = iniciar(client, u).json()["id_practica"]
    falsos.analisis_error = clients.AnalisisPendiente("La transcripción llegó vacía.")
    r = responder(client, u, id_p)
    assert r.json()["estado"] == PENDIENTE and "pendiente de análisis" in r.json()["mensaje"]
    assert len(os.listdir(get_settings().audio_dir)) == 1      # el audio se guarda para reintentar
    assert client.get(f"/api/practicas/{id_p}/reporte", headers=u.h).status_code == 409

    falsos.analisis_error = None
    r = client.post(f"/api/practicas/{id_p}/reintentar", headers=u.h)
    assert r.json()["estado"] == ANALIZADA
    assert client.post(f"/api/practicas/{id_p}/reintentar", headers=u.h).status_code == 409


def test_banco_caido_durante_el_analisis(client, falsos):
    u = Usuario()
    id_p = iniciar(client, u).json()["id_practica"]
    falsos.banco_error = clients.ServicioNoDisponible("x")
    assert responder(client, u, id_p).json()["estado"] == PENDIENTE


def test_reintento_despues_de_24_horas(client, falsos):
    u = Usuario()
    p = practica_en_bd(u, estado=PENDIENTE, fecha_envio_analisis=datetime.now(timezone.utc) - timedelta(hours=25))
    r = client.post(f"/api/practicas/{p.id_practica}/reintentar", headers=u.h)
    assert r.json()["estado"] == FALLIDA and "24 horas" in r.json()["mensaje"]


def test_mantenimiento_reintenta_y_vence(client, falsos, tmp_path):
    u = Usuario()
    audio = tmp_path / "a.audio"
    audio.write_bytes(b"x")
    reciente = practica_en_bd(u, estado=PENDIENTE, fecha_envio_analisis=datetime.now(timezone.utc),
                              ruta_audio_temporal=str(audio), duracion_seg=30, audio_content_type="audio/webm")
    vieja = practica_en_bd(u, estado=PENDIENTE, fecha_envio_analisis=datetime.now(timezone.utc) - timedelta(days=2))
    sin_audio = practica_en_bd(u, estado=PENDIENTE, fecha_envio_analisis=datetime.now(timezone.utc),
                               ruta_audio_temporal="/no/existe")
    with SessionLocal() as db:
        service.mantenimiento(db)
        assert db.get(Practica, reciente.id_practica).estado == ANALIZADA
        assert db.get(Practica, vieja.id_practica).estado == FALLIDA
        assert db.get(Practica, sin_audio.id_practica).estado == FALLIDA
    assert not audio.exists()


def test_cuota_diaria_rn08(client):
    u = Usuario()
    for _ in range(10):
        practica_en_bd(u, fecha_envio_analisis=datetime.now(timezone.utc))
    r = iniciar(client, u)
    assert r.status_code == 429 and "10 análisis" in r.json()["error"]


def test_banco_sin_preguntas_o_caido(client, falsos):
    u = Usuario()
    falsos.banco_error = clients.SinPreguntas("No hay preguntas")
    assert iniciar(client, u).status_code == 404
    falsos.banco_error = clients.ServicioNoDisponible("x")
    assert iniciar(client, u).status_code == 503


def test_rbac_y_propiedad(client):
    dueño, otro = Usuario(), Usuario()
    id_p = iniciar(client, dueño).json()["id_practica"]
    for ruta in (f"/api/practicas/{id_p}", f"/api/practicas/{id_p}/reporte"):
        r = client.get(ruta, headers=otro.h)
        assert r.status_code == 403 and r.json()["error"] == "Acceso denegado"
    assert client.get(f"/api/practicas/{uuid.uuid4()}", headers=dueño.h).status_code == 404

    for rol in ("RECLUTADOR", "ADMINISTRADOR"):          # solo el postulante practica y ve reportes
        assert iniciar(client, Usuario(rol)).status_code == 403
        assert client.get(f"/api/practicas/{id_p}/reporte", headers=Usuario(rol).h).status_code == 403
    assert client.get("/api/practicas").status_code == 401
    assert client.get("/api/practicas", headers={"Authorization": "Bearer basura"}).status_code == 401
    assert client.get("/api/practicas", headers=Usuario(mcp=True).h).status_code == 403


def test_nerviosismo(client):
    u = Usuario()
    id_p = iniciar(client, u).json()["id_practica"]
    r = client.patch(f"/api/practicas/{id_p}/nerviosismo", headers=u.h,
                     json={"nerviosismo_antes": 2, "nerviosismo_despues": 1})
    assert r.json()["nerviosismo_antes"] == 2 and r.json()["nerviosismo_despues"] == 1
    r = client.patch(f"/api/practicas/{id_p}/nerviosismo", headers=u.h, json={"nerviosismo_despues": 6})
    assert r.status_code == 400 and "nerviosismo_despues" in r.json()["campos"]


def test_historial_paginado_y_filtrado_rf11(client):
    u, otro = Usuario(), Usuario()
    for i in range(12):
        practica_en_bd(u, fecha_inicio=datetime.now(timezone.utc) - timedelta(days=i))
    practica_en_bd(u, id_tipo=uuid.uuid4(), estado=FALLIDA)
    practica_en_bd(otro)

    r = client.get("/api/practicas", headers=u.h).json()
    assert r["totalElements"] == 13 and r["totalPages"] == 2 and len(r["content"]) == 10
    assert len(client.get("/api/practicas?page=1", headers=u.h).json()["content"]) == 3
    assert client.get(f"/api/practicas?tipo={TIPO}&estado=analizada", headers=u.h).json()["totalElements"] == 12
    hoy = datetime.now().date()
    filtrado = client.get(f"/api/practicas?desde={hoy - timedelta(days=2)}&hasta={hoy}", headers=u.h).json()
    assert 2 <= filtrado["totalElements"] <= 4
    assert client.get("/api/practicas?page=-1", headers=u.h).status_code == 400


def test_progreso_rf12(client):
    u = Usuario()
    r = client.get("/api/practicas/progreso", headers=u.h).json()
    assert r["mejora"] is None and "Elige un tipo" in r["mensaje"]

    for i, (punt, mul, ppm) in enumerate([(50, 8, 100), (55, 7, 110), (60, 6, 120), (70, 4, 125),
                                          (75, 3, 130), (80, 2, 135)]):
        practica_en_bd(u, puntaje_general=punt, muletillas_por_min=mul, palabras_por_min=ppm,
                       fecha_inicio=datetime.now(timezone.utc) - timedelta(days=10 - i))
        if i == 3:
            pocas = client.get(f"/api/practicas/progreso?tipo={TIPO}", headers=u.h).json()
            assert pocas["mejora"] is None and "al menos 6" in pocas["mensaje"]
    r = client.get(f"/api/practicas/progreso?tipo={TIPO}", headers=u.h).json()
    assert r["total_practicas"] == 6 and len(r["serie"]) == 6
    assert r["mejora"]["puntaje_pct"] > 0 and r["mejora"]["reduccion_muletillas_pct"] > 0


def test_estadisticas_solo_agregadas_para_el_administrador(client):
    u = Usuario()
    practica_en_bd(u, puntaje_general=80, fecha_envio_analisis=datetime.now(timezone.utc))
    practica_en_bd(u, estado=FALLIDA)
    r = client.get("/api/practicas/estadisticas", headers=Usuario("ADMINISTRADOR").h)
    assert r.status_code == 200
    e = r.json()
    assert e["total_practicas"] == 2 and e["postulantes_con_practicas"] == 1 and e["analisis_hoy"] == 1
    assert e["por_tipo"][0]["puntaje_promedio"] == 80.0
    assert client.get("/api/practicas/estadisticas", headers=u.h).status_code == 403


def test_reporte_con_analisis_caido_o_sin_resultado(client, falsos):
    u = Usuario()
    p = practica_en_bd(u)
    falsos.resultado = clients.ServicioNoDisponible("x")
    assert client.get(f"/api/practicas/{p.id_practica}/reporte", headers=u.h).status_code == 503
    falsos.resultado = None
    assert client.get(f"/api/practicas/{p.id_practica}/reporte", headers=u.h).status_code == 404


def test_vencida_sin_fecha():
    assert service.vencida(Practica(fecha_envio_analisis=None)) is False


def test_intentos_sin_enviar_no_se_acumulan_ni_se_listan(client):
    u = Usuario()
    enviada = practica_en_bd(u)                       # una práctica real, ya analizada
    for _ in range(4):                                # el postulante cambia de tipo varias veces
        assert iniciar(client, u).status_code == 201
    with SessionLocal() as db:
        sin_enviar = db.query(Practica).filter(Practica.id_usuario == u.id, Practica.estado == GRABANDO).count()
    assert sin_enviar == 1                            # solo queda el intento actual

    lista = client.get("/api/practicas", headers=u.h).json()
    assert [p["id_practica"] for p in lista["content"]] == [str(enviada.id_practica)]
    assert client.get("/api/practicas?estado=grabando", headers=u.h).json()["totalElements"] == 1


def test_iniciar_con_pregunta_elegida_por_tema(client, falsos, monkeypatch):
    from tests.conftest import PREGUNTA
    u = Usuario()
    elegida = {**PREGUNTA, "id": str(uuid.uuid4()), "enunciado": "¿Cómo evitas la inyección SQL?"}
    monkeypatch.setattr(clients, "pregunta_elegida", lambda id_p: elegida)
    r = iniciar(client, u, id_pregunta=elegida["id"])
    assert r.status_code == 201 and r.json()["enunciado_pregunta"] == "¿Cómo evitas la inyección SQL?"
    assert "conceptos" not in r.json()

    otro_tipo = {**elegida, "idTipo": str(uuid.uuid4())}
    monkeypatch.setattr(clients, "pregunta_elegida", lambda id_p: otro_tipo)
    assert iniciar(client, u, id_pregunta=elegida["id"]).status_code == 400

    def retirada(id_p):
        raise clients.SinPreguntas("La pregunta ya no está disponible. Elige otra.")
    monkeypatch.setattr(clients, "pregunta_elegida", retirada)
    r = iniciar(client, u, id_pregunta=elegida["id"])
    assert r.status_code == 404 and "ya no está disponible" in r.json()["error"]
