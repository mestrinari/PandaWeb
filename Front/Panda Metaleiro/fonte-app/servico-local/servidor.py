"""Gateway local Panda (Windows) para análise musical, saúde dos motores e transcrição."""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from datetime import datetime, timezone
import hashlib
import hmac
from http.cookies import SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import BoundedSemaphore, Event, Lock
from time import monotonic
from typing import Any, Callable
from urllib.parse import parse_qs, urlsplit
from urllib.request import Request as UrlRequest, urlopen
from uuid import UUID, uuid4
import wave

SERVICO_LOCAL_DIR = Path(__file__).resolve().parent
if str(SERVICO_LOCAL_DIR) not in sys.path:
    sys.path.insert(0, str(SERVICO_LOCAL_DIR))

from executor import (
    caminho_para_wsl,
    carregar_config_motores,
    executar_script,
    resolver_tools_dir,
    verificar_saude,
)
from posprocessamento import (
    calcular_curva_bpm,
    consolidar_afinador,
    consolidar_estrutura,
    consolidar_harmonia,
    consolidar_ritmo,
)

MAX_BYTES_MUSICA = 4 * 1024 * 1024 * 1024
MAX_SEGUNDOS_MUSICA = 172800
MAX_SEGUNDOS_TRANSCRICAO = 86400
MAX_BYTES_TRANSCRICAO = 2 * 1024 * 1024 * 1024
RETENCAO = 7200
PRAZO_JOB = 86400
TERMINAIS = {"concluido", "falhou", "cancelado"}
OPERACOES_SUPORTADAS = ("tuner", "chords", "structure", "loudness", "rhythm", "stems", "guitar_suggest", "guitar_separate")
COOKIE = "panda_sessao"
_ORIGIN_LOCAL_RE = re.compile(r"^https?://(127\.0\.0\.1|localhost)(:\d+)?$")
_ARTEFATO_RE = re.compile(r"^[A-Za-z0-9._-]+\.wav$")
_YOUTUBE_HOST_RE = re.compile(r"^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$")


def validar_url_youtube(url: str) -> str:
    if not isinstance(url, str):
        raise Recusa(400, "youtube_url_invalida")
    limpa = url.strip()
    partes = urlsplit(limpa)
    if partes.scheme not in ("http", "https") or not partes.hostname or not _YOUTUBE_HOST_RE.fullmatch(partes.hostname.lower()):
        raise Recusa(400, "youtube_url_invalida")
    return limpa


def resolver_stream_youtube(url: str) -> dict[str, Any]:
    cmd = [
        sys.executable,
        "-m",
        "yt_dlp",
        "--no-playlist",
        "-f",
        "bestaudio[ext=webm]/bestaudio[ext=m4a]/bestaudio",
        "--dump-single-json",
        url,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30, check=False)
    if proc.returncode != 0 or not proc.stdout.strip():
        raise Recusa(502, "youtube_resolver_falhou")
    info = json.loads(proc.stdout)
    stream_url = info.get("url")
    if not isinstance(stream_url, str) or not stream_url.startswith(("http://", "https://")):
        raise Recusa(502, "youtube_stream_indisponivel")
    return {
        "url": stream_url,
        "headers": dict(info.get("http_headers") or {}),
        "titulo": str(info.get("title") or "YouTube Áudio"),
        "duracao": float(info.get("duration") or 0.0),
    }


def baixar_audio_youtube(url: str, formato: str, pasta_destino: Path) -> tuple[Path, str, str]:
    if formato not in ("mp3", "wav"):
        raise Recusa(400, "formato_invalido")
    resolvido = resolver_stream_youtube(url)
    arquivo_id = str(uuid4())
    saida_win = pasta_destino / f"{arquivo_id}.{formato}"
    saida_wsl = caminho_para_wsl(saida_win)
    codec_args = (
        ["-c:a", "libmp3lame", "-q:a", "2"]
        if formato == "mp3"
        else ["-c:a", "pcm_s16le", "-ar", "44100", "-ac", "2"]
    )
    cmd = [
        "wsl.exe",
        "--exec",
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        resolvido["url"],
        "-vn",
        *codec_args,
        saida_wsl,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=600, check=False)
    if proc.returncode != 0 or not saida_win.is_file():
        detalhe = re.sub(r"https?://[^\s]+", "<url>", proc.stderr or "")[-1500:]
        print(f"YouTube/ffmpeg: saida={proc.returncode}; {detalhe}", file=sys.stderr, flush=True)
        raise Recusa(502, "youtube_conversao_falhou")
    mime = "audio/mpeg" if formato == "mp3" else "audio/wav"
    return saida_win, resolvido["titulo"], mime


class Recusa(Exception):
    def __init__(self, status: int, codigo: str, retentar: int | None = None):
        self.status = status
        self.codigo = codigo
        self.retentar = retentar


def identificador(valor: str | None) -> str:
    if not valor or not re.fullmatch(r"[0-9a-f-]{36}", valor):
        raise Recusa(400, "identificador_invalido")
    try:
        chave = UUID(valor)
    except ValueError as erro:
        raise Recusa(400, "identificador_invalido") from erro
    if chave.version != 4 or str(chave) != valor:
        raise Recusa(400, "identificador_invalido")
    return valor


def carimbo() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def ler_wav_musica(dados: bytes) -> tuple[float, int, int]:
    try:
        if len(dados) < 46 or dados[:4] != b"RIFF" or dados[8:12] != b"WAVE":
            raise ValueError
        with wave.open(io.BytesIO(dados), "rb") as audio:
            canais = audio.getnchannels()
            largura = audio.getsampwidth()
            taxa = audio.getframerate()
            quadros = audio.getnframes()
            if canais not in (1, 2) or largura not in (2, 3, 4) or not 8000 <= taxa <= 192000:
                raise ValueError
            segundos = quadros / taxa
    except (wave.Error, EOFError, ValueError) as erro:
        raise Recusa(415, "pcm_invalido") from erro
    if not 0 < segundos <= MAX_SEGUNDOS_MUSICA:
        raise Recusa(413, "duracao_excedida")
    return round(segundos, 3), taxa, canais


@dataclass
class TakeLocal:
    token: str
    dono: str
    caminho: Path
    segundos: float
    taxa: int
    canais: int
    bytes_total: int
    criado_em: float = field(default_factory=monotonic)


@dataclass
class JobMusica:
    dono: str
    tentativa: str
    assinatura: bytes
    operacao: str
    take_token: str
    config: dict[str, Any]
    artefato_ref: dict[str, str] | None = None
    id: str = field(default_factory=lambda: str(uuid4()))
    interrupcao: Event = field(default_factory=Event)
    chegada: float = field(default_factory=monotonic)
    fim: float = 0.0
    resposta: dict[str, Any] = field(default_factory=dict)

    def __post_init__(self):
        self.resposta = {
            "id": self.id,
            "tentativa": self.tentativa,
            "operacao": self.operacao,
            "estado": "enfileirado",
            "revisao": 0,
            "atualizadoEm": carimbo(),
        }

    def alterar(self, estado: str, **campos: Any):
        self.resposta.update(
            estado=estado,
            revisao=self.resposta["revisao"] + 1,
            atualizadoEm=max(self.resposta["atualizadoEm"], carimbo()),
            **campos,
        )
        if estado in TERMINAIS:
            self.fim = monotonic()


class FilaMusica:
    def __init__(
        self,
        config_motores: dict[str, Any],
        config_dir: Path,
        executor_fn: Callable[..., dict[str, Any]] = executar_script,
    ):
        self.config_motores = config_motores
        self.config_dir = config_dir
        self.tools_dir = resolver_tools_dir(config_motores, config_dir)
        self.executor_fn = executor_fn
        self.lock = Lock()
        self.executor = ThreadPoolExecutor(max_workers=2)
        self.temp_dir = TemporaryDirectory(prefix="panda-takes-")
        self.takes: dict[str, TakeLocal] = {}
        self.jobs: dict[str, JobMusica] = {}
        self.tentativas: dict[tuple[str, str], JobMusica] = {}
        self.artefatos: dict[tuple[str, str], Path] = {}
        self.pastas_jobs: dict[str, Path] = {}
        self.em_execucao = 0

    def fechar(self):
        self.executor.shutdown(cancel_futures=True)
        self.temp_dir.cleanup()

    def limpar(self):
        agora = monotonic()
        for job in list(self.jobs.values()):
            if job.fim and agora - job.fim >= RETENCAO:
                del self.jobs[job.id]
                self.tentativas.pop((job.dono, job.tentativa), None)
            elif not job.fim and agora - job.chegada >= PRAZO_JOB:
                job.interrupcao.set()
                job.alterar("falhou", motivo="prazo", detalhe="Prazo máximo de execução atingido.")
        for token, take in list(self.takes.items()):
            if agora - take.criado_em >= RETENCAO:
                take.caminho.unlink(missing_ok=True)
                del self.takes[token]

    def registrar_take(self, dono: str, dados: bytes) -> dict[str, Any]:
        segundos, taxa, canais = ler_wav_musica(dados)
        token = str(uuid4())
        destino = Path(self.temp_dir.name) / f"{token}.wav"
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(dados)
        take = TakeLocal(
            token=token,
            dono=dono,
            caminho=destino,
            segundos=segundos,
            taxa=taxa,
            canais=canais,
            bytes_total=len(dados),
        )
        with self.lock:
            self.limpar()
            self.takes[token] = take
        return {
            "takeToken": token,
            "segundos": segundos,
            "taxa": taxa,
            "canais": canais,
            "bytes": len(dados),
        }

    def criar_job(self, dono: str, tentativa: str, corpo: dict[str, Any]) -> dict[str, Any]:
        operacao = corpo.get("operacao")
        take_token = corpo.get("takeToken") or ""
        cfg = corpo.get("config") or {}
        artefato_ref = corpo.get("artefatoRef")
        if operacao not in OPERACOES_SUPORTADAS:
            raise Recusa(400, "operacao_invalida")
        if not isinstance(cfg, dict):
            raise Recusa(400, "config_invalida")
        if artefato_ref is not None:
            if (not isinstance(artefato_ref, dict) or not isinstance(artefato_ref.get("jobId"), str)
                    or not isinstance(artefato_ref.get("arquivo"), str)):
                raise Recusa(400, "artefato_invalido")
        elif not isinstance(take_token, str) or not take_token:
            raise Recusa(400, "take_invalido")

        assinatura = hashlib.sha256(
            json.dumps({"op": operacao, "take": take_token, "ref": artefato_ref, "cfg": cfg}, sort_keys=True).encode()
        ).digest()

        with self.lock:
            self.limpar()
            existente = self.tentativas.get((dono, tentativa))
            if existente:
                if assinatura != existente.assinatura:
                    raise Recusa(409, "tentativa_conflitante")
                return existente.resposta.copy()

            take: TakeLocal | None = None
            if artefato_ref is not None:
                ref_job = self.jobs.get(artefato_ref["jobId"])
                caminho_art = self.artefatos.get((artefato_ref["jobId"], artefato_ref["arquivo"]))
                if ref_job is None or ref_job.dono != dono or caminho_art is None or not caminho_art.is_file():
                    raise Recusa(404, "artefato_desconhecido")
                take = TakeLocal(token="", dono=dono, caminho=caminho_art, segundos=0.0, taxa=44100, canais=2, bytes_total=0)
            else:
                take = self.takes.get(take_token)
                if take is None or take.dono != dono or not take.caminho.is_file():
                    raise Recusa(404, "take_desconhecido")

            if self.em_execucao >= 3 or len(self.jobs) >= 200:
                raise Recusa(429, "fila_cheia", 5)

            job = JobMusica(dono, tentativa, assinatura, operacao, take_token, cfg, artefato_ref=artefato_ref)
            self.jobs[job.id] = self.tentativas[dono, tentativa] = job
            self.em_execucao += 1
            self.executor.submit(self.processar, job, take)
            return job.resposta.copy()

    def obter_artefato(self, dono: str, job_id: str, arquivo: str) -> Path:
        if not _ARTEFATO_RE.fullmatch(arquivo):
            raise Recusa(400, "artefato_invalido")
        with self.lock:
            job = self.jobs.get(job_id)
            caminho = self.artefatos.get((job_id, arquivo))
            if job is None or job.dono != dono or caminho is None or not caminho.is_file():
                raise Recusa(404, "artefato_desconhecido")
            return caminho

    def obter_pasta_job(self, dono: str, job_id: str) -> Path:
        with self.lock:
            job = self.jobs.get(job_id)
            pasta = self.pastas_jobs.get(job_id)
            if job is None or job.dono != dono or pasta is None or not pasta.is_dir():
                raise Recusa(404, "pasta_desconhecida")
            return pasta

    def estado(self, dono: str, chave: str, tentativa: bool = False, cancelar: bool = False) -> dict[str, Any]:
        with self.lock:
            self.limpar()
            job = self.tentativas.get((dono, chave)) if tentativa else self.jobs.get(chave)
            if job is None or job.dono != dono:
                raise Recusa(404, "desconhecido")
            if cancelar and not job.fim:
                job.interrupcao.set()
                if job.resposta["estado"] == "enfileirado":
                    job.alterar("cancelado")
            return job.resposta.copy()

    def _executar_operacao(self, job: JobMusica, take: TakeLocal) -> dict[str, Any]:
        wsl_cfg = self.config_motores.get("wsl") or {}
        motores = self.config_motores.get("motores") or {}
        op = job.operacao
        cfg = job.config
        wav = str(take.caminho)

        if op == "loudness":
            bruto = self.executor_fn(
                motores["measure_loudness"],
                self.tools_dir,
                ["--audio", wav],
                wsl_cfg=wsl_cfg,
                timeout_s=PRAZO_JOB,
                evento_cancelar=job.interrupcao,
            )
            return {"loudness": bruto}

        if op == "structure":
            args = ["--audio", wav]
            if cfg:
                args.extend(["--config-json", json.dumps(cfg)])
            bruto = self.executor_fn(
                motores["segment_structure"],
                self.tools_dir,
                args,
                wsl_cfg=wsl_cfg,
                timeout_s=PRAZO_JOB,
                evento_cancelar=job.interrupcao,
            )
            return {"structure": consolidar_estrutura(bruto)}

        if op in ("tuner", "chords"):
            args = ["--mode", op, "--wav", wav]
            if cfg:
                args.extend(["--config-json", json.dumps(cfg)])
            bruto = self.executor_fn(
                motores["analyze_music"],
                self.tools_dir,
                args,
                wsl_cfg=wsl_cfg,
                timeout_s=PRAZO_JOB,
                evento_cancelar=job.interrupcao,
            )
            if op == "chords":
                return {"chords": consolidar_harmonia(bruto), "warnings": bruto.get("warnings") or []}
            return {"tuner": consolidar_afinador(bruto), "warnings": bruto.get("warnings") or []}

        if op == "rhythm":
            modo = "hpss" if cfg.get("mode") == "hpss" else "direct"
            beats_payload = self.executor_fn(
                motores["track_beats"],
                self.tools_dir,
                ["--mode", modo, "--audio", wav],
                wsl_cfg=wsl_cfg,
                timeout_s=PRAZO_JOB,
                evento_cancelar=job.interrupcao,
            )
            onsets_cfg = {
                k: cfg[k]
                for k in ("highpass_hz", "prominence_ratio", "min_distance_ms")
                if k in cfg
            }
            onsets_args = ["--audio", wav]
            if onsets_cfg:
                onsets_args.extend(["--config-json", json.dumps(onsets_cfg)])
            onsets_payload = self.executor_fn(
                motores["detect_onsets"],
                self.tools_dir,
                onsets_args,
                wsl_cfg=wsl_cfg,
                timeout_s=PRAZO_JOB,
                evento_cancelar=job.interrupcao,
            )
            breakpoints: list[int] = []
            bpms, seconds = calcular_curva_bpm([float(t) for t in (beats_payload.get("beats") or [])])
            if len(bpms) >= 8 and "segment_tempo" in motores:
                req_seg = json.dumps({
                    "bpms": bpms,
                    "seconds": seconds,
                    "minimumSegmentIntervals": 4,
                    "penalty": float(cfg.get("penalty", 0.002)),
                }).encode("utf-8")
                seg_res = self.executor_fn(
                    motores["segment_tempo"],
                    self.tools_dir,
                    [],
                    wsl_cfg=wsl_cfg,
                    timeout_s=60.0,
                    evento_cancelar=job.interrupcao,
                    stdin_bytes=req_seg,
                )
                breakpoints = [int(i) for i in (seg_res.get("breakpoints") or [])]
            return {"rhythm": consolidar_ritmo(beats_payload, onsets_payload, breakpoints, modo)}

        if op == "stems":
            modelo = "htdemucs" if cfg.get("model") == "htdemucs" else "htdemucs_6s"
            out_dir = Path(self.temp_dir.name) / f"stems-{job.id}"
            out_dir.mkdir(parents=True, exist_ok=True)
            args = ["--mode", "separate", "--input", wav, "--output-dir", str(out_dir), "--model", modelo]
            stems_cfg = {k: cfg[k] for k in ("shifts", "overlap", "segment") if cfg.get(k) is not None}
            if stems_cfg:
                args.extend(["--config-json", json.dumps(stems_cfg)])
            bruto = self.executor_fn(
                motores["separate_stems"],
                self.tools_dir,
                args,
                wsl_cfg=wsl_cfg,
                timeout_s=PRAZO_JOB,
                evento_cancelar=job.interrupcao,
            )
            track_dir = out_dir / modelo / take.caminho.stem
            itens = []
            nomes_pt = {
                "vocals": "Voz",
                "drums": "Bateria",
                "bass": "Baixo",
                "guitar": "Guitarra",
                "piano": "Piano",
                "other": "Outros",
            }
            if track_dir.is_dir():
                for wav_stem in sorted(track_dir.glob("*.wav")):
                    with self.lock:
                        self.artefatos[(job.id, wav_stem.name)] = wav_stem
                    itens.append({
                        "id": wav_stem.stem,
                        "nome": nomes_pt.get(wav_stem.stem, wav_stem.stem.title()),
                        "arquivo": wav_stem.name,
                        "url": f"/api/musica/v1/jobs/{job.id}/artefatos/{wav_stem.name}",
                        "bytes": wav_stem.stat().st_size,
                    })
                with self.lock:
                    self.pastas_jobs[job.id] = track_dir
            return {
                "stems": {
                    "jobId": job.id,
                    "model": bruto.get("model", modelo),
                    "latencyMs": bruto.get("latency_ms", 0),
                    "pasta": str(track_dir),
                    "itens": itens,
                }
            }

        if op == "guitar_suggest":
            bruto = self.executor_fn(
                motores["separate_guitar_timbres"],
                self.tools_dir,
                ["suggest", wav],
                wsl_cfg=wsl_cfg,
                timeout_s=PRAZO_JOB,
                evento_cancelar=job.interrupcao,
            )
            return {"guitarSuggest": {"references": bruto.get("references")}}

        if op == "guitar_separate":
            refs = cfg.get("references")
            if not isinstance(refs, list) or len(refs) != 4:
                raise ValueError("Informe 4 tempos de referência [aInicio, aFim, bInicio, bFim].")
            out_dir = Path(self.temp_dir.name) / f"guitar-{job.id}"
            out_dir.mkdir(parents=True, exist_ok=True)
            args = [
                "separate",
                wav,
                "--output",
                str(out_dir),
                "--references",
                *(str(float(x)) for x in refs),
                "--iterations",
                str(int(cfg.get("iterations", 18))),
                "--smoothing",
                str(float(cfg.get("smoothing", 0.25))),
                "--mask-power",
                str(float(cfg.get("mask_power", 2))),
            ]
            self.executor_fn(
                motores["separate_guitar_timbres"],
                self.tools_dir,
                args,
                wsl_cfg=wsl_cfg,
                timeout_s=PRAZO_JOB,
                evento_cancelar=job.interrupcao,
            )
            itens = []
            for arquivo_nome, label in (("guitarra-a.wav", "Guitarra A"), ("guitarra-b.wav", "Guitarra B")):
                arq = out_dir / arquivo_nome
                if arq.is_file():
                    with self.lock:
                        self.artefatos[(job.id, arquivo_nome)] = arq
                    itens.append({
                        "id": arq.stem,
                        "nome": label,
                        "arquivo": arquivo_nome,
                        "url": f"/api/musica/v1/jobs/{job.id}/artefatos/{arquivo_nome}",
                        "bytes": arq.stat().st_size,
                    })
            with self.lock:
                self.pastas_jobs[job.id] = out_dir
            return {"guitarSeparate": {"jobId": job.id, "pasta": str(out_dir), "itens": itens}}

        raise ValueError(f"Operação não implementada: {op}")

    def processar(self, job: JobMusica, take: TakeLocal):
        inicio = monotonic()
        try:
            with self.lock:
                self.limpar()
                if job.fim:
                    return
                job.alterar("processando", filaMs=round((inicio - job.chegada) * 1000))

            resultado = self._executar_operacao(job, take)

            with self.lock:
                self.limpar()
                if job.fim:
                    return
                ms = round((monotonic() - inicio) * 1000)
                if job.interrupcao.is_set():
                    job.alterar("cancelado", processamentoMs=ms)
                else:
                    job.alterar("concluido", processamentoMs=ms, resultado=resultado)
        except InterruptedError:
            with self.lock:
                if not job.fim:
                    job.alterar("cancelado", processamentoMs=round((monotonic() - inicio) * 1000))
        except TimeoutError as erro:
            with self.lock:
                if not job.fim:
                    job.alterar("falhou", motivo="prazo", detalhe=str(erro))
        except Exception as erro:
            with self.lock:
                if not job.fim:
                    if job.interrupcao.is_set():
                        job.alterar("cancelado")
                    else:
                        job.alterar("falhou", motivo="motor", detalhe=str(erro)[:300])
        finally:
            with self.lock:
                self.em_execucao -= 1


class ServidorLocal(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(
        self,
        porta: int,
        dist: Path | None,
        config_motores: dict[str, Any],
        config_dir: Path,
        fila_transcricao: Any = None,
        executor_fn: Callable[..., dict[str, Any]] = executar_script,
    ):
        super().__init__(("127.0.0.1", porta), HandlerLocal)
        self.pasta = dist.resolve(strict=True) if dist else None
        self.host = f"127.0.0.1:{self.server_port}"
        self.hosts_aceitos = {self.host, f"localhost:{self.server_port}"}
        self.origem = f"http://{self.host}"
        self.segredo = secrets.token_bytes(32)
        self.config_motores = config_motores
        self.config_dir = config_dir
        self.fila_musica = FilaMusica(config_motores, config_dir, executor_fn=executor_fn)
        self.fila_transcricao = fila_transcricao
        self.youtube_streams: dict[str, dict[str, Any]] = {}
        self.youtube_downloads: dict[str, dict[str, Any]] = {}
        self._yt_lock = Lock()
        self.slots = BoundedSemaphore(16)
        self._saude_lock = Lock()
        self._saude_cache: tuple[float, dict[str, Any]] | None = None

    def obter_saude(self, forcar: bool = False) -> dict[str, Any]:
        with self._saude_lock:
            agora = monotonic()
            if not forcar and self._saude_cache and agora - self._saude_cache[0] < 60.0:
                return self._saude_cache[1]
            dados = verificar_saude(self.config_motores, self.config_dir)
            self._saude_cache = (agora, dados)
            return dados

    def service_actions(self):
        with self.fila_musica.lock:
            self.fila_musica.limpar()
        if self.fila_transcricao is not None:
            with self.fila_transcricao.lock:
                self.fila_transcricao.limpar()

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except BaseException:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()


class HandlerLocal(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def setup(self):
        self.request.settimeout(300)
        super().setup()

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def traduzir_sessao(self, chave: str) -> str:
        return hmac.new(self.server.segredo, chave.encode(), "sha256").hexdigest()

    def sessao(self) -> str | None:
        try:
            dados = SimpleCookie(self.headers.get("Cookie", ""))
            chave, mac = dados[COOKIE].value.split(".")
            if re.fullmatch(r"[0-9a-f]{32}", chave) and hmac.compare_digest(mac, self.traduzir_sessao(chave)):
                return chave
        except (KeyError, ValueError):
            pass
        return None

    def json(self, status: int, corpo: Any, **headers: Any):
        dados = json.dumps(corpo, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(dados)))
        for nome, valor in headers.items():
            self.send_header(nome.replace("_", "-"), str(valor))
        self.end_headers()
        self.wfile.write(dados)

    def _validar_origem_mutacao(self):
        origem = self.headers.get("Origin")
        if origem and not _ORIGIN_LOCAL_RE.fullmatch(origem):
            raise Recusa(403, "origem")

    def _emitir_cookie_se_ausente(self, dono: str | None) -> tuple[str, dict[str, str]]:
        if dono is not None:
            return dono, {}
        novo = secrets.token_hex(16)
        cab = {"Set_Cookie": f"{COOKIE}={novo}.{self.traduzir_sessao(novo)}; Path=/api/; HttpOnly; SameSite=Strict"}
        return novo, cab

    def _ler_corpo(self, limite: int) -> bytes:
        if self.headers.get("Transfer-Encoding"):
            raise Recusa(415, "formato")
        tamanho = self.headers.get("Content-Length", "")
        if not re.fullmatch(r"[0-9]{1,10}", tamanho):
            raise Recusa(400, "tamanho")
        n = int(tamanho)
        if n > limite:
            raise Recusa(413, "tamanho")
        dados = self.rfile.read(n)
        if len(dados) != n:
            raise Recusa(400, "upload_incompleto")
        return dados

    def api_saude(self, query: str):
        if self.command != "GET":
            raise Recusa(405, "operacao")
        params = parse_qs(query)
        forcar = params.get("atualizar", ["0"])[0] == "1"
        self.json(200, self.server.obter_saude(forcar=forcar))

    def api_musica(self, caminho: str):
        metodo = self.command
        dono = self.sessao()
        if metodo in {"POST", "DELETE"}:
            self._validar_origem_mutacao()

        if caminho == "capacidade" and metodo == "GET":
            dono, cab = self._emitir_cookie_se_ausente(dono)
            self.json(
                200,
                {
                    "nome": "Panda local · Gateway Musical",
                    "formato": "audio/wav",
                    "maxBytes": MAX_BYTES_MUSICA,
                    "maxSegundos": MAX_SEGUNDOS_MUSICA,
                    "cancelar": True,
                    "intervaloMs": 1000,
                    "operacoes": list(OPERACOES_SUPORTADAS),
                },
                **cab,
            )
            return

        if dono is None:
            raise Recusa(401, "sessao")

        if caminho == "takes" and metodo == "POST":
            if self.headers.get("Content-Type") != "audio/wav":
                raise Recusa(415, "formato")
            dados = self._ler_corpo(MAX_BYTES_MUSICA)
            self.json(201, self.server.fila_musica.registrar_take(dono, dados))
            return

        if caminho == "jobs" and metodo == "POST":
            tentativa = identificador(self.headers.get("Idempotency-Key"))
            if not (self.headers.get("Content-Type") or "").startswith("application/json"):
                raise Recusa(415, "formato")
            bruto = self._ler_corpo(65536)
            try:
                corpo = json.loads(bruto.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as erro:
                raise Recusa(400, "json_invalido") from erro
            self.json(202, self.server.fila_musica.criar_job(dono, tentativa, corpo))
            return

        partes = caminho.split("/")
        if len(partes) == 2 and partes[0] == "jobs" and metodo in {"GET", "DELETE"}:
            self.json(200, self.server.fila_musica.estado(dono, identificador(partes[1]), cancelar=metodo == "DELETE"))
        elif len(partes) == 4 and partes[0] == "jobs" and partes[2] == "artefatos" and metodo == "GET":
            arq = self.server.fila_musica.obter_artefato(dono, identificador(partes[1]), partes[3])
            dados = arq.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)
        elif len(partes) == 3 and partes[0] == "jobs" and partes[2] == "abrir-pasta" and metodo == "POST":
            pasta = self.server.fila_musica.obter_pasta_job(dono, identificador(partes[1]))
            if sys.platform == "win32":
                os.startfile(str(pasta))  # type: ignore[attr-defined]
            self.json(200, {"ok": True, "pasta": str(pasta)})
        elif len(partes) == 2 and partes[0] == "youtube" and partes[1] == "resolver" and metodo == "POST":
            if not (self.headers.get("Content-Type") or "").startswith("application/json"):
                raise Recusa(415, "formato")
            bruto = self._ler_corpo(16384)
            try:
                corpo = json.loads(bruto.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as erro:
                raise Recusa(400, "json_invalido") from erro
            url_limpa = validar_url_youtube(corpo.get("url", ""))
            resolvido = resolver_stream_youtube(url_limpa)
            stream_id = str(uuid4())
            with self.server._yt_lock:
                agora = monotonic()
                for sid in [k for k, v in self.server.youtube_streams.items() if agora - v["criado_em"] > RETENCAO]:
                    del self.server.youtube_streams[sid]
                self.server.youtube_streams[stream_id] = {
                    "dono": dono,
                    "url": resolvido["url"],
                    "headers": resolvido["headers"],
                    "criado_em": agora,
                }
            self.json(
                200,
                {
                    "streamId": stream_id,
                    "titulo": resolvido["titulo"],
                    "duracao": resolvido["duracao"],
                    "streamPath": f"/api/musica/v1/youtube/stream/{stream_id}",
                },
            )
        elif len(partes) == 3 and partes[0] == "youtube" and partes[1] == "stream" and metodo == "GET":
            stream_id = identificador(partes[2])
            with self.server._yt_lock:
                item = self.server.youtube_streams.get(stream_id)
            if item is None or item["dono"] != dono:
                raise Recusa(404, "stream_desconhecido")
            hdrs = dict(item["headers"])
            if "Range" in self.headers:
                hdrs["Range"] = self.headers["Range"]
            req_yt = UrlRequest(item["url"], headers=hdrs)
            with urlopen(req_yt, timeout=30) as upstream:
                self.send_response(upstream.status)
                for h_nome in ("Content-Type", "Content-Length", "Content-Range", "Accept-Ranges"):
                    val = upstream.headers.get(h_nome)
                    if val:
                        self.send_header(h_nome, val)
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                while True:
                    chunk = upstream.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
        elif len(partes) == 2 and partes[0] == "youtube" and partes[1] == "baixar" and metodo == "POST":
            if not (self.headers.get("Content-Type") or "").startswith("application/json"):
                raise Recusa(415, "formato")
            bruto = self._ler_corpo(16384)
            try:
                corpo = json.loads(bruto.decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as erro:
                raise Recusa(400, "json_invalido") from erro
            url_limpa = validar_url_youtube(corpo.get("url", ""))
            formato = str(corpo.get("formato") or "wav").lower()
            pasta_temp = Path(self.server.fila_musica.temp_dir.name)
            arq, titulo, mime = baixar_audio_youtube(url_limpa, formato, pasta_temp)
            dl_id = str(uuid4())
            nome_limpo = re.sub(r"[^\w\s-]", "", titulo).strip()[:50] or "youtube"
            nome_arquivo = f"{nome_limpo}.{formato}"
            with self.server._yt_lock:
                self.server.youtube_downloads[dl_id] = {
                    "dono": dono,
                    "caminho": arq,
                    "mime": mime,
                    "arquivo": nome_arquivo,
                    "criado_em": monotonic(),
                }
            self.json(
                200,
                {
                    "downloadId": dl_id,
                    "titulo": titulo,
                    "arquivo": nome_arquivo,
                    "mime": mime,
                    "url": f"/api/musica/v1/youtube/arquivo/{dl_id}",
                },
            )
        elif len(partes) == 3 and partes[0] == "youtube" and partes[1] == "arquivo" and metodo == "GET":
            dl_id = identificador(partes[2])
            with self.server._yt_lock:
                item = self.server.youtube_downloads.get(dl_id)
            if item is None or item["dono"] != dono or not item["caminho"].is_file():
                raise Recusa(404, "arquivo_desconhecido")
            dados = item["caminho"].read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", item["mime"])
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)
        elif len(partes) == 2 and partes[0] == "tentativas" and metodo == "GET":
            self.json(200, self.server.fila_musica.estado(dono, identificador(partes[1]), tentativa=True))
        else:
            raise Recusa(404, "operacao")

    def api_transcricao(self, caminho: str):
        fila = self.server.fila_transcricao
        if fila is None:
            raise Recusa(503, "transcricao_nao_configurada")
        metodo = self.command
        dono = self.sessao()
        if metodo in {"POST", "DELETE"}:
            self._validar_origem_mutacao()
        if caminho == "capacidade" and metodo == "GET":
            dono, cab = self._emitir_cookie_se_ausente(dono)
            self.json(
                200,
                {
                    "nome": "Panda local · faster-whisper",
                    "formato": "audio/wav",
                    "maxBytes": MAX_BYTES_TRANSCRICAO,
                    "maxSegundos": MAX_SEGUNDOS_TRANSCRICAO,
                    "cancelar": True,
                    "intervaloMs": 1000,
                },
                **cab,
            )
            return
        if dono is None:
            raise Recusa(401, "sessao")
        if caminho == "jobs" and metodo == "POST":
            tentativa = identificador(self.headers.get("Idempotency-Key"))
            if self.headers.get("Content-Type") != "audio/wav":
                raise Recusa(415, "formato")
            dados = self._ler_corpo(MAX_BYTES_TRANSCRICAO)
            self.json(202, fila.criar(dono, tentativa, dados))
            return
        partes = caminho.split("/")
        if len(partes) == 2 and partes[0] == "jobs" and metodo in {"GET", "DELETE"}:
            self.json(200, fila.estado(dono, identificador(partes[1]), cancelar=metodo == "DELETE"))
        elif len(partes) == 2 and partes[0] == "tentativas" and metodo == "GET":
            self.json(200, fila.estado(dono, identificador(partes[1]), tentativa=True))
        else:
            raise Recusa(404, "operacao")

    def atender(self):
        try:
            host_header = self.headers.get("Host")
            if host_header not in self.server.hosts_aceitos or self.headers.get("Sec-Fetch-Site") == "cross-site":
                raise Recusa(403, "origem")
            partes = urlsplit(self.path)
            caminho = partes.path
            if caminho == "/api/local/v1/saude":
                self.api_saude(partes.query)
                return
            if caminho.startswith("/api/musica/v1/"):
                self.api_musica(caminho[len("/api/musica/v1/"):])
                return
            if caminho.startswith("/api/transcricao/v1/"):
                self.api_transcricao(caminho[len("/api/transcricao/v1/"):])
                return
            if self.server.pasta is None:
                raise Recusa(404, "arquivo")
            # Firebase OAuth autoriza localhost; preservar a origem canonica inclusive em favoritos antigos.
            if host_header == self.server.host and caminho in {"/", "/index.html", "/anotacoes-offline/", "/estudos-offline/"}:
                self.send_response(302)
                self.send_header("Location", f"http://localhost:{self.server.server_port}{self.path}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            if self.command not in {"GET", "HEAD"}:
                raise Recusa(405, "operacao")
            self.directory = str(self.server.pasta)
            if caminho == "/":
                self.path = "/index.html"
            arquivo = Path(self.translate_path(self.path)).resolve()
            if not arquivo.is_relative_to(self.server.pasta) or not arquivo.is_file():
                raise Recusa(404, "arquivo")
            if self.command == "GET":
                super().do_GET()
            else:
                super().do_HEAD()
        except Recusa as erro:
            headers = {"Retry_After": erro.retentar} if erro.retentar else {}
            self.json(erro.status, {"codigo": erro.codigo}, **headers)
        except (BrokenPipeError, ConnectionResetError, TimeoutError):
            self.close_connection = True
        except Exception as erro:
            self.json(500, {"codigo": "erro_interno", "detalhe": str(erro)[:300]})

    do_GET = do_HEAD = do_POST = do_DELETE = atender


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--porta", type=int, default=8787)
    parser.add_argument("--dist", type=Path, default=None, help="Pasta dist/ do build React (opcional)")
    parser.add_argument("--config", type=Path, default=SERVICO_LOCAL_DIR / "motores.local.json")
    parser.add_argument("--modelo", type=Path, default=None, help="Diretório opcional do faster-whisper")
    parser.add_argument("--threads", type=int, default=4)
    args = parser.parse_args()

    if args.dist is not None and not (args.dist / "index.html").is_file():
        parser.error("Build não encontrado em --dist.")

    config_motores = carregar_config_motores(args.config)
    fila_transcricao = None
    if args.modelo is not None:
        trans_dir = (SERVICO_LOCAL_DIR.parent / "servico-transcricao").resolve()
        sys.path.insert(0, str(trans_dir))
        import servidor as srv_transcricao  # type: ignore
        fila_transcricao = srv_transcricao.Fila(srv_transcricao.motor_whisper(args.modelo, args.threads))

    with ServidorLocal(args.porta, args.dist, config_motores, args.config.parent, fila_transcricao) as srv:
        print(f"Panda Gateway Local · {srv.origem}", flush=True)
        try:
            srv.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            srv.fila_musica.fechar()
            if srv.fila_transcricao is not None:
                srv.fila_transcricao.executor.shutdown(cancel_futures=True)


if __name__ == "__main__":
    main()
