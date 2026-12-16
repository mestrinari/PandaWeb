"""Valida o binário local com uma amostra de voz sintética já autorizada."""
import argparse
import http.client
import json
from pathlib import Path
import re
from time import perf_counter, sleep
from uuid import uuid4


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("wav", type=Path)
    cli.add_argument("--porta", type=int, default=8787)
    cli.add_argument("--saida", type=Path, required=True)
    args = cli.parse_args()
    prefixo = "/api/transcricao/v1/"

    def pedir(caminho, metodo="GET", dados=None, **headers):
        conexao = http.client.HTTPConnection("127.0.0.1", args.porta, timeout=20)
        try:
            conexao.request(metodo, prefixo + caminho, dados, headers)
            resposta = conexao.getresponse()
            assert resposta.status in (200, 202), (resposta.status, caminho)
            return json.load(resposta), dict(resposta.getheaders())
        finally:
            conexao.close()

    capacidades, headers = pedir("capacidade")
    cookie = headers["Set-Cookie"].split(";")[0]
    dados = args.wav.read_bytes()
    agora = perf_counter()
    tentativa = str(uuid4())
    job, _ = pedir("jobs", "POST", dados, **{
        "Origin": f"http://127.0.0.1:{args.porta}", "Cookie": cookie,
        "Content-Type": "audio/wav", "Idempotency-Key": tentativa,
    })
    envio_ms = round((perf_counter() - agora) * 1000)
    while job["estado"] not in {"concluido", "cancelado", "falhou"} and perf_counter() - agora < 70:
        sleep(0.2)
        job, _ = pedir("jobs/" + job["id"], Cookie=cookie)
    assert job["estado"] == "concluido", job["estado"]
    assert re.search(r"panda", job["texto"], re.I)
    assert re.search(r"transcri|português", job["texto"], re.I)
    recuperado, _ = pedir("tentativas/" + tentativa, Cookie=cookie)
    assert recuperado == job
    resultado = {k: job[k] for k in ("estado", "segundos", "filaMs", "processamentoMs")}
    resultado.update(uploadMs=envio_ms, totalMs=round((perf_counter() - agora) * 1000), bytes=len(dados),
                     segmentos=len(job["segmentos"]), capacidades=capacidades,
                     verificacao="Reconheceu termos esperados da fala sintética em português")
    args.saida.write_text(json.dumps(resultado, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(resultado)


if __name__ == "__main__":
    main()
