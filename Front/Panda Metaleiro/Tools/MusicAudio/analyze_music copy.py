"""
CLI de análise musical (100% CPU) para o ecossistema Maestrini Dev / Panda.

Suporta SwiftF0, PESTO, Chordino (via sonic-annotator + nnls-chroma), BTC (BTC-ISMIR19)
e Basic Pitch, recebendo áudio WAV via stdin (ou --wav) e emitindo um único objeto
JSON (schema_version 1.0) em stdout.
"""

from __future__ import annotations

import argparse
import contextlib
import csv
import hashlib
import io
import json
import math
import os
import pickle
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any

# Checkpoints BTC locais inspecionados na baseline. Apenas esses pesos precisam do escalar
# NumPy legado e recebem a extensão da lista restrita de tipos durante a leitura.
TRUSTED_LEGACY_BTC_SHA256 = frozenset({
    "71c2c5db17e8c43b8a9a9da5db36ef2d667158c07a214eba16344c154c00bf54",
    "1673d23f8f9a55ae7f9e8b80a51da616debb22675b8d8b67ea6ce0ef37b0ab51",
})
MAXIMUM_INPUT_BYTES = 256 * 1024 * 1024

# =============================================================================
# 01. CONFIGURAÇÕES GERAIS DE EXECUÇÃO
# =============================================================================

VERSAO_ESQUEMA_JSON = "1.0"  # 01.01
MODO_PADRAO = "full"  # 01.02
MOTORES_EXPLICITOS_PADRAO = ""  # 01.03
CAMINHO_WAV_PADRAO = ""  # 01.04

MOTORES_POR_MODO = {
    # Verificação de disponibilidade; não executa inferência musical.
    "health": (),
    # Detecção monofônica de frequência fundamental (SwiftF0 e PESTO).
    "tuner": ("swiftf0", "pesto"),
    # Reconhecimento harmônico (Chordino e BTC).
    "chords": ("chordino", "btc"),
    # Transcrição musical polifônica (Basic Pitch).
    "transcribe": ("basic_pitch",),
    # Análise musical completa (todos os cinco motores).
    "full": ("swiftf0", "pesto", "chordino", "btc", "basic_pitch"),
}  # 01.05

CAMINHO_REPOSITORIO_BTC = "/home/mestrinari/AI-LAB/repos/BTC-ISMIR19"  # 01.06
CAMINHO_CHECKPOINT_BTC = "/mnt/d/Laboratorio/03-Inteligencia-Artificial/Modelos/Audio/BTC/btc_model_large_voca.pt"  # 01.07
CAMINHO_SONIC_ANNOTATOR = "/usr/local/bin/sonic-annotator"  # 01.08
CAMINHO_PLUGINS_VAMP = "/usr/local/lib/vamp"  # 01.09

# Detalhes de configuração (01.01 - 01.09):
#   01.01 VERSAO_ESQUEMA_JSON: contrato JSON do Panda; alterar exige migração.
#   01.02 MODO_PADRAO: health | tuner | chords | transcribe | full.
#   01.03 MOTORES_EXPLICITOS_PADRAO: vazio usa o modo; ex.: "swiftf0,basic_pitch".
#   01.04 CAMINHO_WAV_PADRAO: vazio lê WAV via stdin; inválido falha no load.
#   01.05 MOTORES_POR_MODO: alterar impacta latência, CPU e chaves do JSON.
#   01.06 CAMINHO_REPOSITORIO_BTC: código-fonte do BTC-ISMIR19.
#   01.07 CAMINHO_CHECKPOINT_BTC: pesos compatíveis com arquitetura e vocabulário.
#   01.08 CAMINHO_SONIC_ANNOTATOR: executável para subprocesso do Chordino.
#   01.09 CAMINHO_PLUGINS_VAMP: base para VAMP_PATH (nnls-chroma).

# =============================================================================
# 02. PRÉ-PROCESSAMENTO DO ÁUDIO (SwiftF0 e PESTO)
# =============================================================================

ATIVAR_FILTRO_PASSA_ALTAS = True  # True atenua rumble/DC; False preserva graves extremos.
FREQUENCIA_CORTE_PASSA_ALTAS_HZ = 55.0  # Corte Butterworth; subir atenua mais graves.
ORDEM_FILTRO_PASSA_ALTAS = 4  # sosfiltfilt sem defasagem líquida; mais borda.
MINIMO_AMOSTRAS_PARA_FILTRAGEM = 32  # Evita falha de preenchimento em trechos curtos.
FATOR_MINIMO_TAXA_AMOSTRAGEM_PARA_FILTRO = 2.5  # Ignora filtro se sr <= cutoff * fator.

# =============================================================================
# 03. AFINADOR — FILTRAGEM E PÓS-PROCESSAMENTO DO PITCH
# =============================================================================

FREQUENCIA_MINIMA_PITCH_HZ = 40.0  # Limite exclusivo pós-inferência (B0 ~30.87, E1 ~41.20).
FREQUENCIA_MAXIMA_PITCH_HZ = 2000.0  # Limite exclusivo pós-inferência.
CONFIANCA_MINIMA_PITCH_PADRAO = 0.5  # Fallback; SwiftF0 e PESTO usam limiares próprios.
LIMITE_FRAMES_PITCH_JSON = 250  # Amostragem uniforme após mediana e confiança média.

# =============================================================================
# 04. SWIFTF0 — DETECÇÃO DE FREQUÊNCIA FUNDAMENTAL
# =============================================================================

TAXA_AMOSTRAGEM_SWIFTF0_HZ = 16000  # Manter 16 kHz para preservar fluxo original.
CONFIANCA_MINIMA_SWIFTF0 = 0.5  # Faixa usual 0.0-1.0.
PARAMETROS_ADICIONAIS_SWIFTF0: dict[str, Any] = {}  # Kwargs extras de SwiftF0().

# =============================================================================
# 05. PESTO — DETECÇÃO DE FREQUÊNCIA FUNDAMENTAL
# =============================================================================

CONFIANCA_MINIMA_PESTO = 0.5  # Não presumir equivalência estatística com SwiftF0.
UNIDADE_TEMPO_PESTO = "auto"  # "auto" | "ms" | "s".
FATOR_DETECCAO_TEMPO_PESTO_EM_MS = 5.0  # Usado apenas quando UNIDADE_TEMPO_PESTO == "auto".
PARAMETROS_ADICIONAIS_PESTO: dict[str, Any] = {}  # Omitir convert_to_freq.

# =============================================================================
# 06. CHORDINO — RECONHECIMENTO HARMÔNICO
# =============================================================================

IDENTIFICADOR_PLUGIN_CHORDINO = "vamp:nnls-chroma:chordino"
IDENTIFICADOR_SAIDA_CHORDINO = "vamp:nnls-chroma:chordino:simplechord"
TEMPO_LIMITE_HEALTH_CHORDINO_S = 150
TEMPO_LIMITE_ANALISE_CHORDINO_S = 1200
ROTULO_SEM_ACORDE = "N"
UNIFICAR_ACORDES_CONSECUTIVOS = True  # C [0-1s] + C [1-2s] -> C [0-2s].

# =============================================================================
# 07. BTC — MODELO NEURAL DE RECONHECIMENTO DE ACORDES
# =============================================================================

ARQUIVO_CONFIGURACAO_BTC = "run_config.yaml"
VOCABULARIO_BTC = "auto"  # "auto" | "25" | "170".
MARCADOR_CHECKPOINT_VOCABULARIO_AMPLIADO = "large_voca"
QUANTIDADE_ACORDES_BTC_AMPLIADO = 170
QUANTIDADE_ACORDES_BTC_REDUZIDO = 25
DISPOSITIVO_BTC = "cpu"  # Manter "cpu" para execução 100% CPU.
EPSILON_LOGARITMO_CQT_BTC = 1e-6
VALOR_PREENCHIMENTO_FRAMES_BTC = 0
TOLERANCIA_FINAL_BTC_EM_FRAMES = 1.0

# 07.1. SOBRESCRITA DOS PARÂMETROS ORIGINAIS DO YAML (None = padrão do checkpoint)
TAXA_AMOSTRAGEM_BTC_HZ: int | None = None
SALTO_CQT_BTC_AMOSTRAS: int | None = None
BANDAS_CQT_BTC_POR_OITAVA: int | None = None
QUANTIDADE_BANDAS_CQT_BTC: int | None = None
QUANTIDADE_FRAMES_POR_BLOCO_BTC: int | None = None

# =============================================================================
# 08. BASIC PITCH — TRANSCRIÇÃO MUSICAL POLIFÔNICA
# =============================================================================

CAMINHO_MODELO_BASIC_PITCH = ""
PREFERIR_MODELO_ONNX_BASIC_PITCH = True
LIMITE_NOTAS_BASIC_PITCH_JSON = 2000  # Reporta total_notes e truncated no payload.
PARAMETROS_ADICIONAIS_BASIC_PITCH: dict[str, Any] = {}  # onset_threshold, frame_threshold, etc.


# Fim das configuracoes editaveis.


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Analisador musical CPU (SwiftF0, PESTO, Chordino, BTC, Basic Pitch)")
    parser.add_argument("--mode", choices=tuple(MOTORES_POR_MODO), default=MODO_PADRAO)
    parser.add_argument("--engines", default=MOTORES_EXPLICITOS_PADRAO, help="Lista separada por vírgula: swiftf0,pesto,chordino,btc,basic_pitch")
    parser.add_argument("--wav", default=CAMINHO_WAV_PADRAO, help="Caminho opcional de WAV; se omitido, lê bytes WAV do stdin")
    parser.add_argument("--btc-repo", default=CAMINHO_REPOSITORIO_BTC)
    parser.add_argument("--btc-checkpoint", default=CAMINHO_CHECKPOINT_BTC)
    parser.add_argument("--sonic-annotator", default=CAMINHO_SONIC_ANNOTATOR)
    parser.add_argument("--vamp-path", default=CAMINHO_PLUGINS_VAMP)
    parser.add_argument("--config-json", default="", help="JSON opcional para sobrescrever parâmetros dos motores")
    return parser.parse_args()


def aplicar_configuracao_json(raw_json: str) -> None:
    if not raw_json or not raw_json.strip():
        return
    cfg = json.loads(raw_json)
    if not isinstance(cfg, dict):
        raise ValueError("A configuração dos motores deve ser um objeto JSON.")
    global ATIVAR_FILTRO_PASSA_ALTAS, FREQUENCIA_CORTE_PASSA_ALTAS_HZ, ORDEM_FILTRO_PASSA_ALTAS
    global FREQUENCIA_MINIMA_PITCH_HZ, FREQUENCIA_MAXIMA_PITCH_HZ, CONFIANCA_MINIMA_SWIFTF0, CONFIANCA_MINIMA_PESTO
    global IDENTIFICADOR_SAIDA_CHORDINO, UNIFICAR_ACORDES_CONSECUTIVOS, VOCABULARIO_BTC, TOLERANCIA_FINAL_BTC_EM_FRAMES

    if "enable_highpass" in cfg:
        ATIVAR_FILTRO_PASSA_ALTAS = bool(cfg["enable_highpass"])
    if "highpass_cutoff_hz" in cfg:
        FREQUENCIA_CORTE_PASSA_ALTAS_HZ = float(cfg["highpass_cutoff_hz"])
    if "highpass_order" in cfg:
        ORDEM_FILTRO_PASSA_ALTAS = int(cfg["highpass_order"])
    if "min_pitch_hz" in cfg:
        FREQUENCIA_MINIMA_PITCH_HZ = float(cfg["min_pitch_hz"])
    if "max_pitch_hz" in cfg:
        FREQUENCIA_MAXIMA_PITCH_HZ = float(cfg["max_pitch_hz"])
    if "swiftf0_confidence" in cfg:
        CONFIANCA_MINIMA_SWIFTF0 = float(cfg["swiftf0_confidence"])
    if "pesto_confidence" in cfg:
        CONFIANCA_MINIMA_PESTO = float(cfg["pesto_confidence"])
    if "pesto_step_size_ms" in cfg and float(cfg["pesto_step_size_ms"]) != 10.0:
        PARAMETROS_ADICIONAIS_PESTO["step_size"] = float(cfg["pesto_step_size_ms"])
    if "merge_consecutive_chords" in cfg:
        UNIFICAR_ACORDES_CONSECUTIVOS = bool(cfg["merge_consecutive_chords"])
    if "chordino_output" in cfg:
        saida = str(cfg["chordino_output"])
        if saida == "chordnotes":
            IDENTIFICADOR_SAIDA_CHORDINO = "vamp:nnls-chroma:chordino:chordnotes"
        elif saida == "simplechord":
            IDENTIFICADOR_SAIDA_CHORDINO = "vamp:nnls-chroma:chordino:simplechord"
        else:
            raise ValueError(f"chordino_output inválido: {saida}")
    if "btc_vocabulary" in cfg:
        VOCABULARIO_BTC = str(cfg["btc_vocabulary"])
    if "btc_end_tolerance_frames" in cfg:
        TOLERANCIA_FINAL_BTC_EM_FRAMES = float(cfg["btc_end_tolerance_frames"])
    for dst, src in (
        ("onset_threshold", "basic_pitch_onset"),
        ("frame_threshold", "basic_pitch_frame"),
        ("minimum_note_length", "basic_pitch_min_note_ms"),
        ("melodia_trick", "basic_pitch_melodia_trick"),
        ("minimum_frequency", "basic_pitch_min_freq"),
        ("maximum_frequency", "basic_pitch_max_freq"),
        ("multiple_pitch_bends", "basic_pitch_multiple_pitch_bends"),
    ):
        if src in cfg:
            PARAMETROS_ADICIONAIS_BASIC_PITCH[dst] = cfg[src]


def resolve_requested_engines(mode: str, engines_arg: str) -> set[str]:
    requested = ({part.strip().lower() for part in engines_arg.split(",") if part.strip()}
                 if engines_arg.strip() else set(MOTORES_POR_MODO.get(mode, ())))
    supported = set().union(*MOTORES_POR_MODO.values())
    unknown = requested - supported
    if unknown:
        raise ValueError(f"Motores desconhecidos: {', '.join(sorted(unknown))}.")
    if not requested:
        raise ValueError("Escolha pelo menos um motor para análise.")
    return requested


def check_health(args: argparse.Namespace) -> dict[str, Any]:
    versions: dict[str, str] = {"python": sys.version.split()[0]}
    engines: dict[str, bool] = {
        "swiftf0": False,
        "pesto": False,
        "chordino": False,
        "btc": False,
        "basic_pitch": False,
    }
    warnings: list[str] = []

    try:
        import torch
        versions["torch"] = str(torch.__version__)
    except Exception as exc:
        warnings.append(f"PyTorch indisponível: {exc}")

    try:
        import swift_f0  # noqa: F401
        engines["swiftf0"] = True
    except Exception as exc:
        warnings.append(f"SwiftF0 indisponível: {exc}")

    try:
        import pesto  # noqa: F401
        engines["pesto"] = True
    except Exception as exc:
        warnings.append(f"PESTO indisponível: {exc}")

    try:
        import librosa
        versions["librosa"] = str(librosa.__version__)
        btc_repo_ok = Path(args.btc_repo).is_dir() and (Path(args.btc_repo) / "btc_model.py").is_file()
        btc_ckpt_ok = Path(args.btc_checkpoint).is_file()
        engines["btc"] = btc_repo_ok and btc_ckpt_ok
        if not btc_repo_ok:
            warnings.append(f"Repositório BTC não encontrado em {args.btc_repo}")
        if not btc_ckpt_ok:
            warnings.append(f"Checkpoint BTC não encontrado em {args.btc_checkpoint}")
    except Exception as exc:
        warnings.append(f"Librosa/BTC indisponível: {exc}")

    sonic_bin = shutil.which(args.sonic_annotator) or (args.sonic_annotator if os.path.isfile(args.sonic_annotator) else None)
    if sonic_bin:
        env = os.environ.copy()
        env["VAMP_PATH"] = args.vamp_path
        try:
            proc = subprocess.run([sonic_bin, "-l"], env=env, capture_output=True, text=True, timeout=TEMPO_LIMITE_HEALTH_CHORDINO_S)
            has_chordino = proc.returncode == 0 and IDENTIFICADOR_PLUGIN_CHORDINO.lower() in proc.stdout.lower()
            engines["chordino"] = has_chordino
            if not has_chordino:
                warnings.append("sonic-annotator executou, mas o plugin vamp:nnls-chroma:chordino não foi listado.")
        except Exception as exc:
            warnings.append(f"Falha ao consultar sonic-annotator: {exc}")
    else:
        warnings.append(f"sonic-annotator não encontrado em {args.sonic_annotator}")

    try:
        from basic_pitch import ICASSP_2022_MODEL_PATH
        from basic_pitch.inference import predict  # noqa: F401
        engines["basic_pitch"] = Path(resolver_modelo_basic_pitch(ICASSP_2022_MODEL_PATH)).exists()
    except Exception as exc:
        warnings.append(f"Basic Pitch indisponível: {exc}")

    return {
        "schema_version": VERSAO_ESQUEMA_JSON,
        "ok": any(engines.values()),
        "engines": engines,
        "versions": versions,
        "warnings": warnings,
    }


def load_mono_audio(wav_path: str) -> tuple[Any, int, float]:
    import numpy as np
    import soundfile as sf

    data, sr = sf.read(wav_path, dtype="float32", always_2d=True)
    if len(data) == 0 or sr <= 0 or not np.isfinite(data).all():
        raise ValueError("Áudio vazio ou com amostras inválidas.")
    mono = np.mean(data, axis=1).astype(np.float32)
    duration = float(len(mono) / sr)
    return mono, int(sr), duration


def read_audio_metadata(wav_path: str) -> tuple[int, float]:
    import soundfile as sf

    info = sf.info(wav_path)
    if info.frames <= 0 or info.samplerate <= 0:
        raise ValueError("Áudio vazio ou com taxa de amostragem inválida.")
    return int(info.samplerate), float(info.frames / info.samplerate)


def highpass_filter(mono: Any, sr: int, cutoff_hz: float | None = None) -> Any:
    import numpy as np
    from scipy.signal import butter, sosfiltfilt

    if cutoff_hz is None:
        cutoff_hz = FREQUENCIA_CORTE_PASSA_ALTAS_HZ
    if not ATIVAR_FILTRO_PASSA_ALTAS or len(mono) <= MINIMO_AMOSTRAS_PARA_FILTRAGEM or sr <= cutoff_hz * FATOR_MINIMO_TAXA_AMOSTRAGEM_PARA_FILTRO:
        return mono
    sos = butter(ORDEM_FILTRO_PASSA_ALTAS, cutoff_hz, btype="highpass", fs=sr, output="sos")
    return sosfiltfilt(sos, mono).astype(np.float32)


def resample_audio(mono: Any, src_sr: int, dst_sr: int) -> Any:
    if src_sr == dst_sr:
        return mono
    try:
        import soxr
        return soxr.resample(mono, src_sr, dst_sr).astype("float32")
    except Exception:
        from scipy.signal import resample_poly
        divisor = math.gcd(src_sr, dst_sr)
        return resample_poly(mono, dst_sr // divisor, src_sr // divisor).astype("float32")


def downsample_frames(frames: list[dict[str, float]], limit: int | None = None) -> list[dict[str, float]]:
    if limit is None:
        limit = LIMITE_FRAMES_PITCH_JSON
    if limit == 0:
        return []
    if len(frames) <= limit:
        return frames
    step = len(frames) / limit
    return [frames[int(i * step)] for i in range(limit)]


def summarize_pitch_frames(
    timestamps: list[float],
    pitches: list[float],
    confidences: list[float],
    min_confidence: float = CONFIANCA_MINIMA_PITCH_PADRAO,
) -> tuple[float | None, float, list[dict[str, float]]]:
    import numpy as np

    valid_pitches: list[float] = []
    valid_confs: list[float] = []
    frames: list[dict[str, float]] = []

    for t, f0, conf in zip(timestamps, pitches, confidences):
        if math.isfinite(f0) and math.isfinite(conf) and f0 > FREQUENCIA_MINIMA_PITCH_HZ and f0 < FREQUENCIA_MAXIMA_PITCH_HZ and conf >= min_confidence:
            valid_pitches.append(float(f0))
            valid_confs.append(float(conf))
            frames.append({
                "time_s": round(float(t), CASAS_DECIMAIS_TEMPO_PITCH),
                "hz": round(float(f0), CASAS_DECIMAIS_FREQUENCIA_HZ),
                "confidence": round(float(conf), CASAS_DECIMAIS_CONFIANCA),
            })

    if not valid_pitches:
        return None, 0.0, []

    median_hz = float(np.median(valid_pitches))
    mean_conf = float(np.mean(valid_confs))
    return round(median_hz, CASAS_DECIMAIS_FREQUENCIA_HZ), round(mean_conf, CASAS_DECIMAIS_CONFIANCA), downsample_frames(frames)


def run_swiftf0(filtered_mono: Any, sr: int) -> dict[str, Any]:
    started = time.perf_counter()
    from swift_f0 import SwiftF0

    audio_swiftf0 = resample_audio(filtered_mono, sr, TAXA_AMOSTRAGEM_SWIFTF0_HZ)
    detector = SwiftF0(**PARAMETROS_ADICIONAIS_SWIFTF0)
    res = detector.detect(audio_swiftf0, TAXA_AMOSTRAGEM_SWIFTF0_HZ)

    timestamps = [float(x) for x in res.timestamps]
    pitches = [float(x) for x in res.pitch_hz]
    confs = [float(x) for x in res.confidence]
    median_hz, mean_conf, frames = summarize_pitch_frames(timestamps, pitches, confs, min_confidence=CONFIANCA_MINIMA_SWIFTF0)

    return {
        "engine": "swiftf0",
        "median_hz": median_hz,
        "confidence": mean_conf,
        "latency_ms": round((time.perf_counter() - started) * 1000.0, CASAS_DECIMAIS_LATENCIA_MS),
        "frames": frames,
    }


def run_pesto(filtered_mono: Any, sr: int) -> dict[str, Any]:
    started = time.perf_counter()
    import torch
    import pesto

    tensor = torch.from_numpy(filtered_mono).unsqueeze(0).to(dtype=torch.float32)
    timesteps, pitch, confidence, _ = pesto.predict(tensor, sr, convert_to_freq=True, **PARAMETROS_ADICIONAIS_PESTO)

    def to_list(value: Any) -> list[float]:
        if hasattr(value, "detach"):
            value = value.detach().cpu().numpy()
        return [float(x) for x in value.reshape(-1)]

    ts_list = to_list(timesteps)
    # pesto pode retornar timesteps em ms ou s dependendo da versão; se > duração estimada * 2, converte de ms para s
    duration_s = len(filtered_mono) / float(sr) if sr > 0 else 0.0
    if UNIDADE_TEMPO_PESTO == "ms" or (UNIDADE_TEMPO_PESTO == "auto" and ts_list and duration_s > 0 and ts_list[-1] > duration_s * FATOR_DETECCAO_TEMPO_PESTO_EM_MS):
        ts_list = [t / 1000.0 for t in ts_list]

    median_hz, mean_conf, frames = summarize_pitch_frames(
        ts_list, to_list(pitch), to_list(confidence), min_confidence=CONFIANCA_MINIMA_PESTO
    )

    return {
        "engine": "pesto",
        "median_hz": median_hz,
        "confidence": mean_conf,
        "latency_ms": round((time.perf_counter() - started) * 1000.0, CASAS_DECIMAIS_LATENCIA_MS),
        "frames": frames,
    }


def merge_chord_events(events: list[tuple[float, str]], total_duration: float) -> list[dict[str, Any]]:
    if not events:
        return []

    events.sort(key=lambda item: item[0])
    segments: list[dict[str, Any]] = []
    for idx, (start, label) in enumerate(events):
        end = events[idx + 1][0] if idx + 1 < len(events) else max(total_duration, start)
        if end <= start +1:
            continue
        clean_label = label.strip() or ROTULO_SEM_ACORDE
        if UNIFICAR_ACORDES_CONSECUTIVOS and segments and segments[-1]["chord"] == clean_label:
            segments[-1]["end"] = round(float(end), CASAS_DECIMAIS_TEMPO_SEGMENTOS)
        else:
            segments.append({
                "chord": clean_label,
                "start": round(float(start), CASAS_DECIMAIS_TEMPO_SEGMENTOS),
                "end": round(float(end), CASAS_DECIMAIS_TEMPO_SEGMENTOS),
            })
    return segments


def run_chordino(wav_path: str, total_duration: float, sonic_bin: str, vamp_path: str) -> dict[str, Any]:
    started = time.perf_counter()
    env = os.environ.copy()
    env["VAMP_PATH"] = vamp_path

    proc = subprocess.run(
        [sonic_bin, "-d", IDENTIFICADOR_SAIDA_CHORDINO, "-w", "csv", "--csv-stdout", wav_path],
        env=env,
        capture_output=True,
        text=True,
        timeout=TEMPO_LIMITE_ANALISE_CHORDINO_S,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"sonic-annotator retornou código {proc.returncode}: {proc.stderr.strip()}")

    events: list[tuple[float, str]] = []
    reader = csv.reader(io.StringIO(proc.stdout))
    is_chordnotes = IDENTIFICADOR_SAIDA_CHORDINO.endswith(":chordnotes")
    grouped_notes: dict[float, list[str]] = {}
    for row in reader:
        if is_chordnotes and len(row) >= 4:
            try:
                ts = float(row[1])
                midi_val = int(round(float(row[3])))
                if not math.isfinite(ts) or not (0 <= midi_val <= 127):
                    continue
                grouped_notes.setdefault(round(ts, 4), []).append(midi_to_note_name(midi_val))
            except ValueError:
                continue
            continue
        if len(row) == 2:
            ts_str, label = row[0], row[1]
        elif len(row) >= 3:
            ts_str, label = row[1], row[2]
        else:
            continue
        try:
            ts = float(ts_str)
            if math.isfinite(ts):
                events.append((ts, label))
        except ValueError:
            continue
    if is_chordnotes and grouped_notes:
        for ts in sorted(grouped_notes):
            events.append((ts, "+".join(dict.fromkeys(grouped_notes[ts]))))

    return {
        "engine": "chordino",
        "latency_ms": round((time.perf_counter() - started) * 1000.0, CASAS_DECIMAIS_LATENCIA_MS),
        "segments": merge_chord_events(events, total_duration),
    }


def load_btc_checkpoint(path: Path, torch: Any, np: Any) -> dict[str, Any]:
    with path.open("rb") as checkpoint:
        digest = hashlib.file_digest(checkpoint, "sha256").hexdigest()
        checkpoint.seek(0)
        try:
            if digest in TRUSTED_LEGACY_BTC_SHA256:
                # Load the exact bytes that were verified even if the open file is modified in place.
                verified = checkpoint.read(16 * 1024 * 1024 + 1)
                if hashlib.sha256(verified).hexdigest() != digest:
                    raise ValueError("O checkpoint BTC foi alterado durante a verificação.")
                multiarray = getattr(getattr(np, "_core", None), "multiarray", None)
                if multiarray is None:
                    multiarray = np.core.multiarray
                types = [(multiarray.scalar, "numpy.core.multiarray.scalar"),
                         np.dtype, type(np.dtype(np.float64))]
                with torch.serialization.safe_globals(types):
                    return torch.load(io.BytesIO(verified), map_location=DISPOSITIVO_BTC, weights_only=True)
            return torch.load(checkpoint, map_location=DISPOSITIVO_BTC, weights_only=True)
        except (pickle.UnpicklingError, RuntimeError) as exc:
            raise ValueError("O checkpoint BTC foi rejeitado pelo carregamento restrito. "
                             "Use os pesos verificados do Panda ou um checkpoint compatível.") from exc


def run_btc(wav_path: str, total_duration: float, btc_repo: str, btc_checkpoint: str) -> dict[str, Any]:
    started = time.perf_counter()
    import librosa
    import numpy as np
    import torch

    if not hasattr(np, "float"):
        np.float = float  # type: ignore[attr-defined]
    if not hasattr(np, "int"):
        np.int = int  # type: ignore[attr-defined]

    import types
    import yaml

    if btc_repo not in sys.path:
        sys.path.insert(0, btc_repo)

    from btc_model import BTC_model
    from utils.mir_eval_modules import idx2chord, idx2voca_chord

    config_path = Path(btc_repo) / ARQUIVO_CONFIGURACAO_BTC
    with open(config_path, "r", encoding="utf-8") as cfg_file:
        raw_cfg = yaml.safe_load(cfg_file)
    config = types.SimpleNamespace(**raw_cfg)
    for grupo, chave, valor in (
        (config.mp3, "song_hz", TAXA_AMOSTRAGEM_BTC_HZ),
        (config.feature, "hop_length", SALTO_CQT_BTC_AMOSTRAS),
        (config.feature, "bins_per_octave", BANDAS_CQT_BTC_POR_OITAVA),
        (config.feature, "n_bins", QUANTIDADE_BANDAS_CQT_BTC),
        (config.model, "timestep", QUANTIDADE_FRAMES_POR_BLOCO_BTC),
    ):
        if valor is not None:
            grupo[chave] = valor
    large_voca = (MARCADOR_CHECKPOINT_VOCABULARIO_AMPLIADO in Path(btc_checkpoint).name.lower() if VOCABULARIO_BTC == "auto" else VOCABULARIO_BTC == "170")
    if large_voca:
        config.model["num_chords"] = QUANTIDADE_ACORDES_BTC_AMPLIADO
        idx_map = idx2voca_chord()
    else:
        config.model["num_chords"] = QUANTIDADE_ACORDES_BTC_REDUZIDO
        idx_map = idx2chord

    checkpoint = load_btc_checkpoint(Path(btc_checkpoint), torch, np)
    if not isinstance(checkpoint, dict) or not isinstance(checkpoint.get("model"), dict):
        raise ValueError("O checkpoint BTC não contém os pesos do modelo.")
    for key, tensor in checkpoint["model"].items():
        if key.endswith("output_layer.weight") and hasattr(tensor, "shape") and len(tensor.shape) >= 1:
            expected_classes = int(tensor.shape[0])
            if expected_classes != config.model["num_chords"]:
                raise ValueError(
                    f"O checkpoint BTC possui {expected_classes} classes, mas o vocabulário configurado exige {config.model['num_chords']}. "
                    "Use 'auto' ou '170', ou configure um checkpoint compatível."
                )
            break
    mean = float(checkpoint["mean"])
    std = float(checkpoint["std"])
    if not math.isfinite(mean) or not math.isfinite(std) or std <= 0:
        raise ValueError("O checkpoint BTC contém estatísticas de normalização inválidas.")

    model = BTC_model(config=config.model).to(DISPOSITIVO_BTC)
    model.load_state_dict(checkpoint["model"])
    model.eval()

    sr = int(config.mp3["song_hz"])
    hop_length = int(config.feature["hop_length"])
    bins_per_octave = int(config.feature["bins_per_octave"])
    n_bins = int(config.feature["n_bins"])
    timestep = int(config.model["timestep"])

    y, _ = librosa.load(wav_path, sr=sr, mono=True)
    # CQT compatível com librosa >= 0.10 e numpy < 2
    feature = np.abs(librosa.cqt(y, sr=sr, hop_length=hop_length, n_bins=n_bins, bins_per_octave=bins_per_octave))
    feature = np.log(feature + EPSILON_LOGARITMO_CQT_BTC).T
    feature = (feature - mean) / std
    frame_duration = hop_length / float(sr)

    num_pad = timestep - (feature.shape[0] % timestep) if feature.shape[0] % timestep != 0 else 0
    if num_pad > 0:
        feature = np.pad(feature, ((0, num_pad), (0, 0)), mode="constant", constant_values=VALOR_PREENCHIMENTO_FRAMES_BTC)

    events: list[tuple[float, str]] = []
    prev_chord: int | None = None
    with torch.no_grad():
        for offset in range(0, feature.shape[0], timestep):
            chunk = torch.from_numpy(feature[offset : offset + timestep]).unsqueeze(0).to(dtype=torch.float32)
            attn_out = model.self_attn_layers(chunk)
            prediction = attn_out[0] if isinstance(attn_out, tuple) else attn_out
            out = model.output_layer(prediction)
            first = out[0] if isinstance(out, tuple) else out
            preds = (torch.argmax(first, dim=-1) if first.ndim == 3 else first).squeeze(0).cpu().numpy()
            for local_idx, chord_idx in enumerate(preds):
                global_frame = offset + local_idx
                time_s = global_frame * frame_duration
                if time_s > total_duration + frame_duration * TOLERANCIA_FINAL_BTC_EM_FRAMES:
                    break
                chord_int = int(chord_idx)
                if prev_chord != chord_int:
                    events.append((time_s, idx_map[chord_int]))
                    prev_chord = chord_int

    return {
        "engine": "btc",
        "vocabulary": str(config.model["num_chords"]),
        "latency_ms": round((time.perf_counter() - started) * 1000.0, CASAS_DECIMAIS_LATENCIA_MS),
        "segments": merge_chord_events(events, total_duration),
    }


def midi_to_note_name(midi: int) -> str:
    names = NOMES_NOTAS_MIDI
    octave = (midi // 12) - 1
    return f"{names[midi % 12]}{octave}"


def resolver_modelo_basic_pitch(modelo_padrao: Any) -> str:
    if CAMINHO_MODELO_BASIC_PITCH:
        return CAMINHO_MODELO_BASIC_PITCH
    candidato = Path(str(modelo_padrao) + ".onnx")
    if PREFERIR_MODELO_ONNX_BASIC_PITCH and candidato.is_file():
        return str(candidato)
    return str(modelo_padrao)


def run_basic_pitch(wav_path: str) -> dict[str, Any]:
    started = time.perf_counter()
    import contextlib
    from basic_pitch import ICASSP_2022_MODEL_PATH
    from basic_pitch.inference import predict

    model_path = resolver_modelo_basic_pitch(ICASSP_2022_MODEL_PATH)
    with contextlib.redirect_stdout(sys.stderr):
        _, _, note_events = predict(wav_path, model_or_model_path=model_path, **PARAMETROS_ADICIONAIS_BASIC_PITCH)

    notes: list[dict[str, Any]] = []
    sorted_events = sorted(note_events, key=lambda item: float(item[0]))
    total_valid = 0
    for event in sorted_events:
        start_s = float(event[0])
        end_s = float(event[1])
        midi = int(event[2])
        amplitude = float(event[3])
        if not (math.isfinite(start_s) and math.isfinite(end_s) and math.isfinite(amplitude)):
            continue
        if not (0 <= midi <= 127):
            continue
        start_r = round(start_s, CASAS_DECIMAIS_TEMPO_SEGMENTOS)
        end_r = round(end_s, CASAS_DECIMAIS_TEMPO_SEGMENTOS)
        if end_r <= start_r:
            continue
        total_valid += 1
        if len(notes) >= LIMITE_NOTAS_BASIC_PITCH_JSON:
            continue
        notes.append({
            "start": start_r,
            "end": end_r,
            "midi": midi,
            "note": midi_to_note_name(midi),
            "amplitude": round(amplitude, CASAS_DECIMAIS_AMPLITUDE_NOTAS),
        })

    return {
        "engine": "basic_pitch",
        "latency_ms": round((time.perf_counter() - started) * 1000.0, CASAS_DECIMAIS_LATENCIA_MS),
        "notes": notes,
        "total_notes": total_valid,
        "truncated": total_valid > len(notes),
    }


def main() -> int:
    os.environ.setdefault("CUDA_VISIBLE_DEVICES", "")
    args = parse_args()
    try:
        aplicar_configuracao_json(args.config_json)
        if LIMITE_FRAMES_PITCH_JSON < 0 or LIMITE_NOTAS_BASIC_PITCH_JSON < 0:
            raise ValueError("Limites de saida devem ser nao negativos.")
        if UNIDADE_TEMPO_PESTO not in ("auto", "ms", "s"):
            raise ValueError("Unidade de tempo PESTO invalida.")
        if VOCABULARIO_BTC not in ("auto", "25", "170"):
            raise ValueError("Vocabulario BTC invalido.")
        requested = resolve_requested_engines(args.mode, args.engines) if args.mode != "health" else set()
    except (ValueError, TypeError, OverflowError) as exc:
        return report_analysis_failure("InvalidConfiguration", str(exc), exit_code=2)

    if args.mode == "health":
        with contextlib.redirect_stdout(sys.stderr):
            health = check_health(args)
        print(json.dumps(health, ensure_ascii=False))
        return 0

    temp_wav: str | None = None
    try:
        if args.wav:
            wav_path = args.wav
        else:
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as handle:
                temp_wav = handle.name
                received = 0
                while chunk := sys.stdin.buffer.read(64 * 1024):
                    received += len(chunk)
                    if received > MAXIMUM_INPUT_BYTES:
                        raise ValueError("O WAV recebido excede 256 MiB.")
                    handle.write(chunk)
            if received == 0:
                raise ValueError("Nenhum byte WAV recebido em stdin.")
            wav_path = temp_wav

        needs_pitch_filter = bool(requested & {"swiftf0", "pesto"})
        with contextlib.redirect_stdout(sys.stderr):
            if needs_pitch_filter:
                mono, sr, duration = load_mono_audio(wav_path)
                filtered = highpass_filter(mono, sr)
            else:
                sr, duration = read_audio_metadata(wav_path)
                filtered = None

        warnings: list[str] = []
        pitch_engines: dict[str, Any] = {}
        chord_engines: dict[str, Any] = {}
        transcription_result: dict[str, Any] | None = None
        engine_status: dict[str, str] = {}

        for name, label, group, run in (
            ("swiftf0", "SwiftF0", pitch_engines, lambda: run_swiftf0(filtered, sr)),
            ("pesto", "PESTO", pitch_engines, lambda: run_pesto(filtered, sr)),
            ("chordino", "Chordino", chord_engines,
             lambda: run_chordino(wav_path, duration, args.sonic_annotator, args.vamp_path)),
            ("btc", "BTC", chord_engines, lambda: run_btc(wav_path, duration, args.btc_repo, args.btc_checkpoint)),
            ("basic_pitch", "Basic Pitch", None, lambda: run_basic_pitch(wav_path)),
        ):
            if name not in requested:
                continue
            try:
                with contextlib.redirect_stdout(sys.stderr):
                    result = run()
                if group is None:
                    transcription_result = result
                else:
                    group[name] = result
                engine_status[name] = "Completed"
            except Exception as exc:
                engine_status[name] = "MissingDependency" if isinstance(exc, (ImportError, FileNotFoundError)) else "Failed"
                warnings.append(f"{label} falhou: {exc}")

        completed = sum(status == "Completed" for status in engine_status.values())
        if completed == len(requested):
            status = "Completed"
        elif completed:
            status = "PartialSuccess"
        elif all(status == "MissingDependency" for status in engine_status.values()):
            status = "MissingDependency"
        else:
            status = "Failed"

        payload = {
            "schema_version": VERSAO_ESQUEMA_JSON,
            "status": status,
            "engine_status": engine_status,
            "sample_rate": sr,
            "duration_s": round(duration, CASAS_DECIMAIS_DURACAO_AUDIO),
            "tuner": {"engines": pitch_engines} if pitch_engines else None,
            "chords": {"engines": chord_engines} if chord_engines else None,
            "transcription": transcription_result,
            "warnings": warnings,
        }
        print(json.dumps(payload, ensure_ascii=False, allow_nan=False))
        return 0 if completed else 1
    except ImportError as exc:
        return report_analysis_failure("MissingDependency", f"Dependência de áudio indisponível: {exc}")
    except (ValueError, OSError, RuntimeError) as exc:
        return report_analysis_failure("Failed", f"Não foi possível preparar o áudio: {exc}")
    finally:
        if temp_wav and os.path.exists(temp_wav):
            try:
                os.unlink(temp_wav)
            except OSError:
                pass


def report_analysis_failure(status: str, warning: str, exit_code: int = 1) -> int:
    print(json.dumps({
        "schema_version": VERSAO_ESQUEMA_JSON,
        "status": status,
        "engine_status": {},
        "warnings": [warning],
    }, ensure_ascii=False))
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())

