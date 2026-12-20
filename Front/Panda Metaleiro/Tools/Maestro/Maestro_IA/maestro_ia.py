"""Maestro IA CPU: configuração compartilhada pela CLI e pelo notebook.

Importar não carrega modelos. A CLI emite exatamente um JSON em stdout;
mensagens das bibliotecas vão para stderr. Python >= 3.11.
"""
from __future__ import annotations

import argparse
import contextlib
import csv
import hashlib
import importlib
import inspect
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
from copy import deepcopy
from pathlib import Path
from typing import Any, Callable, Iterator

ROOT = Path(__file__).resolve().parent
DEFAULT_CONFIG = ROOT / "config.json"
SCHEMA_PATH = ROOT / "config.schema.json"
ENGINES = ("swiftf0", "pesto", "chordino", "btc", "basicPitch")
EXTERNAL_NAMES = {**{key: key for key in ENGINES}, "basicPitch": "basic_pitch"}
# Não são parâmetros de calibração. A lista de confiança e weights_only são invariantes.
TRUSTED_LEGACY_BTC_SHA256 = frozenset({
    "71c2c5db17e8c43b8a9a9da5db36ef2d667158c07a214eba16344c154c00bf54",
    "1673d23f8f9a55ae7f9e8b80a51da616debb22675b8d8b67ea6ce0ef37b0ab51",
})
TRUSTED_CHECKPOINT_MAX_BYTES = 16 * 1024 * 1024
ARGUMENT_MAPS = {"constructorArguments", "predictArguments"}

class ConfigurationError(ValueError):
    pass

def _pairs(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ConfigurationError(f"Chave JSON duplicada: {key}")
        result[key] = value
    return result

def _bad_number(value: str) -> None:
    raise ConfigurationError(f"Número JSON inválido: {value}")

def parse_json(raw: str) -> Any:
    try:
        value = json.loads(raw, object_pairs_hook=_pairs, parse_constant=_bad_number)
    except json.JSONDecodeError as exc:
        raise ConfigurationError(str(exc)) from exc
    _assert_finite(value)
    return value

def _assert_finite(value: Any) -> None:
    if isinstance(value, float) and not math.isfinite(value):
        raise ConfigurationError("Números não finitos não são aceitos.")
    if isinstance(value, dict):
        for item in value.values():
            _assert_finite(item)
    elif isinstance(value, list):
        for item in value:
            _assert_finite(item)

def read_json(path: str | Path) -> Any:
    return parse_json(Path(path).read_text(encoding="utf-8"))

def _validate(instance: Any, schema: dict[str, Any]) -> None:
    try:
        from jsonschema import Draft202012Validator, validators
    except ImportError as exc:
        raise ConfigurationError("Instale jsonschema no ambiente Python.") from exc
    _assert_finite(instance)
    # JSON Schema aceita 1.0 como integer matemático; as APIs Python esperam int.
    # Exige a representação integral no JSON para impedir falhas tardias no runtime.
    checker = Draft202012Validator.TYPE_CHECKER.redefine("integer", lambda _, value: type(value) is int)
    strict_validator = validators.extend(Draft202012Validator, type_checker=checker)
    validator = strict_validator(schema)
    errors = sorted(validator.iter_errors(instance), key=lambda e: tuple(map(str, e.absolute_path)))
    if errors:
        message = "; ".join(
            f"{'.'.join(map(str, error.absolute_path)) or '<raiz>'}: {error.message}"
            for error in errors[:8]
        )
        raise ConfigurationError(message)

def merge(base: dict[str, Any], patch: dict[str, Any]) -> dict[str, Any]:
    """Objetos são mesclados, listas e mapas de argumentos nativos são substituídos."""
    result = deepcopy(base)
    for key, value in patch.items():
        if key not in ARGUMENT_MAPS and isinstance(value, dict) and isinstance(result.get(key), dict):
            result[key] = merge(result[key], value)
        else:
            result[key] = deepcopy(value)
    return result

def merge_instrument_overrides(blocks: list[dict[str, Any]]) -> dict[str, Any]:
    """Não permite dois instrumentos estabelecerem valores conflitantes."""
    def combine(a: dict[str, Any], b: dict[str, Any], prefix: str = "") -> dict[str, Any]:
        out = deepcopy(a)
        for key, value in b.items():
            path = f"{prefix}.{key}" if prefix else key
            if key not in out:
                out[key] = deepcopy(value)
            elif isinstance(value, dict) and isinstance(out[key], dict) and key not in ARGUMENT_MAPS:
                out[key] = combine(out[key], value, path)
            elif out[key] != value:
                raise ConfigurationError(f"Ajustes de instrumentos conflitantes em {path}; use um perfil comum.")
        return out
    result: dict[str, Any] = {}
    for block in blocks:
        result = combine(result, block)
    return result

def normalize_engine(name: str) -> str:
    aliases = {key.lower(): key for key in ENGINES}
    aliases["basic_pitch"] = "basicPitch"
    try:
        return aliases[name.strip().lower()]
    except KeyError as exc:
        raise ConfigurationError(f"Motor desconhecido: {name}") from exc

def validate_effective(cfg: dict[str, Any], schema: dict[str, Any]) -> None:
    _validate(cfg, schema["$defs"]["effective"])
    e = cfg["execution"]
    if e["enginesByMode"]["health"]:
        raise ConfigurationError("health não pode executar motores de análise.")
    if e["mode"] != "health" and not (e["engines"] or e["enginesByMode"][e["mode"]]):
        raise ConfigurationError("Escolha ao menos um motor.")
    pitch = cfg["pitch"]
    if pitch["minHz"] >= pitch["maxHz"]:
        raise ConfigurationError("pitch.minHz deve ser menor que pitch.maxHz.")
    chunk = pitch["chunking"]
    if chunk["overlapSeconds"] >= chunk["coreSeconds"] / 2:
        raise ConfigurationError("Sobreposição deve ser menor que metade do núcleo do bloco.")
    bp = cfg["engines"]["basicPitch"]
    if bp["minFrequencyHz"] is not None and bp["maxFrequencyHz"] is not None and bp["minFrequencyHz"] >= bp["maxFrequencyHz"]:
        raise ConfigurationError("Intervalo de frequência inválido no Basic Pitch.")
    if "convert_to_freq" in cfg["engines"]["pesto"]["predictArguments"] or "step_size" in cfg["engines"]["pesto"]["predictArguments"]:
        raise ConfigurationError("PESTO: use stepSizeMs; convert_to_freq é fixo.")
    reserved = {"model_or_model_path","onset_threshold","frame_threshold","minimum_note_length","melodia_trick","minimum_frequency","maximum_frequency","multiple_pitch_bends","audio_path"}
    duplicate = reserved & set(bp["predictArguments"])
    if duplicate:
        raise ConfigurationError(f"Basic Pitch: argumentos duplicados: {sorted(duplicate)}")
    chordino = cfg["engines"]["chordino"]
    if not chordino["outputId"].startswith(chordino["pluginId"] + ":"):
        raise ConfigurationError("Chordino: outputId não pertence ao pluginId.")
    if chordino["outputId"].rsplit(":", 1)[-1] not in {"simplechord", "chordnotes"}:
        raise ConfigurationError("O parser suporta apenas simplechord e chordnotes.")
    hp = cfg["preprocessing"]["pitchMono"]["highpass"]
    if hp["minimumSamples"] < 0:
        raise ConfigurationError("Filtro: mínimo de amostras inválido.")

def load_document(path: str | Path = DEFAULT_CONFIG) -> dict[str, Any]:
    document = read_json(path)
    _validate(document, read_json(SCHEMA_PATH))
    return document

def resolve_config(document: dict[str, Any], *, profile: str | None = None,
                   instruments: list[str] | None = None,
                   presets: dict[str, str] | None = None,
                   overrides: dict[str, Any] | None = None) -> dict[str, Any]:
    """Ordem: defaults → perfil → presets → envelope de instrumentos →
    ajustes de instrumentos → overrides do arquivo → overrides da chamada."""
    schema = read_json(SCHEMA_PATH)
    _validate(document, schema)
    selection = document["selection"]
    profile_name = selection["profile"] if profile is None else profile
    chosen = selection["instruments"] if instruments is None else instruments
    selected_presets = {**selection["enginePresets"], **(presets or {})}
    if not chosen or len(set(chosen)) != len(chosen):
        raise ConfigurationError("Escolha instrumentos sem repetições; use all para não restringir.")
    if "all" in chosen and len(chosen) > 1:
        raise ConfigurationError("all deve ser selecionado sozinho.")
    try:
        cfg = merge(document["defaults"], document["profiles"][profile_name]["overrides"])
        for engine, name in selected_presets.items():
            cfg = merge(cfg, {"engines": {engine: document["enginePresets"][engine][name]["overrides"]}})
        blocks = [document["instruments"][instrument] for instrument in chosen]
    except KeyError as exc:
        raise ConfigurationError(f"Seleção desconhecida: {exc}") from exc
    for block in blocks:
        if block["rangeHz"]["min"] >= block["rangeHz"]["max"]:
            raise ConfigurationError("Instrumento com extensão inválida.")
    if chosen != ["all"]:
        low = min(block["rangeHz"]["min"] for block in blocks)
        high = max(block["rangeHz"]["max"] for block in blocks)
        pitch, bp = cfg["pitch"], cfg["engines"]["basicPitch"]
        # Envelope de interesse, nunca ampliação automática da capacidade do modelo.
        pitch["minHz"] = max(pitch["minHz"], low)
        pitch["maxHz"] = min(pitch["maxHz"], high)
        bp["minFrequencyHz"] = max(low, bp["minFrequencyHz"]) if bp["minFrequencyHz"] is not None else low
        bp["maxFrequencyHz"] = min(high, bp["maxFrequencyHz"]) if bp["maxFrequencyHz"] is not None else high
    cfg = merge(cfg, merge_instrument_overrides([block["overrides"] for block in blocks]))
    cfg = merge(cfg, document["overrides"])
    patch = {} if overrides is None else overrides
    _validate(patch, schema["$defs"]["partial"])
    cfg = merge(cfg, patch)
    validate_effective(cfg, schema)
    return cfg

# Compatibilidade da chamada plana antiga; nova configuração usa a árvore.
LEGACY_PATHS = {
    "enable_highpass":"preprocessing.pitchMono.highpass.enabled",
    "highpass_cutoff_hz":"preprocessing.pitchMono.highpass.cutoffHz",
    "highpass_order":"preprocessing.pitchMono.highpass.order",
    "min_pitch_hz":"pitch.minHz", "max_pitch_hz":"pitch.maxHz",
    "swiftf0_confidence":"engines.swiftf0.minConfidence",
    "pesto_confidence":"engines.pesto.minConfidence",
    "pesto_step_size_ms":"engines.pesto.stepSizeMs",
    "merge_consecutive_chords":"postprocessing.chords.mergeConsecutive",
    "chordino_output":"engines.chordino.outputId",
    "btc_vocabulary":"engines.btc.vocabulary",
    "btc_end_tolerance_frames":"engines.btc.endToleranceFrames",
    "basic_pitch_onset":"engines.basicPitch.onsetThreshold",
    "basic_pitch_frame":"engines.basicPitch.frameThreshold",
    "basic_pitch_min_note_ms":"engines.basicPitch.minNoteLengthMs",
    "basic_pitch_melodia_trick":"engines.basicPitch.melodiaTrick",
    "basic_pitch_min_freq":"engines.basicPitch.minFrequencyHz",
    "basic_pitch_max_freq":"engines.basicPitch.maxFrequencyHz",
    "basic_pitch_multiple_pitch_bends":"engines.basicPitch.multiplePitchBends",
}

def set_path(patch: dict[str, Any], path: str, value: Any) -> None:
    keys = path.split(".")
    if not all(keys):
        raise ConfigurationError(f"Caminho inválido: {path}")
    node = patch
    for key in keys[:-1]:
        if key not in node:
            node[key] = {}
        if not isinstance(node[key], dict):
            raise ConfigurationError(f"Caminho em colisão: {path}")
        node = node[key]
    node[keys[-1]] = value

def parse_override(raw: str | None) -> dict[str, Any]:
    if not raw:
        return {}
    data = parse_json(raw)
    if not isinstance(data, dict):
        raise ConfigurationError("--config-json recebe um objeto JSON.")
    if any(key in LEGACY_PATHS for key in data):
        if any(key not in LEGACY_PATHS for key in data):
            raise ConfigurationError("Não misture configuração plana legada com a árvore.")
        result: dict[str, Any] = {}
        for key, value in data.items():
            if key == "chordino_output":
                if value not in ("simplechord", "chordnotes"):
                    raise ConfigurationError("Saída Chordino inválida.")
                value = f"vamp:nnls-chroma:chordino:{value}"
            set_path(result, LEGACY_PATHS[key], value)
        return result
    return data

def selected_engines(cfg: dict[str, Any]) -> list[str]:
    e = cfg["execution"]
    if e["mode"] == "health":
        return []
    wanted = set(e["engines"] or e["enginesByMode"][e["mode"]])
    return [engine for engine in ENGINES if engine in wanted]

def _r(value: float, cfg: dict[str, Any], key: str) -> float:
    return round(float(value), cfg["output"]["decimals"][key])

def _latency(started: float, cfg: dict[str, Any]) -> float:
    return _r((time.perf_counter() - started) * 1000, cfg, "latencyMs")

def _signature_kwargs(fn: Callable[..., Any], kwargs: dict[str, Any]) -> None:
    """Valida parâmetros quando a assinatura da versão instalada é introspectável."""
    try:
        signature = inspect.signature(fn)
    except (TypeError, ValueError):
        return
    if any(p.kind is inspect.Parameter.VAR_KEYWORD for p in signature.parameters.values()):
        return
    unknown = set(kwargs) - set(signature.parameters)
    if unknown:
        raise ConfigurationError(f"{fn}: argumentos indisponíveis na versão instalada: {sorted(unknown)}")

def apply_cpu_settings(cfg: dict[str, Any]) -> None:
    os.environ["CUDA_VISIBLE_DEVICES"] = ""
    threads = cfg["execution"]["cpuThreads"]
    if threads is not None:
        os.environ["OMP_NUM_THREADS"] = str(threads)
        os.environ["MKL_NUM_THREADS"] = str(threads)
        # PyTorch só é importado quando já necessário, para não bloquear outros motores.
        if "torch" in sys.modules:
            sys.modules["torch"].set_num_threads(threads)

def _torch(cfg: dict[str, Any]) -> Any:
    import torch
    threads = cfg["execution"]["cpuThreads"]
    if threads is not None:
        torch.set_num_threads(threads)
    return torch

def read_audio_metadata(path: str | Path, cfg: dict[str, Any]) -> tuple[int, float, int, int]:
    import soundfile as sf
    limits = cfg["input"]
    if Path(path).stat().st_size > limits["maxBytes"]:
        raise ValueError("Arquivo excede maxBytes.")
    info = sf.info(str(path))
    if info.format not in limits["allowedFormats"]:
        raise ValueError(f"Formato inválido: {info.format}.")
    if info.frames <= 0 or info.samplerate <= 0 or info.channels <= 0:
        raise ValueError("Áudio vazio ou inválido.")
    duration = info.frames / info.samplerate
    if duration > limits["maxDurationSeconds"]:
        raise ValueError(f"Áudio de {duration:.3f}s excede {limits['maxDurationSeconds']}s.")
    if info.samplerate > limits["maxSampleRateHz"] or info.channels > limits["maxChannels"]:
        raise ValueError("Taxa de amostragem ou número de canais acima do limite.")
    return int(info.samplerate), float(duration), int(info.frames), int(info.channels)

def receive_stdin(cfg: dict[str, Any]) -> str:
    limits = cfg["input"]
    temp_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False, dir=limits["tempDirectory"]) as fh:
            temp_path = fh.name
            total = 0
            while chunk := sys.stdin.buffer.read(limits["readBufferBytes"]):
                total += len(chunk)
                if total > limits["maxBytes"]:
                    raise ValueError("Áudio recebido excede maxBytes.")
                fh.write(chunk)
            if not total:
                raise ValueError("Nenhum áudio recebido via stdin.")
        return temp_path
    except BaseException:
        if temp_path:
            Path(temp_path).unlink(missing_ok=True)
        raise

def highpass_filter(mono: Any, sr: int, cfg: dict[str, Any]) -> Any:
    hp = cfg["preprocessing"]["pitchMono"]["highpass"]
    if not hp["enabled"] or len(mono) <= hp["minimumSamples"] or sr <= hp["cutoffHz"] * hp["minimumSampleRateFactor"]:
        return mono
    from scipy.signal import butter, sosfiltfilt
    sos = butter(hp["order"], hp["cutoffHz"], btype="highpass", fs=sr, output="sos")
    # Verifica padlen efetivo para ordens configuráveis, não somente limite fixo.
    padlen = 3 * (2 * len(sos) + 1 - min((sos[:,2] == 0).sum(), (sos[:,5] == 0).sum()))
    if len(mono) <= padlen:
        return mono
    return sosfiltfilt(sos, mono).astype("float32")

def iter_pitch_chunks(path: str | Path, sr: int, frames: int, cfg: dict[str, Any]) -> Iterator[tuple[Any, float, float, float]]:
    """Produz sinal com contexto, origem e intervalo de propriedade [início, fim).
    Cada timestamp pertence a exatamente um núcleo; sobreposição não duplica eventos.
    """
    import numpy as np
    import soundfile as sf
    chunk = cfg["pitch"]["chunking"]
    core = max(1, round(sr * chunk["coreSeconds"])) if chunk["enabled"] else frames
    overlap = round(sr * chunk["overlapSeconds"]) if chunk["enabled"] else 0
    strategy = cfg["preprocessing"]["pitchMono"]["strategy"]
    with sf.SoundFile(str(path)) as sound:
        for start in range(0, frames, core):
            end = min(start + core, frames)
            read_start = max(0, start - overlap)
            read_end = min(frames, end + overlap)
            sound.seek(read_start)
            data = sound.read(read_end - read_start, dtype="float32", always_2d=True)
            if len(data) != read_end-read_start or not np.isfinite(data).all():
                raise ValueError("Amostras de áudio inválidas ou leitura incompleta.")
            if strategy == "mean":
                mono = data.mean(axis=1, dtype=np.float32)
            elif strategy == "left" or data.shape[1] == 1:
                mono = data[:,0].copy()
            else:
                mono = data[:,1].copy()
            del data
            yield highpass_filter(mono, sr, cfg), read_start/sr, start/sr, end/sr

def resample_audio(mono: Any, src: int, dst: int, cfg: dict[str, Any]) -> Any:
    if src == dst:
        return mono
    options = cfg["preprocessing"]["pitchMono"]["resampling"]
    try:
        import soxr
        return soxr.resample(mono, src, dst, quality=options["soxrQuality"]).astype("float32")
    except (ImportError, TypeError, ValueError, RuntimeError):
        if not options["allowScipyFallback"]:
            raise
        from scipy.signal import resample_poly
        divisor = math.gcd(src, dst)
        return resample_poly(mono, dst//divisor, src//divisor).astype("float32")

def _to_list(value: Any) -> list[float]:
    if hasattr(value, "detach"):
        value = value.detach().cpu().numpy()
    return [float(x) for x in value.reshape(-1)] if hasattr(value, "reshape") else [float(x) for x in value]

def summarize_frames(raw: list[tuple[float, float, float]], engine: str, cfg: dict[str, Any]) -> dict[str, Any]:
    import numpy as np
    raw.sort(key=lambda row: row[0])
    if raw:
        median = _r(float(np.median([row[1] for row in raw])), cfg, "frequencyHz")
        confidence = _r(float(np.mean([row[2] for row in raw])), cfg, "confidence")
    else:
        median, confidence = None, 0.0
    total = len(raw)
    limit = cfg["output"]["maxPitchFramesPerEngine"]
    if limit is not None and total > limit:
        if limit == 0:
            raw = []
        elif limit == 1:
            raw = raw[:1]
        else:
            raw = [raw[round(i*(total-1)/(limit-1))] for i in range(limit)]
    return {"engine": EXTERNAL_NAMES[engine], "median_hz": median, "confidence": confidence,
            "frames": [{"time_s": _r(t,cfg,"pitchTime"), "hz": _r(f,cfg,"frequencyHz"), "confidence": _r(c,cfg,"confidence")} for t,f,c in raw],
            "total_frames": total, "truncated": len(raw) < total}

def run_pitch(engine: str, path: str, meta: tuple[int,float,int,int], cfg: dict[str, Any]) -> dict[str, Any]:
    started = time.perf_counter()
    sr, duration, frames, _ = meta
    options = cfg["engines"][engine]
    threshold = options["minConfidence"]
    if threshold is None:
        threshold = cfg["pitch"]["fallbackConfidence"]
    if engine == "swiftf0":
        from swift_f0 import SwiftF0
        _signature_kwargs(SwiftF0, options["constructorArguments"])
        detector = SwiftF0(**options["constructorArguments"])
    else:
        torch = _torch(cfg)
        import pesto
        kwargs = dict(options["predictArguments"])
        if options["stepSizeMs"] is not None:
            kwargs["step_size"] = options["stepSizeMs"]
        _signature_kwargs(pesto.predict, kwargs)
    valid: list[tuple[float,float,float]] = []
    for mono, origin, core_start, core_end in iter_pitch_chunks(path,sr,frames,cfg):
        if engine == "swiftf0":
            target = options["sampleRateHz"]
            result = detector.detect(resample_audio(mono,sr,target,cfg), target)
            ts, hz, conf = map(_to_list, (result.timestamps, result.pitch_hz, result.confidence))
        else:
            tensor = torch.from_numpy(mono).unsqueeze(0).to(dtype=torch.float32)
            with torch.no_grad():
                timesteps, pitches, confidences, _ = pesto.predict(tensor,sr,convert_to_freq=True,**kwargs)
            ts, hz, conf = map(_to_list, (timesteps,pitches,confidences))
            unit = options["timestampUnit"]
            if unit == "ms" or (unit == "auto" and ts and ts[-1] > len(mono)/sr * options["timestampAutoFactor"]):
                ts = [t/1000 for t in ts]
        if len(ts) != len(hz) or len(ts) != len(conf):
            raise ValueError("Modelo retornou quantidades incompatíveis de timestamps, pitches e confiança.")
        for t,f,c in zip(ts,hz,conf):
            absolute = origin+t
            if (math.isfinite(absolute) and math.isfinite(f) and math.isfinite(c)
                and core_start <= absolute < core_end and 0 <= absolute <= duration
                and cfg["pitch"]["minHz"] <= f <= cfg["pitch"]["maxHz"] and threshold <= c <= 1.0):
                valid.append((absolute,f,c))
    result = summarize_frames(valid,engine,cfg)
    result["latency_ms"] = _latency(started,cfg)
    return result

def midi_to_note_name(midi: int, cfg: dict[str,Any]) -> str:
    return f"{cfg['output']['midiNoteNames'][midi%12]}{midi//12-1}"

def merge_chord_events(events: list[tuple[float,str]], duration: float, cfg: dict[str,Any]) -> list[dict[str,Any]]:
    options = cfg["postprocessing"]["chords"]
    by_time: dict[float,str] = {}
    for t,label in events:
        if not math.isfinite(t):
            continue
        if options["clipToAudioDuration"]:
            t = max(0.0,t)
            if t >= duration:
                continue
        by_time[t] = label.strip() or options["noChordLabel"]
    ordered = sorted(by_time.items())
    segments: list[dict[str,Any]] = []
    for i,(start,label) in enumerate(ordered):
        end = ordered[i+1][0] if i+1<len(ordered) else max(duration,start)
        if options["clipToAudioDuration"]:
            end = min(duration,end)
        if end <= start:
            continue
        if options["mergeConsecutive"] and segments and segments[-1]["chord"] == label and segments[-1]["end"] == start:
            segments[-1]["end"] = end
        else:
            segments.append({"chord":label,"start":start,"end":end})
    result=[]
    for segment in segments:
        # Primeiro une segmentos realmente adjacentes do mesmo acorde, depois filtra.
        if segment["end"] - segment["start"] < options["minDurationSeconds"]:
            continue
        start,end=(_r(segment[k],cfg,"segmentTime") for k in ("start","end"))
        if end>start:
            result.append({"chord":segment["chord"],"start":start,"end":end})
    return result

def _chordino_env(options: dict[str,Any]) -> dict[str,str]:
    return {**os.environ,"VAMP_PATH":options["vampPath"]}

def run_chordino(path: str, duration: float, cfg: dict[str,Any]) -> dict[str,Any]:
    started=time.perf_counter()
    options=cfg["engines"]["chordino"]
    proc=subprocess.run([options["executable"],"-d",options["outputId"],"-w","csv","--csv-stdout",path],
        env=_chordino_env(options),capture_output=True,text=True,timeout=options["analysisTimeoutSeconds"])
    if proc.returncode != 0:
        raise RuntimeError(f"sonic-annotator retornou {proc.returncode}: {proc.stderr.strip()}")
    events: list[tuple[float,str]]=[]
    notes: dict[float,list[str]]={}
    chordnotes=options["outputId"].endswith(":chordnotes")
    for row in csv.reader(io.StringIO(proc.stdout)):
        if chordnotes:
            # Parser do layout original: arquivo, timestamp, duração, número MIDI.
            if len(row)>=4:
                try:
                    timestamp=float(row[1])
                    midi=round(float(row[3]))
                    if math.isfinite(timestamp) and 0<=midi<=127:
                        notes.setdefault(round(timestamp,options["chordNotesGroupingDecimals"]),[]).append(midi_to_note_name(midi,cfg))
                except (ValueError,OverflowError):
                    pass
            continue
        try:
            ts,label=(row[0],row[1]) if len(row)==2 else (row[1],row[2])
            t=float(ts)
            if math.isfinite(t):
                events.append((t,label))
        except (ValueError,IndexError):
            pass
    if chordnotes:
        events.extend((ts,"+".join(dict.fromkeys(names))) for ts,names in notes.items())
    if proc.stdout.strip() and not events:
        raise ValueError("Nenhum evento CSV reconhecido; confira a versão e saída do plugin.")
    return {"engine":"chordino","latency_ms":_latency(started,cfg),"segments":merge_chord_events(events,duration,cfg)}

def load_btc_checkpoint(path: Path, torch: Any, np: Any) -> dict[str,Any]:
    with path.open("rb") as checkpoint:
        digest=hashlib.file_digest(checkpoint,"sha256").hexdigest()
        checkpoint.seek(0)
        try:
            if digest in TRUSTED_LEGACY_BTC_SHA256:
                verified=checkpoint.read(TRUSTED_CHECKPOINT_MAX_BYTES+1)
                if len(verified)>TRUSTED_CHECKPOINT_MAX_BYTES or hashlib.sha256(verified).hexdigest()!=digest:
                    raise ValueError("Checkpoint mudou durante verificação ou excede limite de pesos legados.")
                multiarray=getattr(getattr(np,"_core",None),"multiarray",None)
                if multiarray is None:
                    multiarray=np.core.multiarray
                types=[(multiarray.scalar,"numpy.core.multiarray.scalar"),np.dtype,type(np.dtype(np.float64))]
                with torch.serialization.safe_globals(types):
                    return torch.load(io.BytesIO(verified),map_location="cpu",weights_only=True)
            return torch.load(checkpoint,map_location="cpu",weights_only=True)
        except (pickle.UnpicklingError,RuntimeError) as exc:
            raise ValueError("Checkpoint BTC rejeitado pelo carregamento restrito.") from exc

def run_btc(path: str, duration: float, cfg: dict[str,Any]) -> dict[str,Any]:
    started=time.perf_counter()
    import librosa
    import numpy as np
    import yaml
    torch=_torch(cfg)
    from types import SimpleNamespace
    if not hasattr(np,"float"):
        np.float=float
    if not hasattr(np,"int"):
        np.int=int
    opt=cfg["engines"]["btc"]
    repo=opt["repositoryPath"]
    checkpoint_path=Path(opt["checkpointPath"])
    if not Path(repo,"btc_model.py").is_file():
        raise FileNotFoundError(f"Repositório BTC ausente: {repo}")
    if repo not in sys.path:
        sys.path.insert(0,repo)
    from btc_model import BTC_model
    from utils.mir_eval_modules import idx2chord,idx2voca_chord
    with Path(repo,opt["yamlFilename"]).open(encoding="utf-8") as handle:
        config=SimpleNamespace(**yaml.safe_load(handle))
    overrides=opt["yamlOverrides"]
    for group,key,value in (
        (config.mp3,"song_hz",overrides["sampleRateHz"]),
        (config.feature,"hop_length",overrides["hopLengthSamples"]),
        (config.feature,"bins_per_octave",overrides["binsPerOctave"]),
        (config.feature,"n_bins",overrides["nBins"]),
        (config.model,"timestep",overrides["framesPerBlock"]),
    ):
        if value is not None:
            group[key]=value
    large=opt["largeVocabularyMarker"].lower() in checkpoint_path.name.lower() if opt["vocabulary"]=="auto" else opt["vocabulary"]=="170"
    config.model["num_chords"]=opt["largeVocabularyClasses"] if large else opt["smallVocabularyClasses"]
    idx_map=idx2voca_chord() if large else idx2chord
    checkpoint=load_btc_checkpoint(checkpoint_path,torch,np)
    if not isinstance(checkpoint,dict) or not isinstance(checkpoint.get("model"),dict):
        raise ValueError("Checkpoint BTC não contém model.")
    for key,tensor in checkpoint["model"].items():
        if key.endswith("output_layer.weight") and hasattr(tensor,"shape") and len(tensor.shape)>=1:
            if int(tensor.shape[0])!=config.model["num_chords"]:
                raise ValueError("Número de classes incompatível com o checkpoint BTC.")
            break
    mean,std=float(checkpoint["mean"]),float(checkpoint["std"])
    if not math.isfinite(mean) or not math.isfinite(std) or std<=0:
        raise ValueError("Normalização BTC inválida.")
    model=BTC_model(config=config.model).to(opt["device"])
    model.load_state_dict(checkpoint["model"])
    model.eval()
    sr=int(config.mp3["song_hz"])
    hop=int(config.feature["hop_length"])
    bins_per_octave=int(config.feature["bins_per_octave"])
    n_bins=int(config.feature["n_bins"])
    timestep=int(config.model["timestep"])
    if min(sr,hop,bins_per_octave,n_bins,timestep)<=0:
        raise ValueError("Configuração YAML BTC inválida.")
    y,_=librosa.load(path,sr=sr,mono=True)
    feature=np.abs(librosa.cqt(y,sr=sr,hop_length=hop,n_bins=n_bins,bins_per_octave=bins_per_octave))
    feature=(np.log(feature+opt["cqtLogEpsilon"]).T-mean)/std
    frame_duration=hop/float(sr)
    original_frames=feature.shape[0]
    pad=(-original_frames)%timestep
    if pad:
        feature=np.pad(feature,((0,pad),(0,0)),mode="constant",constant_values=opt["paddingValue"])
    events:list[tuple[float,str]]=[]
    previous=None
    with torch.no_grad():
        for offset in range(0,feature.shape[0],timestep):
            chunk=torch.from_numpy(feature[offset:offset+timestep]).unsqueeze(0).to(dtype=torch.float32,device="cpu")
            attn=model.self_attn_layers(chunk)
            prediction=attn[0] if isinstance(attn,tuple) else attn
            output=model.output_layer(prediction)
            first=output[0] if isinstance(output,tuple) else output
            preds=(torch.argmax(first,dim=-1) if first.ndim==3 else first).squeeze(0).cpu().numpy()
            for local_idx,chord_idx in enumerate(preds):
                global_frame=offset+local_idx
                t=global_frame*frame_duration
                if global_frame>=original_frames or t>duration+frame_duration*opt["endToleranceFrames"]:
                    break
                chord_int=int(chord_idx)
                if not 0<=chord_int<config.model["num_chords"]:
                    raise ValueError(f"Classe BTC inválida: {chord_int}")
                if not cfg["postprocessing"]["chords"]["mergeConsecutive"] or previous!=chord_int:
                    events.append((t,idx_map[chord_int]))
                    previous=chord_int
    return {"engine":"btc","vocabulary":str(config.model["num_chords"]),"latency_ms":_latency(started,cfg),"segments":merge_chord_events(events,duration,cfg)}

def resolve_basic_model(default: Any, options: dict[str,Any]) -> str:
    if options["modelPath"]:
        return options["modelPath"]
    path=Path(str(default))
    if options["preferOnnx"]:
        for candidate in dict.fromkeys((path if path.suffix==".onnx" else Path(str(path)+".onnx"),path.with_suffix(".onnx"))):
            if candidate.is_file():
                return str(candidate)
    return str(path)

def run_basic_pitch(path: str, duration: float, cfg: dict[str,Any]) -> dict[str,Any]:
    started=time.perf_counter()
    from basic_pitch import ICASSP_2022_MODEL_PATH
    from basic_pitch.inference import predict
    opt=cfg["engines"]["basicPitch"]
    model_path=resolve_basic_model(ICASSP_2022_MODEL_PATH,opt)
    kwargs={"onset_threshold":opt["onsetThreshold"],"frame_threshold":opt["frameThreshold"],
        "minimum_note_length":opt["minNoteLengthMs"],"melodia_trick":opt["melodiaTrick"],
        "minimum_frequency":opt["minFrequencyHz"],"maximum_frequency":opt["maxFrequencyHz"],
        "multiple_pitch_bends":opt["multiplePitchBends"],**opt["predictArguments"]}
    _signature_kwargs(predict,kwargs)
    _,_,events=predict(path,model_or_model_path=model_path,**kwargs)
    notes=[]
    total=0
    limit=cfg["output"]["maxBasicPitchNotes"]
    for event in sorted(events,key=lambda row:float(row[0])):
        start,end,midi,amplitude=float(event[0]),float(event[1]),int(event[2]),float(event[3])
        if not all(map(math.isfinite,(start,end,amplitude))) or not 0<=midi<=127:
            continue
        if cfg["postprocessing"]["notes"]["clipToAudioDuration"]:
            start,end=max(0,start),min(duration,end)
        start,end=_r(start,cfg,"segmentTime"),_r(end,cfg,"segmentTime")
        if end<=start:
            continue
        total+=1
        if limit is not None and len(notes)>=limit:
            continue
        notes.append({"start":start,"end":end,"midi":midi,"note":midi_to_note_name(midi,cfg),"amplitude":_r(amplitude,cfg,"noteAmplitude")})
    return {"engine":"basic_pitch","latency_ms":_latency(started,cfg),"notes":notes,"total_notes":total,"truncated":total>len(notes)}

def check_health(cfg: dict[str,Any]) -> dict[str,Any]:
    versions={"python":sys.version.split()[0]}
    statuses={EXTERNAL_NAMES[engine]:False for engine in ENGINES}
    warnings=[]
    for engine,module in (("swiftf0","swift_f0"),("pesto","pesto"),("btc","librosa"),("basicPitch","basic_pitch")):
        try:
            m=importlib.import_module(module)
            version=getattr(m,"__version__",None)
            if version:
                versions[module]=str(version)
            if engine=="btc":
                _torch(cfg)
                import yaml
                opt=cfg["engines"]["btc"]
                if not Path(opt["repositoryPath"],"btc_model.py").is_file() or not Path(opt["checkpointPath"]).is_file() or not Path(opt["repositoryPath"],opt["yamlFilename"]).is_file():
                    raise FileNotFoundError("Repositório, YAML ou checkpoint BTC ausente.")
            elif engine=="basicPitch":
                from basic_pitch import ICASSP_2022_MODEL_PATH
                from basic_pitch.inference import predict
                if not Path(resolve_basic_model(ICASSP_2022_MODEL_PATH,cfg["engines"]["basicPitch"])).exists():
                    raise FileNotFoundError("Modelo Basic Pitch ausente.")
            statuses[EXTERNAL_NAMES[engine]]=True
        except Exception as exc:
            warnings.append(f"{engine}: {exc}")
    opt=cfg["engines"]["chordino"]
    try:
        proc=subprocess.run([opt["executable"],"-l"],capture_output=True,text=True,env=_chordino_env(opt),timeout=opt["healthTimeoutSeconds"])
        statuses["chordino"]=proc.returncode==0 and opt["pluginId"].lower() in proc.stdout.lower()
        if not statuses["chordino"]:
            warnings.append("Plugin Chordino não listado.")
    except Exception as exc:
        warnings.append(f"chordino: {exc}")
    return {"schema_version":cfg["output"]["schemaVersion"],"ok":any(statuses.values()),"engines":statuses,"versions":versions,"warnings":warnings}

def analyze(path: str, cfg: dict[str,Any]) -> tuple[dict[str,Any],int]:
    """Analisa um WAV. Uso público local; preferir um processo por análise."""
    meta=read_audio_metadata(path,cfg)
    sr,duration,_,_=meta
    requested=selected_engines(cfg)
    warnings:list[str]=[]
    pitch,chords,statuses={},{},{}
    transcription=None
    for engine in requested:
        name=EXTERNAL_NAMES[engine]
        try:
            if engine in ("swiftf0","pesto"):
                pitch[name]=run_pitch(engine,path,meta,cfg)
            elif engine=="chordino":
                chords[name]=run_chordino(path,duration,cfg)
            elif engine=="btc":
                chords[name]=run_btc(path,duration,cfg)
            else:
                transcription=run_basic_pitch(path,duration,cfg)
            statuses[name]="Completed"
        except Exception as exc:
            statuses[name]="MissingDependency" if isinstance(exc,(ImportError,FileNotFoundError)) else "Failed"
            warnings.append(f"{name}: {exc}")
            if not cfg["execution"]["continueOnEngineFailure"]:
                for remaining in requested:
                    statuses.setdefault(EXTERNAL_NAMES[remaining],"Skipped")
                break
    completed=sum(status=="Completed" for status in statuses.values())
    if completed==len(requested):
        status="Completed"
    elif completed:
        status="PartialSuccess"
    elif statuses and all(value=="MissingDependency" for value in statuses.values()):
        status="MissingDependency"
    else:
        status="Failed"
    result={"schema_version":cfg["output"]["schemaVersion"],"status":status,"engine_status":statuses,
            "sample_rate":sr,"duration_s":_r(duration,cfg,"audioDuration"),
            "tuner":{"engines":pitch} if pitch else None,"chords":{"engines":chords} if chords else None,
            "transcription":transcription,"warnings":warnings}
    if cfg["output"]["includeConfiguration"]:
        result["configuration"]=deepcopy(cfg)
    return result,0 if completed else 1

def parse_args(argv: list[str] | None=None) -> argparse.Namespace:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config",type=Path,default=DEFAULT_CONFIG)
    parser.add_argument("--profile")
    parser.add_argument("--instruments",help="Lista separada por vírgulas; all não se combina.")
    parser.add_argument("--engine-preset",action="append",default=[],metavar="MOTOR=PRESET")
    parser.add_argument("--mode",choices=("health","tuner","chords","transcribe","full"))
    parser.add_argument("--engines",help="Lista de motores separados por vírgula.")
    parser.add_argument("--wav")
    parser.add_argument("--btc-repo")
    parser.add_argument("--btc-checkpoint")
    parser.add_argument("--sonic-annotator")
    parser.add_argument("--vamp-path")
    parser.add_argument("--config-json",help="Objeto de sobrescrita parcial ou chaves planas legadas.")
    parser.add_argument("--set",action="append",default=[],metavar="CAMINHO=JSON")
    parser.add_argument("--dry-run",action="store_true",help="Valida e mostra configuração efetiva; sem inferência.")
    return parser.parse_args(argv)

def _csv(raw: str | None) -> list[str] | None:
    return None if raw is None else [value.strip() for value in raw.split(",") if value.strip()]

def config_from_args(args: argparse.Namespace) -> dict[str,Any]:
    doc=load_document(args.config)
    presets={}
    for pair in args.engine_preset:
        key,sep,name=pair.partition("=")
        if not sep:
            raise ConfigurationError("Use --engine-preset MOTOR=PRESET.")
        presets[normalize_engine(key)]=name
    patch=parse_override(args.config_json)
    for key,value in (
        ("execution.mode",args.mode),
        ("execution.engines",None if args.engines is None else [normalize_engine(e) for e in _csv(args.engines)]),
        ("input.wavPath",args.wav),
        ("engines.btc.repositoryPath",args.btc_repo),
        ("engines.btc.checkpointPath",args.btc_checkpoint),
        ("engines.chordino.executable",args.sonic_annotator),
        ("engines.chordino.vampPath",args.vamp_path),
    ):
        if value is not None:
            set_path(patch,key,value)
    for expression in args.set:
        key,sep,raw=expression.partition("=")
        if not sep:
            raise ConfigurationError("Use --set CAMINHO=JSON.")
        set_path(patch,key,parse_json(raw))
    return resolve_config(doc,profile=args.profile,instruments=_csv(args.instruments),presets=presets,overrides=patch)

def main(argv: list[str] | None=None) -> int:
    args=parse_args(argv)
    temp_path=None
    try:
        cfg=config_from_args(args)
    except (ValueError,OSError,TypeError,KeyError) as exc:
        print(json.dumps({"schema_version":"1.0","status":"InvalidConfiguration","engine_status":{},"warnings":[str(exc)]},ensure_ascii=False))
        return 2
    if args.dry_run:
        print(json.dumps(cfg,ensure_ascii=False,allow_nan=False,indent=2))
        return 0
    try:
        apply_cpu_settings(cfg)
        with contextlib.redirect_stdout(sys.stderr):
            if cfg["execution"]["mode"]=="health":
                payload=check_health(cfg)
                code=0
            else:
                path=cfg["input"]["wavPath"]
                if not path:
                    temp_path=receive_stdin(cfg)
                    path=temp_path
                payload,code=analyze(path,cfg)
        print(json.dumps(payload,ensure_ascii=False,allow_nan=False))
        return code
    except Exception as exc:
        status="MissingDependency" if isinstance(exc,ImportError) else "Failed"
        print(json.dumps({"schema_version":"1.0","status":status,"engine_status":{},"warnings":[str(exc)]},ensure_ascii=False))
        return 1
    finally:
        if temp_path:
            try:
                Path(temp_path).unlink(missing_ok=True)
            except OSError:
                pass

if __name__=="__main__":
    raise SystemExit(main())
