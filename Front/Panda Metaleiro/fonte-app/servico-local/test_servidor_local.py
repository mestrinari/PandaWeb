"""Testes unitários do gateway local Panda (sem depender do WSL ativo)."""
from __future__ import annotations

import io
import http.client
from tempfile import TemporaryDirectory
import json
from pathlib import Path
import subprocess
import sys
from threading import Thread
import time
import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import HTTPCookieProcessor, Request, build_opener
from uuid import uuid4
import wave

SERVICO_DIR = Path(__file__).resolve().parent
if str(SERVICO_DIR) not in sys.path:
    sys.path.insert(0, str(SERVICO_DIR))

from executor import caminho_para_wsl, executar_script, expandir_wsl, testar_wsl
from harmonia import carregar_base_acordes, comparar_acordes
from harmonia.comparador import _normalizar_nota
from posprocessamento import consolidar_afinador, consolidar_estrutura, consolidar_harmonia, consolidar_ritmo
from servidor import MAX_BYTES_MUSICA, MAX_SEGUNDOS_MUSICA, Recusa, ServidorLocal, ler_wav_musica, validar_url_youtube


def wav_teste(canais: int = 2, taxa: int = 44100, segundos: float = 0.5) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(canais)
        w.setsampwidth(2)
        w.setframerate(taxa)
        w.writeframes(b"\x00\x01" * int(taxa * segundos) * canais)
    return buf.getvalue()


class TestesUnitariosGateway(unittest.TestCase):
    def test_upload_recupera_pasta_temporaria_removida_com_gateway_ativo(self):
        with TemporaryDirectory() as temp:
            server = ServidorLocal(0, Path(temp), {"motores": {}}, Path(temp))
            try:
                pasta = Path(server.fila_musica.temp_dir.name)
                pasta.rmdir()
                dados = wav_teste()
                take = server.fila_musica.registrar_take("sessao-teste", dados)
                self.assertEqual((pasta / f"{take['takeToken']}.wav").read_bytes(), dados)
                self.assertEqual(take["segundos"], 0.5)
            finally:
                server.server_close()
                server.fila_musica.fechar()

    def test_pagina_por_ip_redireciona_para_localhost_sem_redirecionar_api(self):
        with TemporaryDirectory() as temp:
            (Path(temp) / "index.html").write_text("Panda", encoding="utf-8")
            server = ServidorLocal(0, Path(temp), {"motores": {}}, Path(temp))
            worker = Thread(target=server.serve_forever, daemon=True)
            worker.start()
            try:
                client = http.client.HTTPConnection("127.0.0.1", server.server_port)
                client.request("GET", "/")
                response = client.getresponse()
                self.assertEqual(response.status, 302)
                self.assertEqual(response.getheader("Location"), f"http://localhost:{server.server_port}/")
                response.read()
                client.request("GET", "/api/musica/v1/capacidade")
                response = client.getresponse()
                self.assertEqual(response.status, 200)
                self.assertEqual(json.loads(response.read())["maxSegundos"], 172800)
                client.close()
            finally:
                server.shutdown()
                server.server_close()
                server.fila_musica.fechar()

    def test_duracao_musical_aceita_novo_teto_e_rejeita_excesso(self):
        dados = wav_teste()
        with patch("servidor.wave.open") as abrir:
            audio = abrir.return_value.__enter__.return_value
            audio.getnchannels.return_value = 2
            audio.getsampwidth.return_value = 2
            audio.getframerate.return_value = 8000
            audio.getnframes.return_value = MAX_SEGUNDOS_MUSICA * 8000
            self.assertEqual(ler_wav_musica(dados)[0], 172800)
            audio.getnframes.return_value += 8000
            with self.assertRaises(Recusa) as erro:
                ler_wav_musica(dados)
            self.assertEqual((erro.exception.status, erro.exception.codigo), (413, "duracao_excedida"))

    def test_traducao_wsl(self):
        self.assertEqual(
            caminho_para_wsl(r"D:\Laboratorio\03-Inteligencia-Artificial\Modelos\BTC.pt"),
            "/mnt/d/Laboratorio/03-Inteligencia-Artificial/Modelos/BTC.pt",
        )
        self.assertEqual(expandir_wsl("$HOME/AI-LAB/venvs/ia-base/bin/python", "/home/eriko"), "/home/eriko/AI-LAB/venvs/ia-base/bin/python")
        self.assertEqual(caminho_para_wsl("/mnt/c/teste.wav"), "/mnt/c/teste.wav")

    def test_consolidar_harmonia(self):
        bruto = {
            "chords": {
                "engines": {
                    "chordino": {"segments": [{"start": 0.0, "end": 2.0, "chord": "G"}, {"start": 2.0, "end": 4.0, "chord": "D"}]},
                    "btc": {"segments": [{"start": 0.0, "end": 2.0, "chord": "G"}, {"start": 2.0, "end": 4.0, "chord": "D:maj"}]},
                }
            }
        }
        res = consolidar_harmonia(bruto)
        self.assertEqual(res["tonalidade"], "G maior")
        self.assertEqual(res["acordesDistintos"], 2)
        self.assertEqual(res["acordoMedioPct"], 100)
        self.assertEqual(len(res["comparativo"]), 2)

    def test_comparar_acordes_base_usuario(self):
        enarmonias, acordes = carregar_base_acordes()
        self.assertEqual(_normalizar_nota("Cbb", enarmonias), "A#")
        self.assertEqual(_normalizar_nota("E", enarmonias), _normalizar_nota("Fb", enarmonias))
        self.assertEqual(acordes["C7M"].notas[0].funcao, "T")
        self.assertEqual(acordes["C7M"].notas[0].funcao_harmonica, "fundamental")

        res = comparar_acordes("C7M", "Dm")
        self.assertEqual(res["origem"], "base")
        self.assertEqual(res["tonalidades"], ("C", "C"))
        self.assertGreater(res["acordoPct"], 0)

        bruto = {
            "chords": {
                "engines": {
                    "chordino": {"segments": [{"start": 0.0, "end": 2.0, "chord": "C7M"}]},
                    "btc": {"segments": [{"start": 0.0, "end": 2.0, "chord": "Dm"}]},
                }
            }
        }
        harm = consolidar_harmonia(bruto)
        self.assertEqual(harm["acordoMedioPct"], res["acordoPct"])

    def test_consolidar_estrutura(self):
        bruto = {
            "engine": "msaf-foote",
            "durationSeconds": 12.0,
            "boundaries": [4.0, 8.0],
            "descriptors": [[1.0, 0.0], [0.0, 1.0], [1.0, 0.0]],
        }
        res = consolidar_estrutura(bruto)
        self.assertEqual(len(res["secoes"]), 3)
        self.assertEqual([s["grupo"] for s in res["secoes"]], ["A", "B", "A"])

    def test_consolidar_ritmo(self):
        beats = {"durationSeconds": 6.0, "beats": [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0], "downbeats": [0.5, 2.5]}
        onsets = {"durationSeconds": 6.0, "onsets": [0.5, 1.0, 1.5]}
        res = consolidar_ritmo(beats, onsets, [3], "direct")
        self.assertEqual(res["bpm"], 120)
        self.assertEqual(res["compasso"], "4/4")
        self.assertEqual(len(res["trechos"]), 2)
        self.assertEqual(res["beats"], [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0])
        self.assertEqual(res["downbeats"], [0.5, 2.5])

    def test_consolidar_afinador(self):
        bruto = {
            "tuner": {
                "engines": {
                    "swiftf0": {"median_hz": 440.0, "mean_confidence": 0.95, "voiced_frames": 30, "latency_ms": 12.0},
                    "pesto": {"median_hz": 440.0, "mean_confidence": 0.91, "voiced_frames": 28, "latency_ms": 20.0},
                }
            }
        }
        res = consolidar_afinador(bruto)
        self.assertEqual(res["motores"]["swiftf0"]["nota"], "A4")
        self.assertEqual(res["diferencaCents"], 0.0)

    def test_wsl_timeout_retorna_false(self):
        with patch("executor.subprocess.run", side_effect=subprocess.TimeoutExpired(["wsl.exe"], 30)):
            ok, erro = testar_wsl()
        self.assertFalse(ok)
        self.assertIn("30s", erro)

    def test_executar_script_saida_grande_sem_deadlock(self):
        motor_cfg = {"executor": "windows", "python": sys.executable, "script": "dummy.py"}
        with patch("executor.montar_comando", return_value=[
            sys.executable, "-c", "import json; print(json.dumps({'ok': True, 'dados': 'x' * 150000}))"
        ]):
            res = executar_script(motor_cfg, SERVICO_DIR, [], timeout_s=10.0)
        self.assertTrue(res["ok"])
        self.assertEqual(len(res["dados"]), 150000)

    def test_validar_url_youtube(self):
        self.assertEqual(validar_url_youtube("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "https://www.youtube.com/watch?v=dQw4w9WgXcQ")
        self.assertEqual(validar_url_youtube("https://youtu.be/dQw4w9WgXcQ"), "https://youtu.be/dQw4w9WgXcQ")
        with self.assertRaises(Recusa):
            validar_url_youtube("https://evil.example.com/watch?v=123")


class TestesHttpGateway(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.config = {
            "wsl": {"habilitado": False},
            "tools_dir": "../../Tools",
            "motores": {
                "analyze_music": {"executor": "windows", "python": sys.executable, "script": "MusicAudio/analyze_music.py"},
                "measure_loudness": {"executor": "windows", "python": sys.executable, "script": "MusicAudio/measure_loudness.py"},
                "segment_structure": {"executor": "windows", "python": sys.executable, "script": "MusicAudio/segment_structure.py"},
                "track_beats": {"executor": "windows", "python": sys.executable, "script": "MusicAudio/track_beats.py"},
                "detect_onsets": {"executor": "windows", "python": sys.executable, "script": "MusicAudio/detect_onsets.py"},
                "separate_stems": {"executor": "windows", "python": sys.executable, "script": "MusicAudio/separate_stems.py"},
                "separate_guitar_timbres": {"executor": "windows", "python": sys.executable, "script": "MusicAudio/separate_guitar_timbres.py"},
            },
        }

        def fake_exec(motor_cfg, _tools_dir, args_cli, **_kwargs):
            script = motor_cfg["script"]
            if "measure_loudness" in script:
                return {"schemaVersion": 1, "durationSeconds": 0.5, "integratedLufs": -14.2, "samplePeakDbfs": -1.1}
            if "segment_structure" in script:
                return {"schemaVersion": 2, "engine": "msaf-foote", "durationSeconds": 10.0, "boundaries": [5.0], "descriptors": [[1.0, 0.0], [0.0, 1.0]]}
            if "track_beats" in script:
                return {"schemaVersion": 1, "source": "direct", "durationSeconds": 4.0, "beats": [0.5, 1.0, 1.5, 2.0], "downbeats": [0.5, 2.5]}
            if "detect_onsets" in script:
                return {"schemaVersion": 1, "durationSeconds": 4.0, "onsets": [0.5, 1.0]}
            if "separate_stems" in script:
                out_idx = args_cli.index("--output-dir") + 1
                inp_idx = args_cli.index("--input") + 1
                mdl_idx = args_cli.index("--model") + 1
                track_dir = Path(args_cli[out_idx]) / args_cli[mdl_idx] / Path(args_cli[inp_idx]).stem
                track_dir.mkdir(parents=True, exist_ok=True)
                (track_dir / "vocals.wav").write_bytes(wav_teste())
                (track_dir / "guitar.wav").write_bytes(wav_teste())
                return {"schema_version": "1.0", "model": args_cli[mdl_idx], "latency_ms": 10.0, "stems": []}
            if "separate_guitar_timbres" in script:
                if args_cli[0] == "suggest":
                    return {"schemaVersion": 1, "references": [0.5, 2.0, 3.0, 4.5]}
                out_idx = args_cli.index("--output") + 1
                out_dir = Path(args_cli[out_idx])
                out_dir.mkdir(parents=True, exist_ok=True)
                (out_dir / "guitarra-a.wav").write_bytes(wav_teste())
                (out_dir / "guitarra-b.wav").write_bytes(wav_teste())
                return {"schemaVersion": 1, "frames": 100}
            if "--mode" in args_cli and "chords" in args_cli:
                return {"chords": {"engines": {"btc": {"segments": [{"start": 0.0, "end": 2.0, "chord": "C"}]}}}}
            return {"tuner": {"engines": {"swiftf0": {"median_hz": 82.41, "mean_confidence": 0.9, "voiced_frames": 10, "latency_ms": 5.0}}}}

        cls.srv = ServidorLocal(0, None, cls.config, SERVICO_DIR, executor_fn=fake_exec)
        cls.thread = Thread(target=cls.srv.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = cls.srv.origem
        cls.opener = build_opener(HTTPCookieProcessor())

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()
        cls.srv.fila_musica.fechar()

    def _req(self, path: str, method: str = "GET", body: bytes | None = None, headers: dict[str, str] | None = None):
        hdrs = {"Origin": self.base, **(headers or {})}
        req = Request(self.base + path, data=body, method=method, headers=hdrs)
        with self.opener.open(req) as resp:
            return resp.status, json.loads(resp.read().decode())

    def test_fluxo_completo_take_e_jobs(self):
        status, cap = self._req("/api/musica/v1/capacidade")
        self.assertEqual(status, 200)
        self.assertIn("chords", cap["operacoes"])
        self.assertEqual(cap["maxBytes"], 4 * 1024 * 1024 * 1024)
        self.assertEqual(cap["maxSegundos"], 172800)

        wav = wav_teste()
        status, take = self._req("/api/musica/v1/takes", method="POST", body=wav, headers={"Content-Type": "audio/wav"})
        self.assertEqual(status, 201)
        token = take["takeToken"]

        for op in ("loudness", "structure", "chords", "tuner", "rhythm", "stems", "guitar_suggest"):
            chave = str(uuid4())
            payload = json.dumps({"operacao": op, "takeToken": token}).encode()
            st, job = self._req(
                "/api/musica/v1/jobs",
                method="POST",
                body=payload,
                headers={"Content-Type": "application/json", "Idempotency-Key": chave},
            )
            self.assertEqual(st, 202)
            for _ in range(30):
                _, estado = self._req(f"/api/musica/v1/jobs/{job['id']}")
                if estado["estado"] == "concluido":
                    chave_res = {"guitar_suggest": "guitarSuggest"}.get(op, op)
                    self.assertIn(chave_res, estado["resultado"])
                    if op == "stems":
                        itens = estado["resultado"]["stems"]["itens"]
                        self.assertEqual(len(itens), 2)
                        with self.opener.open(self.base + itens[0]["url"]) as art_resp:
                            self.assertEqual(art_resp.status, 200)
                            self.assertTrue(art_resp.read().startswith(b"RIFF"))
                    break
                time.sleep(0.05)
            else:
                self.fail(f"Job {op} não concluiu a tempo.")

        # Idempotência: mesma chave com payload diferente -> 409
        chave_conflito = str(uuid4())
        self._req(
            "/api/musica/v1/jobs",
            method="POST",
            body=json.dumps({"operacao": "loudness", "takeToken": token}).encode(),
            headers={"Content-Type": "application/json", "Idempotency-Key": chave_conflito},
        )
        with self.assertRaises(HTTPError) as ctx:
            self._req(
                "/api/musica/v1/jobs",
                method="POST",
                body=json.dumps({"operacao": "chords", "takeToken": token}).encode(),
                headers={"Content-Type": "application/json", "Idempotency-Key": chave_conflito},
            )
        self.assertEqual(ctx.exception.code, 409)

    def test_youtube_resolver_e_stream_mock(self):
        self._req("/api/musica/v1/capacidade")
        fake_wav = wav_teste()

        class FakeUpstream:
            status = 200
            headers = {"Content-Type": "audio/wav", "Content-Length": str(len(fake_wav))}

            def __init__(self):
                self._buf = io.BytesIO(fake_wav)

            def read(self, n=-1):
                return self._buf.read(n)

            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

        with patch("servidor.resolver_stream_youtube", return_value={
            "url": "https://rr1---sn.googlevideo.com/videoplayback",
            "headers": {"User-Agent": "Test"},
            "titulo": "Teste YouTube",
            "duracao": 12.5,
        }):
            st, res = self._req(
                "/api/musica/v1/youtube/resolver",
                method="POST",
                body=json.dumps({"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"}).encode(),
                headers={"Content-Type": "application/json"},
            )
        self.assertEqual(st, 200)
        self.assertEqual(res["titulo"], "Teste YouTube")
        with patch("servidor.urlopen", return_value=FakeUpstream()):
            with self.opener.open(self.base + res["streamPath"]) as resp:
                self.assertEqual(resp.status, 200)
                self.assertEqual(resp.read(), fake_wav)

    def test_youtube_baixar_direto_mock(self):
        self._req("/api/musica/v1/capacidade")
        fake_wav = wav_teste()

        def fake_baixar(_url, formato, pasta):
            arq = pasta / f"mock.{formato}"
            arq.write_bytes(fake_wav)
            return arq, "Teste Direto", "audio/wav"

        with patch("servidor.baixar_audio_youtube", side_effect=fake_baixar):
            st, res = self._req(
                "/api/musica/v1/youtube/baixar",
                method="POST",
                body=json.dumps({"url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "formato": "wav"}).encode(),
                headers={"Content-Type": "application/json"},
            )
        self.assertEqual(st, 200)
        self.assertEqual(res["arquivo"], "Teste Direto.wav")
        with self.opener.open(self.base + res["url"]) as resp:
            self.assertEqual(resp.status, 200)
            self.assertEqual(resp.read(), fake_wav)


if __name__ == "__main__":
    unittest.main()
