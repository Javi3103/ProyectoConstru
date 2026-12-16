import pytest

from app.analysis import metrics as m
from app.analysis.recomendaciones import generar

MULETILLAS = ["eh", "este", "o sea", "bueno", "tipo", "pues", "ehm"]


def texto_con(palabras: int, muletillas: list[str], conceptos: list[str]) -> str:
    """Construye un texto con un número exacto de palabras."""
    base = muletillas + conceptos
    relleno = ["trabajo"] * (palabras - sum(len(x.split()) for x in base))
    return " ".join(base + relleno)


def test_ejemplo_del_documento_de_requisitos():
    # 90 s, 204 palabras, 4 muletillas y 3 de 5 conceptos -> 81/100
    conceptos = ["escalabilidad", "balanceador", "cache", "contenedores", "kubernetes"]
    texto = texto_con(204, ["eh", "este", "bueno", "pues"], conceptos[:3])
    r = m.analizar(texto, 90, conceptos, MULETILLAS)
    assert r.total_palabras == 204
    assert r.total_muletillas == 4
    assert r.muletillas_por_min == pytest.approx(2.67, abs=0.01)
    assert r.nota_fluidez == 75
    assert r.palabras_por_min == 136
    assert r.nota_ritmo == 100
    assert r.cobertura_conceptos == 60
    assert r.nota_duracion == 100
    assert r.puntaje_general == 81  # 80,5 redondeado hacia arriba


def test_ejemplo_del_diagrama_objeto_estado():
    # 42 s, 1 muletilla, 136 PPM, 60 % de cobertura, fuera de 60–120 s -> 82
    assert m.puntaje_general(100, 100, 60, 60) == 82
    assert m.nota_duracion(42, 60, 120) == 60


def test_rf06_tasa_de_muletillas():
    texto = texto_con(280, ["eh", "este", "o sea", "bueno", "tipo", "pues"], [])
    r = m.analizar(texto, 120, ["a", "b", "c"], MULETILLAS)
    assert r.total_muletillas == 6
    assert r.muletillas_por_min == 3.0


def test_rf07_palabras_por_minuto():
    r = m.analizar(texto_con(280, [], []), 120, ["x", "y", "z"], MULETILLAS)
    assert r.palabras_por_min == 140


def test_rf08_cobertura_de_conceptos():
    conceptos = ["api", "recursos", "verbos", "json"]
    r = m.analizar("Una API expone recursos mediante verbos HTTP y nada más " * 3, 30, conceptos, MULETILLAS)
    assert r.cobertura_conceptos == 75
    assert r.conceptos_faltantes == ["json"]


def test_muletilla_de_dos_palabras_y_tildes():
    toks = m.tokens("O sea, ESTE... éh bueno")
    dets = m.detectar_muletillas(toks, MULETILLAS)
    assert [d.muletilla for d in dets] == ["o sea", "este", "eh", "bueno"]


def test_concepto_en_plural_y_frase():
    toks = m.tokens("Usé balanceadores de carga y escalabilidad horizontal")
    assert m.concepto_presente(toks, "balanceador")
    assert m.concepto_presente(toks, "escalabilidad horizontal")
    assert not m.concepto_presente(toks, "cache")


def test_transcripcion_vacia_rn04():
    with pytest.raises(m.TranscripcionVacia):
        m.analizar("   ", 60, ["a", "b", "c"], MULETILLAS)


def test_respuesta_menor_a_10_segundos_rn03():
    with pytest.raises(ValueError):
        m.analizar("hola", 9, ["a", "b", "c"], MULETILLAS)


@pytest.mark.parametrize("mpm,nota", [(0, 100), (2, 100), (2.1, 75), (4, 75), (4.5, 50), (6, 50), (6.1, 25)])
def test_escala_fluidez(mpm, nota):
    assert m.nota_fluidez(mpm) == nota


@pytest.mark.parametrize("ppm,nota", [(120, 100), (160, 100), (119.9, 70), (100, 70), (161, 70), (180, 70),
                                      (99, 40), (181, 40)])
def test_escala_ritmo(ppm, nota):
    assert m.nota_ritmo(ppm) == nota


def test_segmentos_resaltan_muletillas():
    segs = m.segmentar("Bueno, yo creo que, eh, sí.", MULETILLAS)
    assert [s["texto"] for s in segs if s["muletilla"]] == ["Bueno", "eh"]
    assert "".join(s["texto"] for s in segs) == "Bueno, yo creo que, eh, sí."


def test_siempre_al_menos_dos_recomendaciones():
    r = m.analizar(texto_con(140, [], ["a1aa", "b2bb", "c3cc"]), 60, ["a1aa", "b2bb", "c3cc"], MULETILLAS)
    assert r.puntaje_general == 100
    recs = generar(r, 60, 60, 120)
    assert len(recs) >= 2


def test_recomendacion_de_muletillas_rf10():
    texto = texto_con(150, ["este"] * 5, [])
    r = m.analizar(texto, 60, ["x", "y", "z"], MULETILLAS)
    recs = generar(r, 60, 60, 120)
    assert any(c == "fluidez" for c, _ in recs)
