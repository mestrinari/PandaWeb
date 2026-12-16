"""Serviço local Panda. As amostras e os jobs vivem somente na memória."""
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
from pathlib import Path
import re
import secrets
from threading import BoundedSemaphore, Event, Lock
from time import monotonic
from urllib.parse import urlsplit
from uuid import UUID, uuid4
import wave

TAXA = 16000
MAX_SEGUNDOS = 180
MAX_BYTES = 44 + TAXA * 2 * MAX_SEGUNDOS
RETENCAO = 900
PRAZO_JOB = 300
TERMINAIS = {"concluido", "falhou", "cancelado"}
BASE = "/api/transcricao/v1/"
COOKIE = "panda_sessao"


class Recusa(Exception):
    def __init__(self, status, codigo, retentar=None):
        self.status, self.codigo, self.retentar = status, codigo, retentar


def identificador(valor):
    if not valor or not re.fullmatch(r"[0-9a-f-]{36}", valor):
        raise Recusa(400, "identificador_invalido")
    try:
        chave = UUID(valor)
    except ValueError as erro:
        raise Recusa(400, "identificador_invalido") from erro
    if chave.version != 4 or str(chave) != valor:
        raise Recusa(400, "identificador_invalido")
    return valor


def ler_wav(dados):
    try:
        # O cliente exporta o cabeçalho PCM canônico. Validar antes do decoder.
        if (len(dados) < 46 or dados[:4] != b"RIFF" or dados[8:16] != b"WAVEfmt " or
                dados[36:40] != b"data" or len(dados) % 2 or
                int.from_bytes(dados[4:8], "little") != len(dados) - 8 or
                int.from_bytes(dados[40:44], "little") != len(dados) - 44 or
                dados[16:20] != b"\x10\x00\x00\x00" or
                dados[28:34] != b"\x00\x7d\x00\x00\x02\x00"):
            raise ValueError
        with wave.open(io.BytesIO(dados), "rb") as audio:
            if (audio.getnchannels(), audio.getsampwidth(), audio.getframerate()) != (1, 2, TAXA):
                raise ValueError
            segundos = audio.getnframes() / TAXA
    except (wave.Error, EOFError, ValueError) as erro:
        raise Recusa(415, "pcm_invalido") from erro
    if not 0 < segundos <= MAX_SEGUNDOS:
        raise Recusa(413, "duracao_excedida")
    return segundos


def carimbo():
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


@dataclass
class Job:
    dono: str
    tentativa: str
    assinatura: bytes
    segundos: float
    id: str = field(default_factory=lambda: str(uuid4()))
    interrupcao: Event = field(default_factory=Event)
    chegada: float = field(default_factory=monotonic)
    fim: float = 0
    resposta: dict = field(default_factory=dict)

    def __post_init__(self):
        self.resposta = {
            "id": self.id, "tentativa": self.tentativa, "segundos": self.segundos,
            "estado": "enfileirado", "revisao": 0, "atualizadoEm": carimbo(),
        }

    def alterar(self, estado, **campos):
        self.resposta.pop("progresso", None)
        self.resposta.update(estado=estado, revisao=self.resposta["revisao"] + 1,
                             atualizadoEm=max(self.resposta["atualizadoEm"], carimbo()), **campos)
        if estado in TERMINAIS:
            self.fim = monotonic()


class Fila:
    def __init__(self, motor):
        self.motor = motor
        self.lock = Lock()
        self.executor = ThreadPoolExecutor(max_workers=1)
        self.jobs: dict[str, Job] = {}
        self.tentativas: dict[tuple[str, str], Job] = {}
        self.em_execucao = 0

    def limpar(self):
        agora = monotonic()
        for job in list(self.jobs.values()):
            if job.fim and agora - job.fim >= RETENCAO:
                del self.jobs[job.id]
                del self.tentativas[job.dono, job.tentativa]
            if not job.fim and agora - job.chegada >= PRAZO_JOB:
                job.interrupcao.set()
                job.alterar("falhou", motivo="prazo")

    def criar(self, dono, tentativa, dados):
        assinatura = hashlib.sha256(dados).digest()
        segundos = ler_wav(dados)
        with self.lock:
            self.limpar()
            existente = self.tentativas.get((dono, tentativa))
            if existente:
                if assinatura != existente.assinatura:
                    raise Recusa(409, "tentativa_conflitante")
                return existente.resposta.copy()
            if self.em_execucao >= 3 or len(self.jobs) >= 200:
                raise Recusa(429, "fila_cheia", 5)
            job = Job(dono, tentativa, assinatura, segundos)
            self.jobs[job.id] = self.tentativas[dono, tentativa] = job
            self.em_execucao += 1
            self.executor.submit(self.processar, job, dados)
            return job.resposta.copy()

    def estado(self, dono, chave, tentativa=False, cancelar=False):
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

    def processar(self, job, dados):
        try:
            with self.lock:
                self.limpar()
                if job.fim:
                    return
                inicio = monotonic()
                job.alterar("processando", filaMs=round((inicio - job.chegada) * 1000))
            segmentos = []
            for primeiro, ultimo, texto in self.motor(dados):
                if job.interrupcao.is_set() or monotonic() - job.chegada >= PRAZO_JOB:
                    break
                anterior = segmentos[-1]["fim"] if segmentos else 0
                primeiro, ultimo = max(primeiro, anterior), min(ultimo, job.segundos)
                texto = texto.strip()
                if ultimo > primeiro and texto:
                    segmentos.append({"inicio": primeiro, "fim": ultimo, "texto": texto})
            with self.lock:
                self.limpar()
                if job.fim:
                    return
                ms = round((monotonic() - inicio) * 1000)
                if job.interrupcao.is_set():
                    job.alterar("cancelado", processamentoMs=ms)
                else:
                    job.alterar("concluido", processamentoMs=ms, segmentos=segmentos,
                                texto=" ".join(s["texto"] for s in segmentos))
        except Exception:
            with self.lock:
                if not job.fim:
                    if job.interrupcao.is_set():
                        job.alterar("cancelado")
                    else:
                        job.alterar("falhou", motivo="motor")
        finally:
            with self.lock:
                self.em_execucao -= 1


def motor_whisper(pasta, threads):
    import numpy as np
    from faster_whisper import WhisperModel
    modelo = WhisperModel(str(pasta.resolve(strict=True)), device="cpu", compute_type="int8",
                          cpu_threads=threads, local_files_only=True)

    def executar(dados):
        pcm = np.frombuffer(dados, dtype="<i2", offset=44).astype(np.float32) / 32768.0
        segmentos, _ = modelo.transcribe(pcm, language="pt", beam_size=3,
                                        vad_filter=True, condition_on_previous_text=False)
        for segmento in segmentos:
            yield segmento.start, segmento.end, segmento.text

    return executar


class Servidor(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, porta, dist, motor):
        super().__init__(("127.0.0.1", porta), Handler)
        self.pasta = dist.resolve(strict=True)
        self.host = f"127.0.0.1:{self.server_port}"
        self.origem = f"http://{self.host}"
        self.segredo = secrets.token_bytes(32)
        self.fila = Fila(motor)
        self.slots = BoundedSemaphore(16)

    def service_actions(self):
        with self.fila.lock:
            self.fila.limpar()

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


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def setup(self):
        self.request.settimeout(15)
        super().setup()

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def traduzir_sessao(self, chave):
        return hmac.new(self.server.segredo, chave.encode(), "sha256").hexdigest()

    def sessao(self):
        try:
            dados = SimpleCookie(self.headers.get("Cookie", ""))
            chave, mac = dados[COOKIE].value.split(".")
            if re.fullmatch(r"[0-9a-f]{32}", chave) and hmac.compare_digest(mac, self.traduzir_sessao(chave)):
                return chave
        except (KeyError, ValueError):
            pass

    def json(self, status, corpo, **headers):
        dados = json.dumps(corpo, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(dados)))
        for nome, valor in headers.items():
            self.send_header(nome.replace("_", "-"), str(valor))
        self.end_headers()
        self.wfile.write(dados)

    def api(self, caminho):
        metodo = self.command
        dono = self.sessao()
        if metodo in {"POST", "DELETE"} and self.headers.get("Origin") != self.server.origem:
            raise Recusa(403, "origem")
        if caminho == "capacidade" and metodo == "GET":
            cabecalho = {}
            if dono is None:
                dono = secrets.token_hex(16)
                cabecalho["Set_Cookie"] = f"{COOKIE}={dono}.{self.traduzir_sessao(dono)}; Path={BASE}; HttpOnly; SameSite=Strict"
            self.json(200, {"nome": "Panda local · faster-whisper", "formato": "audio/wav", "maxBytes": MAX_BYTES,
                            "maxSegundos": MAX_SEGUNDOS, "cancelar": True, "intervaloMs": 1000}, **cabecalho)
            return
        if dono is None:
            raise Recusa(401, "sessao")
        if caminho == "jobs" and metodo == "POST":
            tentativa = identificador(self.headers.get("Idempotency-Key"))
            if self.headers.get("Content-Type") != "audio/wav" or self.headers.get("Transfer-Encoding"):
                raise Recusa(415, "formato")
            tamanho = self.headers.get("Content-Length", "")
            if not re.fullmatch(r"[0-9]{1,10}", tamanho):
                raise Recusa(400, "tamanho")
            n = int(tamanho)
            if n > MAX_BYTES:
                raise Recusa(413, "tamanho")
            dados = self.rfile.read(n)
            if len(dados) != n:
                raise Recusa(400, "upload_incompleto")
            self.json(202, self.server.fila.criar(dono, tentativa, dados))
            return
        partes = caminho.split("/")
        if len(partes) == 2 and partes[0] == "jobs" and metodo in {"GET", "DELETE"}:
            self.json(200, self.server.fila.estado(dono, identificador(partes[1]), cancelar=metodo == "DELETE"))
        elif len(partes) == 2 and partes[0] == "tentativas" and metodo == "GET":
            self.json(200, self.server.fila.estado(dono, identificador(partes[1]), tentativa=True))
        else:
            raise Recusa(404, "operacao")

    def atender(self):
        try:
            if self.headers.get("Host") != self.server.host or self.headers.get("Sec-Fetch-Site") == "cross-site":
                raise Recusa(403, "origem")
            caminho = urlsplit(self.path).path
            if caminho.startswith(BASE):
                self.api(caminho[len(BASE):])
                return
            if self.command not in {"GET", "HEAD"}:
                raise Recusa(405, "operacao")
            # Servir arquivos do build apenas, sem listagem de diretórios.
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

    do_GET = do_HEAD = do_POST = do_DELETE = atender


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--modelo", type=Path, required=True, help="Diretório local do modelo CTranslate2")
    parser.add_argument("--dist", type=Path, default=Path("dist"))
    parser.add_argument("--porta", type=int, default=8787)
    parser.add_argument("--threads", type=int, default=4)
    args = parser.parse_args()
    if not (args.dist / "index.html").is_file():
        parser.error("Build não encontrado. Gere a variante local com a integração habilitada.")
    if not 1 <= args.threads <= 32:
        parser.error("Use de 1 a 32 threads.")
    motor = motor_whisper(args.modelo, args.threads)
    with Servidor(args.porta, args.dist, motor) as servidor:
        print(f"Panda Metaleiro · {servidor.origem}", flush=True)
        try:
            servidor.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            servidor.fila.executor.shutdown(cancel_futures=True)


if __name__ == "__main__":
    main()
