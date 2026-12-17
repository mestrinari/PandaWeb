"""Módulo de regras harmônicas customizáveis."""
from .comparador import (
    DefinicaoAcorde,
    NotaAcorde,
    carregar_base_acordes,
    comparar_acordes,
    obter_duracao_minima_acorde_s,
)

__all__ = [
    "DefinicaoAcorde",
    "NotaAcorde",
    "carregar_base_acordes",
    "comparar_acordes",
    "obter_duracao_minima_acorde_s",
]
