"""Homologacao real opt-in: YouTube -> WAV -> gateway -> seis stems; sem credenciais persistidas."""
import argparse, array, hashlib, http.cookiejar, json, time, urllib.error, urllib.request, uuid, wave
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("url")
parser.add_argument("--base", default="http://127.0.0.1:8787")
parser.add_argument("--saida", type=Path, default=None)
args = parser.parse_args()
base = args.base.rstrip("/")
out = args.saida.resolve() if args.saida else Path(__file__).resolve().parents[1] / "evidencias/youtube-nkR0YHIu-n4"
out.mkdir(parents=True, exist_ok=True)
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
result = {"url": args.url, "base": base, "aprovado": False}

def request(path, body=None, mime="application/json", key=None):
    data = json.dumps(body).encode() if isinstance(body, dict) else body
    headers = {"Origin": base}
    if data is not None: headers["Content-Type"] = mime
    if key: headers["Idempotency-Key"] = key
    try:
        return opener.open(urllib.request.Request(base + path, data=data, headers=headers), timeout=700)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code}: {e.read().decode(errors='replace')[:1000]}") from e

def json_request(*a, **kw):
    with request(*a, **kw) as response: return json.load(response)

def download(path, target):
    with request(path) as response, target.open("wb") as dest:
        while chunk := response.read(1024 * 1024): dest.write(chunk)

def inspect(path):
    with wave.open(str(path), "rb") as audio:
        duration = audio.getnframes() / audio.getframerate()
        peak = 0
        for fraction in (0.1, 0.5, 0.9):
            audio.setpos(int(audio.getnframes() * fraction))
            raw = audio.readframes(min(audio.getframerate(), audio.getnframes()-audio.tell()))
            if audio.getsampwidth() == 2:
                samples = array.array("h", raw)
                peak = max(peak, max((abs(x) for x in samples), default=0))
        return {"arquivo": str(path), "bytes": path.stat().st_size, "segundos": duration, "canais": audio.getnchannels(), "taxa": audio.getframerate(), "bits": audio.getsampwidth()*8, "picoAmostrado": peak, "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}

try:
    result["capacidade"] = json_request("/api/musica/v1/capacidade")
    assert result["capacidade"]["maxBytes"] == 4*1024**3
    assert result["capacidade"]["maxSegundos"] == 172800
    info = json_request("/api/musica/v1/youtube/resolver", {"url":args.url})
    result["titulo"] = info["titulo"]
    print(f"Resolvido: {info['titulo']}, {info['duracao']} s", flush=True)
    downloaded = json_request("/api/musica/v1/youtube/baixar", {"url": args.url, "formato": "wav"})
    song = out / "Djavan-Asa-original.wav"
    download(downloaded["url"], song)
    result["original"] = inspect(song)
    assert result["original"]["segundos"] > 180 and result["original"]["bytes"] > 32*1024**2
    assert result["original"]["segundos"] <= 360 and result["original"]["bytes"] <= 64*1024**2
    print(f"WAV completo: {result['original']['segundos']:.3f} s, {result['original']['bytes']/1024**2:.2f} MiB; supera os dois limites anteriores", flush=True)
    take = json_request("/api/musica/v1/takes", song.read_bytes(), mime="audio/wav")
    result["take"] = take
    job = json_request("/api/musica/v1/jobs", {"operacao":"stems", "takeToken":take["takeToken"], "config":{"model":"htdemucs_6s"}}, key=str(uuid.uuid4()))
    result["jobId"] = job["id"]
    started = time.monotonic()
    next_progress = 0
    while job["estado"] not in {"concluido", "falhou", "cancelado"}:
        if time.monotonic()-started > 86400: raise TimeoutError("Separacao excedeu 24 horas")
        if time.monotonic() >= next_progress:
            print(f"Stems {job['estado']}: {time.monotonic()-started:.0f} s", flush=True)
            next_progress = time.monotonic()+30
        time.sleep(3)
        job = json_request("/api/musica/v1/jobs/" + job["id"])
        (out / "job-atual.json").write_text(json.dumps(job, ensure_ascii=False, indent=2), encoding="utf-8")
    result["job"] = job
    assert job["estado"] == "concluido", job
    stems = job["resultado"]["stems"]["itens"]
    assert {s["id"] for s in stems} == {"vocals","drums","bass","guitar","piano","other"}
    result["stems"] = []
    for stem in stems:
        target = out / stem["arquivo"]
        download(stem["url"], target)
        checked = inspect(target)
        assert abs(checked["segundos"] - result["original"]["segundos"]) < .05
        assert checked["canais"] == 2 and checked["taxa"] == 44100 and checked["bytes"] > 44
        result["stems"].append(checked)
        print(f"Validado: {stem['arquivo']}, {checked['segundos']:.3f} s", flush=True)
    result["segundosSeparacao"] = time.monotonic()-started
    result["aprovado"] = True
    print("APROVADO: download real e seis stems completos preservados em " + str(out), flush=True)
except Exception as error:
    result["erro"] = str(error)
    raise
finally:
    (out / "resultado.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf-8")
