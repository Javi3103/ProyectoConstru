from app.progreso import en_rango_ritmo, porcentaje_mejora


def test_menos_de_6_practicas_no_muestra_porcentaje():
    assert porcentaje_mejora([50, 60, 70, 80, 90]) is None


def test_mejora_del_puntaje():
    # primeras 3: 60 ; últimas 3: 75 -> +25 %
    assert porcentaje_mejora([50, 60, 70, 70, 75, 80]) == 25.0


def test_reduccion_de_muletillas_kpi01():
    # primeras 3: 5/min ; últimas 3: 3/min -> 40 % de reducción (meta OBJ-02: >= 20 %)
    assert porcentaje_mejora([6, 5, 4, 3.5, 3, 2.5], menor_es_mejor=True) == 40.0


def test_linea_base_cero():
    assert porcentaje_mejora([0, 0, 0, 1, 1, 1], menor_es_mejor=True) is None


def test_rango_de_ritmo_obj03():
    assert en_rango_ritmo([100, 130, 150]) is True
    assert en_rango_ritmo([100, 170, 150]) is False
