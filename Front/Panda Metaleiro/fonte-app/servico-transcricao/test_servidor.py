import http.client
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event, Thread
from time import monotonic, sleep
import unittest
from uuid import uuid4
import wave

from servidor import BASE, MAX_BYTES, RETENCAO, Servidor


def wav(amostra=0):
    dados = io.BytesIO()
    with wave.open(dados, "wb") as saida:
        saida.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        saida.writeframes(amostra.to_bytes(2, "little") * 16000)
    return dados.getvalue()


class ContratoHttp(unittest.TestCase):
    def setUp(self):
        self.pasta = TemporaryDirectory()
        self.liberar = Event()

        def motor(_):
            self.liberar.wait(2)
            yield 0, 0.5, "Teste do adaptador"

        self.servidor = Servidor(0, Path(self.pasta.name), motor)
        self.thread = Thread(target=self.servidor.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True)
        self.thread.start()
        self.cookie = ""
        status, _, headers = self.pedir("capacidade")
        self.assertEqual(status, 200)
        self.cookie = headers["Set-Cookie"].split(";")[0]

    def tearDown(self):
        self.liberar.set()
        self.servidor.shutdown()
        self.thread.join()
        self.servidor.server_close()
        self.servidor.fila.executor.shutdown()
        self.pasta.cleanup()

    def pedir(self, caminho, metodo="GET", dados=None, **opcoes):
        conexao = http.client.HTTPConnection("127.0.0.1", self.servidor.server_port, timeout=3)
        headers = {"Origin": self.servidor.origem}
        if self.cookie:
            headers["Cookie"] = self.cookie
        if dados is not None:
            headers["Content-Type"] = "audio/wav"
        headers.update({k.replace("_", "-"): v for k, v in opcoes.items()})
        try:
            conexao.request(metodo, BASE + caminho, body=dados, headers=headers)
            resposta = conexao.getresponse()
            return resposta.status, json.loads(resposta.read()), dict(resposta.getheaders())
        finally:
            conexao.close()

    def criar(self, chave=None, dados=None):
        return self.pedir("jobs", "POST", dados or wav(), Idempotency_Key=chave or str(uuid4()))

    def esperar(self, caminho, estado):
        teto = monotonic() + 2
        while monotonic() < teto:
            status, job, _ = self.pedir(caminho)
            self.assertEqual(status, 200)
            if job["estado"] == estado:
                return job
            sleep(0.015)
        self.fail(f"Estado {estado} não recebido")

    def test_idempotencia_recuperacao_conclusao_e_conflito(self):
        chave = str(uuid4())
        status, primeiro, _ = self.criar(chave)
        self.assertEqual(status, 202)
        self.assertEqual(self.criar(chave)[1]["id"], primeiro["id"])
        self.assertEqual(self.criar(chave, wav(10))[0], 409)
        self.assertEqual(self.pedir("tentativas/" + chave)[1]["id"], primeiro["id"])
        self.liberar.set()
        job = self.esperar("jobs/" + primeiro["id"], "concluido")
        self.assertEqual(job["texto"], "Teste do adaptador")
        self.assertIn("filaMs", job)
        self.assertIn("processamentoMs", job)
        self.assertEqual(self.pedir("jobs/" + primeiro["id"], "DELETE")[1]["estado"], "concluido")

    def test_cancelar_em_fila_e_em_processamento(self):
        _, principal, _ = self.criar()
        caminho = "jobs/" + principal["id"]
        self.esperar(caminho, "processando")
        _, outro, _ = self.criar()
        self.assertEqual(self.pedir("jobs/" + outro["id"], "DELETE")[1]["estado"], "cancelado")
        self.assertEqual(self.pedir(caminho, "DELETE")[1]["estado"], "processando")
        self.liberar.set()
        self.esperar(caminho, "cancelado")

    def test_limite_backpressure_e_formato(self):
        self.assertEqual(self.criar(dados=b"corrompido")[0], 415)
        self.assertEqual(self.pedir("jobs", "POST", b"", Idempotency_Key=str(uuid4()), Content_Length=str(MAX_BYTES + 1))[0], 413)
        for _ in range(3):
            self.assertEqual(self.criar()[0], 202)
        status, _, headers = self.criar()
        self.assertEqual(status, 429)
        self.assertEqual(headers["Retry-After"], "5")

    def test_isolamento_de_sessao_origem_e_host(self):
        _, job, _ = self.criar()
        self.assertEqual(self.pedir("jobs/" + job["id"], "DELETE", Origin="http://terceiro.test")[0], 403)
        self.assertEqual(self.pedir("capacidade", Host="outro.test")[0], 403)
        self.cookie = ""
        self.assertEqual(self.pedir("jobs/" + job["id"])[0], 401)
        self.cookie = self.pedir("capacidade")[2]["Set-Cookie"].split(";")[0]
        self.assertEqual(self.pedir("jobs/" + job["id"])[0], 404)

    def test_expiracao_em_reposo_remove_id_e_chave(self):
        _, anterior, _ = self.criar()
        self.liberar.set()
        self.esperar("jobs/" + anterior["id"], "concluido")
        with self.servidor.fila.lock:
            self.servidor.fila.jobs[anterior["id"]].fim = monotonic() - RETENCAO - 1
        sleep(0.1)
        with self.servidor.fila.lock:
            self.assertNotIn(anterior["id"], self.servidor.fila.jobs)
            self.assertFalse(self.servidor.fila.tentativas)

    def test_motor_com_falha_retorna_erro_tipado(self):
        def falhar(_):
            raise RuntimeError("mensagem interna")
        self.servidor.fila.motor = falhar
        _, job, _ = self.criar()
        estado = self.esperar("jobs/" + job["id"], "falhou")
        self.assertEqual(estado["motivo"], "motor")
        self.assertNotIn("mensagem interna", str(estado))


if __name__ == "__main__":
    unittest.main()
