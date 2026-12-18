"""Pós-processamento musical para substituir a camada de agregação local."""
from __future__ import annotations

from collections import defaultdict
import math
from typing import Any

from harmonia import comparar_acordes, obter_duracao_minima_acorde_s

NOTAS_CROMATICAS = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")


def _normalizar_acorde(acorde: str) -> str:
    texto = (acorde or "N").strip()
    if not texto or texto == "N":
        return "N"
    return texto.replace(":maj", "").replace(":min", "m")


def _raiz_acorde(acorde: str) -> str:
    norm = _normalizar_acorde(acorde)
    if norm == "N":
        return "N"
    if len(norm) >= 2 and norm[1] in ("#", "b"):
        return norm[:2]
    return norm[:1]


def _estimar_tonalidade(segmentos: list[dict[str, Any]]) -> dict[str, Any]:
    pesos: dict[str, float] = defaultdict(float)
    total = 0.0
    for seg in segmentos:
        acorde = _normalizar_acorde(seg.get("chord", "N"))
        if acorde == "N":
            continue
        dur = max(0.0, float(seg.get("end", 0)) - float(seg.get("start", 0)))
        if dur <= 0:
            continue
        raiz = _raiz_acorde(acorde)
        menor = "m" in acorde[len(raiz):len(raiz) + 2] and "maj" not in acorde
        chave = f"{raiz}m" if menor else raiz
        pesos[chave] += dur
        total += dur
    if not pesos or total <= 0:
        return {"tonalidade": "Indefinida", "acordeBase": "N", "confianca": 0.0}
    melhor, peso = max(pesos.items(), key=lambda item: item[1])
    nome = f"{melhor[:-1]} menor" if melhor.endswith("m") else f"{melhor} maior"
    return {
        "tonalidade": nome,
        "acordeBase": melhor,
        "confianca": round(min(1.0, peso / total), 2),
    }


def _filtrar_acordes_curtos(segmentos: list[dict[str, Any]], duracao_minima_s: float) -> list[dict[str, Any]]:
    """Absorve segmentos menores que `duracao_minima_s` no acorde anterior para evitar quebras por notas de passagem/7ª."""
    if duracao_minima_s <= 0 or len(segmentos) <= 1:
        return segmentos
    filtrados: list[dict[str, Any]] = []
    for seg in segmentos:
        ini = float(seg.get("start", 0.0))
        fim = float(seg.get("end", 0.0))
        if filtrados and (fim - ini) < duracao_minima_s:
            filtrados[-1] = {**filtrados[-1], "end": fim}
        else:
            filtrados.append(dict(seg))
    return filtrados


def consolidar_harmonia(payload: dict[str, Any]) -> dict[str, Any]:
    chords = (payload.get("chords") or {}).get("engines") or {}
    duracao_minima = obter_duracao_minima_acorde_s()
    chordino_bruto = list((chords.get("chordino") or {}).get("segments") or [])
    btc_bruto = list((chords.get("btc") or {}).get("segments") or [])
    print(
        f"[HARMONIA:CONSOLIDAR] bruto chordino={len(chordino_bruto)} btc={len(btc_bruto)} "
        f"duracao_minima_s={duracao_minima}",
        flush=True,
    )
    if chordino_bruto:
        print(f"[HARMONIA:CHORDINO_AMOSTRA] {chordino_bruto[:5]}", flush=True)
    if btc_bruto:
        print(f"[HARMONIA:BTC_AMOSTRA] {btc_bruto[:5]}", flush=True)

    chordino_segs = _filtrar_acordes_curtos(chordino_bruto, duracao_minima)
    btc_segs = _filtrar_acordes_curtos(btc_bruto, duracao_minima)
    print(
        f"[HARMONIA:FILTRADO] chordino={len(chordino_segs)} btc={len(btc_segs)}",
        flush=True,
    )
    principal = btc_segs if btc_segs else chordino_segs

    sequencia = [
        {
            "inicio": round(float(seg.get("start", 0.0)), 3),
            "fim": round(float(seg.get("end", 0.0)), 3),
            "acorde": _normalizar_acorde(seg.get("chord", "N")),
            "duracao": round(max(0.0, float(seg.get("end", 0.0)) - float(seg.get("start", 0.0))), 3),
        }
        for seg in principal
    ]

    def acorde_em(segs: list[dict[str, Any]], instante: float) -> str:
        for seg in segs:
            if float(seg.get("start", 0.0)) <= instante < float(seg.get("end", 0.0)):
                return _normalizar_acorde(seg.get("chord", "N"))
        return "N"

    comparativo = []
    acordos = 0
    for seg in principal[:64]:
        ini = round(float(seg.get("start", 0.0)), 2)
        fim = round(float(seg.get("end", 0.0)), 2)
        meio = (ini + fim) / 2.0
        c_ch = acorde_em(chordino_segs, meio) if chordino_segs else "—"
        c_btc = acorde_em(btc_segs, meio) if btc_segs else "—"
        if chordino_segs and btc_segs:
            acordo = int(comparar_acordes(c_ch, c_btc)["acordoPct"])
        else:
            acordo = 100
        acordos += acordo
        comparativo.append({
            "inicio": ini,
            "fim": fim,
            "chordino": c_ch,
            "btc": c_btc,
            "acordoPct": acordo,
        })

    acordes_distintos = len({s["acorde"] for s in sequencia if s["acorde"] != "N"})
    tonalidade = _estimar_tonalidade(principal)
    acordo_medio = round(acordos / len(comparativo)) if comparativo else 0
    print(
        f"[HARMONIA:RESUMO] tonalidade={tonalidade['tonalidade']} "
        f"acordeBase={tonalidade['acordeBase']} acordoMedioPct={acordo_medio} "
        f"comparados={len(comparativo)}",
        flush=True,
    )
    return {
        "tonalidade": tonalidade["tonalidade"],
        "acordeBase": tonalidade["acordeBase"],
        "confiancaTonalidade": tonalidade["confianca"],
        "acordesDistintos": acordes_distintos,
        "acordoMedioPct": acordo_medio,
        "sequencia": sequencia,
        "comparativo": comparativo,
        "motores": {
            "chordino": bool(chordino_segs),
            "btc": bool(btc_segs),
        },
    }


def _similaridade_cosseno(a: list[float], b: list[float]) -> float:
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na <= 1e-9 or nb <= 1e-9:
        return 0.0
    return sum(x * y for x, y in zip(a, b)) / (na * nb)


def consolidar_estrutura(payload: dict[str, Any]) -> dict[str, Any]:
    duracao = float(payload.get("durationSeconds") or 0.0)
    fronteiras = [float(x) for x in (payload.get("boundaries") or []) if 0.0 < float(x) < duracao]
    descritores = list(payload.get("descriptors") or [])
    pontos = [0.0, *sorted(set(fronteiras)), duracao]

    grupos: list[list[float]] = []
    letras: list[str] = []
    secoes = []
    contagem_por_letra: dict[str, int] = defaultdict(int)

    for idx in range(len(pontos) - 1):
        inicio = round(pontos[idx], 3)
        fim = round(pontos[idx + 1], 3)
        if fim <= inicio:
            continue
        desc = descritores[idx] if idx < len(descritores) else None
        letra = None
        if desc:
            for g_idx, ref in enumerate(grupos):
                if _similaridade_cosseno(desc, ref) >= 0.85:
                    letra = letras[g_idx]
                    break
        if letra is None:
            letra = chr(ord("A") + (len(grupos) % 26))
            letras.append(letra)
            grupos.append(desc or [])
        contagem_por_letra[letra] += 1
        ocorrencia = contagem_por_letra[letra]
        rotulo = f"Seção {letra}" if ocorrencia == 1 else f"Seção {letra} ({ocorrencia})"
        secoes.append({
            "id": f"sec-{idx + 1}",
            "grupo": letra,
            "rotulo": rotulo,
            "inicio": inicio,
            "fim": fim,
            "duracao": round(fim - inicio, 3),
        })

    return {
        "engine": payload.get("engine", "msaf-foote"),
        "duracao": round(duracao, 3),
        "gruposDistintos": len(grupos),
        "secoes": secoes,
    }


def _freq_para_nota(hz: float, a4: float = 440.0) -> tuple[str, int]:
    if hz <= 0:
        return "—", 0
    midi_float = 69.0 + 12.0 * math.log2(hz / a4)
    midi = int(round(midi_float))
    cents = int(round((midi_float - midi) * 100.0))
    oitava = (midi // 12) - 1
    nome = f"{NOTAS_CROMATICAS[midi % 12]}{oitava}"
    return nome, cents


def consolidar_afinador(payload: dict[str, Any]) -> dict[str, Any]:
    motores = (payload.get("tuner") or {}).get("engines") or {}
    resumo: dict[str, Any] = {}
    for nome in ("swiftf0", "pesto"):
        dados = motores.get(nome)
        if not dados:
            continue
        hz = float(dados.get("median_hz") or 0.0)
        nota, cents = _freq_para_nota(hz)
        resumo[nome] = {
            "medianaHz": round(hz, 2) if hz > 0 else 0.0,
            "nota": nota,
            "cents": cents,
            "confiancaMedia": round(float(dados.get("mean_confidence") or 0.0), 3),
            "framesValidos": int(dados.get("voiced_frames") or 0),
            "latenciaMs": round(float(dados.get("latency_ms") or 0.0), 1),
        }

    diferenca_cents = None
    if "swiftf0" in resumo and "pesto" in resumo:
        h1, h2 = resumo["swiftf0"]["medianaHz"], resumo["pesto"]["medianaHz"]
        if h1 > 0 and h2 > 0:
            diferenca_cents = round(1200.0 * math.log2(h1 / h2), 1)

    return {
        "motores": resumo,
        "diferencaCents": diferenca_cents,
    }


def _mediana(valores: list[float]) -> float:
    if not valores:
        return 0.0
    ordenados = sorted(valores)
    meio = len(ordenados) // 2
    if len(ordenados) % 2 == 1:
        return ordenados[meio]
    return (ordenados[meio - 1] + ordenados[meio]) / 2.0


def calcular_curva_bpm(beats: list[float]) -> tuple[list[float], list[float]]:
    bpms: list[float] = []
    seconds: list[float] = []
    for a, b in zip(beats, beats[1:]):
        dt = b - a
        if dt > 0.05:
            bpm = 60.0 / dt
            if 25.0 <= bpm <= 320.0:
                bpms.append(round(bpm, 3))
                seconds.append(round((a + b) / 2.0, 4))
    return bpms, seconds


def consolidar_ritmo(
    beats_payload: dict[str, Any],
    onsets_payload: dict[str, Any] | None = None,
    breakpoints: list[int] | None = None,
    modo: str = "direct",
) -> dict[str, Any]:
    beats = [float(t) for t in (beats_payload.get("beats") or [])]
    downbeats = [float(t) for t in (beats_payload.get("downbeats") or [])]
    onsets = [float(t) for t in ((onsets_payload or {}).get("onsets") or [])]
    duracao = float(beats_payload.get("durationSeconds") or (onsets_payload or {}).get("durationSeconds") or 0.0)

    bpms, seconds = calcular_curva_bpm(beats)
    bpm_global = round(_mediana(bpms)) if bpms else 0

    # Inferir compasso pela mediana de batidas entre downbeats consecutivos
    compasso = "4/4"
    if len(downbeats) >= 2 and len(beats) >= 3:
        contagens = []
        for d1, d2 in zip(downbeats, downbeats[1:]):
            qtd = sum(1 for b in beats if d1 - 0.02 <= b < d2 - 0.02)
            if qtd > 0:
                contagens.append(float(qtd))
        med = round(_mediana(contagens)) if contagens else 4
        if med == 3:
            compasso = "3/4"
        elif med == 6:
            compasso = "6/8"

    trechos: list[dict[str, Any]] = []
    pontos_idx = [i for i in (breakpoints or []) if 0 < i < len(bpms)]
    if duracao > 0:
        limites_t = [0.0]
        for idx in sorted(set(pontos_idx)):
            limites_t.append(seconds[idx])
        limites_t.append(duracao)

        for idx in range(len(limites_t) - 1):
            ini = round(limites_t[idx], 3)
            fim = round(limites_t[idx + 1], 3)
            if fim <= ini:
                continue
            locais = [b for b, s in zip(bpms, seconds) if ini <= s <= fim]
            bpm_trecho = round(_mediana(locais)) if locais else bpm_global
            trechos.append({
                "rotulo": f"Trecho {idx + 1}",
                "inicio": ini,
                "fim": fim,
                "bpm": bpm_trecho,
            })

    return {
        "bpm": bpm_global,
        "compasso": compasso,
        "modo": modo,
        "totalBeats": len(beats),
        "totalDownbeats": len(downbeats),
        "totalOnsets": len(onsets),
        "duracao": round(duracao, 3),
        "beats": [round(t, 4) for t in beats],
        "downbeats": [round(t, 4) for t in downbeats],
        "trechos": trechos,
    }
