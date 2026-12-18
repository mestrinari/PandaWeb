"""Regras pontuais de comparação harmônica baseadas em dicionário de acordes e funções."""
from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
from typing import Any

_BASE_PATH = Path(__file__).with_name("base_acordes.json")
_TONALIDADES_DIR = Path(__file__).with_name("tonalidade")
_CACHE: dict[str, Any] = {
    "chave": None,
    "enarmonias": {},
    "acordes": {},
    "duracao_minima_acorde_s": 0.0,
}


@dataclass(frozen=True)
class NotaAcorde:
    nome: str
    funcao: str
    funcao_harmonica: str = ""


@dataclass(frozen=True)
class DefinicaoAcorde:
    acorde: str
    tonalidade: str
    notas: tuple[NotaAcorde, ...]


def _resolver_arquivo_tonalidade(nome: str) -> Path:
    limpo = nome.strip()
    if not limpo.endswith(".json"):
        limpo = f"{limpo}.json"
    return _TONALIDADES_DIR / limpo


def carregar_base_acordes(caminho: Path = _BASE_PATH) -> tuple[dict[str, str], dict[str, DefinicaoAcorde]]:
    mtime_base = caminho.stat().st_mtime
    bruto = json.loads(caminho.read_text(encoding="utf-8"))

    tonalidade_ativa = str(bruto.get("tonalidade_ativa") or "").strip()
    arq_tonalidade = _resolver_arquivo_tonalidade(tonalidade_ativa) if tonalidade_ativa else None
    if arq_tonalidade is not None and arq_tonalidade.is_file():
        mtime_ton = arq_tonalidade.stat().st_mtime
        chave = (str(caminho), mtime_base, str(arq_tonalidade), mtime_ton)
    else:
        arq_tonalidade = None
        chave = (str(caminho), mtime_base, "", 0.0)

    if _CACHE["chave"] == chave:
        return _CACHE["enarmonias"], _CACHE["acordes"]

    fonte = json.loads(arq_tonalidade.read_text(encoding="utf-8")) if arq_tonalidade else bruto
    enarmonias = {str(k): str(v) for k, v in (fonte.get("enarmonias") or {}).items()}
    acordes: dict[str, DefinicaoAcorde] = {}
    for chave_ac, info in (fonte.get("acordes") or {}).items():
        notas = tuple(
            NotaAcorde(
                nome=str(n["nome"]),
                funcao=str(n.get("funcao", "")),
                funcao_harmonica=str(n.get("funcaoHarmonica", "")),
            )
            for n in (info.get("notas") or [])
        )
        acordes[str(chave_ac)] = DefinicaoAcorde(
            acorde=str(info.get("acorde") or chave_ac),
            tonalidade=str(info.get("tonalidade") or ""),
            notas=notas,
        )

    _CACHE["chave"] = chave
    _CACHE["enarmonias"] = enarmonias
    _CACHE["acordes"] = acordes
    _CACHE["duracao_minima_acorde_s"] = max(0.0, float(bruto.get("duracao_minima_acorde_s") or 0.0))
    return enarmonias, acordes


def obter_duracao_minima_acorde_s(caminho: Path = _BASE_PATH) -> float:
    carregar_base_acordes(caminho)
    return float(_CACHE["duracao_minima_acorde_s"])


def _normalizar_nota(nota: str, enarmonias: dict[str, str]) -> str:
    atual = nota.strip()
    visitados = {atual}
    while atual in enarmonias:
        proximo = enarmonias[atual]
        if proximo in visitados:
            return min(visitados, key=lambda x: (len(x), x))
        visitados.add(proximo)
        atual = proximo
    return atual


def _raiz_simples(acorde: str) -> str:
    texto = (acorde or "N").strip()
    if not texto or texto == "N":
        return "N"
    if len(texto) >= 2 and texto[1] in ("#", "b"):
        return texto[:2]
    return texto[:1]


def comparar_acordes(acorde_chordino: str, acorde_btc: str) -> dict[str, Any]:
    """Compara dois acordes usando a base local de notas e funções harmônicas."""
    c_ch = (acorde_chordino or "N").strip()
    c_btc = (acorde_btc or "N").strip()

    if c_ch == c_btc:
        print(
            f"[HARMONIA:COMPARAR] chordino={c_ch} btc={c_btc} -> origem=exato acordoPct=100",
            flush=True,
        )
        return {"acordoPct": 100, "origem": "exato", "notasComuns": []}

    enarmonias, acordes = carregar_base_acordes()
    def_ch = acordes.get(c_ch)
    def_btc = acordes.get(c_btc)

    if def_ch is not None and def_btc is not None:
        notas_ch = {_normalizar_nota(n.nome, enarmonias) for n in def_ch.notas}
        notas_btc = {_normalizar_nota(n.nome, enarmonias) for n in def_btc.notas}
        uniao = notas_ch | notas_btc
        comuns = sorted(notas_ch & notas_btc)
        if not uniao:
            print(
                f"[HARMONIA:COMPARAR] chordino={c_ch} (tonalidade={def_ch.tonalidade}, notas={sorted(notas_ch)}) "
                f"btc={c_btc} (tonalidade={def_btc.tonalidade}, notas={sorted(notas_btc)}) -> "
                f"origem=base uniao_vazia acordoPct=0",
                flush=True,
            )
            return {"acordoPct": 0, "origem": "base", "notasComuns": [], "tonalidades": (def_ch.tonalidade, def_btc.tonalidade)}

        # === PONTO DE CÁLCULO DA COMPARAÇÃO ===
        # Personalize aqui a fórmula usando `def_ch.notas`, `def_btc.notas`, `n.funcao` e `n.funcao_harmonica`.
        acordo = round(100 * len(comuns) / len(uniao))
        print(
            f"[HARMONIA:COMPARAR] chordino={c_ch} (tonalidade={def_ch.tonalidade}, notas={sorted(notas_ch)}) "
            f"btc={c_btc} (tonalidade={def_btc.tonalidade}, notas={sorted(notas_btc)}) -> "
            f"origem=base notasComuns={comuns} acordoPct={acordo}",
            flush=True,
        )
        return {
            "acordoPct": acordo,
            "origem": "base",
            "notasComuns": comuns,
            "tonalidades": (def_ch.tonalidade, def_btc.tonalidade),
        }

    # Fallback para acordes ainda não cadastrados no arquivo de tonalidade ativo
    raiz_ch = _normalizar_nota(_raiz_simples(c_ch), enarmonias)
    raiz_btc = _normalizar_nota(_raiz_simples(c_btc), enarmonias)
    acordo_fb = 75 if (raiz_ch != "N" and raiz_ch == raiz_btc) else 0
    print(
        f"[HARMONIA:COMPARAR] chordino={c_ch} (cadastrado={def_ch is not None}, raiz={raiz_ch}) "
        f"btc={c_btc} (cadastrado={def_btc is not None}, raiz={raiz_btc}) -> "
        f"origem=fallback acordoPct={acordo_fb}",
        flush=True,
    )
    return {"acordoPct": acordo_fb, "origem": "fallback", "notasComuns": []}
