"""Executor multi-venv para scripts Python no Windows e no WSL."""
from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
from pathlib import Path
import re
import subprocess
import tempfile
from threading import Event, Lock
from time import monotonic
from typing import Any

_DRIVE_RE = re.compile(r"^([A-Za-z]):[\\/](.*)$")
_HOME_CACHE: dict[str, str] = {}
_HOME_LOCK = Lock()

DIAGNOSTICOS_SAUDE: dict[str, list[str]] = {
    "analyze_music": ["--mode", "health"],
    "measure_loudness": ["--describe"],
    "segment_structure": ["--describe"],
    "track_beats": ["--mode", "direct", "--describe"],
    "detect_onsets": ["--describe"],
    "separate_stems": ["--mode", "health"],
    "analyze_piano": ["--mode", "health"],
}


def carregar_config_motores(caminho: Path) -> dict[str, Any]:
    dados = json.loads(caminho.read_text(encoding="utf-8"))
    if not isinstance(dados, dict) or not isinstance(dados.get("motores"), dict):
        raise ValueError("Manifesto motores.local.json inválido.")
    return dados


def resolver_tools_dir(config: dict[str, Any], base_dir: Path) -> Path:
    bruto = config.get("tools_dir") or "../../Tools"
    caminho = Path(bruto)
    if not caminho.is_absolute():
        caminho = (base_dir / caminho).resolve()
    return caminho


def caminho_para_wsl(caminho: str | Path) -> str:
    texto = str(caminho).strip()
    if not texto:
        return texto
    if texto.startswith(("/", "$HOME")):
        return texto
    match = _DRIVE_RE.match(texto)
    if match:
        drive = match.group(1).lower()
        resto = match.group(2).replace("\\", "/").lstrip("/")
        return f"/mnt/{drive}/{resto}"
    return texto.replace("\\", "/")


def resolver_home_wsl(distro: str = "") -> str:
    chave = distro or ""
    with _HOME_LOCK:
        if chave in _HOME_CACHE:
            return _HOME_CACHE[chave]
    cmd = ["wsl.exe"]
    if distro:
        cmd.extend(["-d", distro])
    cmd.extend(["--exec", "sh", "-lc", 'printf %s "$HOME"'])
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30, check=False)
    except subprocess.TimeoutExpired as erro:
        raise RuntimeError("WSL demorou mais de 30s para responder ao resolver $HOME.") from erro
    if proc.returncode != 0 or not proc.stdout.strip():
        raise RuntimeError(proc.stderr.strip() or "Não foi possível resolver $HOME no WSL.")
    home = proc.stdout.strip()
    with _HOME_LOCK:
        _HOME_CACHE[chave] = home
    return home


def expandir_wsl(valor: str, home_wsl: str) -> str:
    if "$HOME" in valor:
        valor = valor.replace("$HOME", home_wsl)
    return caminho_para_wsl(valor)


def montar_comando(
    motor_cfg: dict[str, Any],
    tools_dir: Path,
    args_cli: list[str],
    wsl_cfg: dict[str, Any] | None = None,
    incluir_extras: bool = True,
) -> list[str]:
    executor = motor_cfg.get("executor", "wsl")
    script_rel = motor_cfg["script"]
    script_win = (tools_dir / script_rel).resolve()
    extras = list(motor_cfg.get("args_extras") or []) if incluir_extras else []
    todos_args = [*extras, *args_cli]

    if executor == "windows":
        python_bin = motor_cfg.get("python") or "python"
        return [python_bin, str(script_win), *todos_args]

    if executor == "wsl":
        distro = (wsl_cfg or {}).get("distro", "")
        home_wsl = resolver_home_wsl(distro)
        python_wsl = expandir_wsl(motor_cfg["python"], home_wsl)
        script_wsl = caminho_para_wsl(script_win)
        args_wsl = [expandir_wsl(str(arg), home_wsl) for arg in todos_args]
        cmd = ["wsl.exe"]
        if distro:
            cmd.extend(["-d", distro])
        cmd.extend(["--exec", python_wsl, script_wsl, *args_wsl])
        return cmd

    raise ValueError(f"Executor não suportado: {executor}")


def executar_script(
    motor_cfg: dict[str, Any],
    tools_dir: Path,
    args_cli: list[str],
    *,
    wsl_cfg: dict[str, Any] | None = None,
    timeout_s: float = 300.0,
    evento_cancelar: Event | None = None,
    stdin_bytes: bytes | None = None,
    incluir_extras: bool = True,
) -> dict[str, Any]:
    cmd = montar_comando(motor_cfg, tools_dir, args_cli, wsl_cfg=wsl_cfg, incluir_extras=incluir_extras)
    with tempfile.TemporaryFile() as out_f, tempfile.TemporaryFile() as err_f:
        proc = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE if stdin_bytes is not None else subprocess.DEVNULL,
            stdout=out_f,
            stderr=err_f,
        )
        inicio = monotonic()

        if stdin_bytes is not None and proc.stdin is not None:
            try:
                proc.stdin.write(stdin_bytes)
                proc.stdin.close()
            except BrokenPipeError:
                pass

        while proc.poll() is None:
            if evento_cancelar is not None and evento_cancelar.is_set():
                proc.terminate()
                try:
                    proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait(timeout=2)
                raise InterruptedError("Execução cancelada pelo usuário.")
            if monotonic() - inicio >= timeout_s:
                proc.terminate()
                try:
                    proc.wait(timeout=3)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait(timeout=2)
                raise TimeoutError(f"Tempo limite excedido ({timeout_s:.0f}s).")
            if evento_cancelar is not None:
                evento_cancelar.wait(0.15)
            else:
                Event().wait(0.15)

        out_f.seek(0)
        err_f.seek(0)
        stdout_bytes = out_f.read()
        stderr_bytes = err_f.read()
    stdout_txt = stdout_bytes.decode("utf-8", errors="replace").strip()
    stderr_txt = stderr_bytes.decode("utf-8", errors="replace").strip()

    if stdout_txt:
        try:
            ultima_linha = stdout_txt.splitlines()[-1]
            return json.loads(ultima_linha)
        except json.JSONDecodeError:
            pass

    if proc.returncode != 0:
        resumo = (stderr_txt or stdout_txt or f"código {proc.returncode}")[-400:]
        raise RuntimeError(f"Motor falhou ({proc.returncode}): {resumo}")

    raise RuntimeError("O motor não retornou JSON válido em stdout.")


def testar_wsl(distro: str = "") -> tuple[bool, str]:
    cmd = ["wsl.exe"]
    if distro:
        cmd.extend(["-d", distro])
    cmd.extend(["--exec", "sh", "-lc", "echo ok"])
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=30, check=False)
        if proc.returncode == 0 and "ok" in proc.stdout:
            return True, ""
        return False, (proc.stderr or proc.stdout or f"código {proc.returncode}").strip()
    except subprocess.TimeoutExpired:
        return False, "WSL demorou mais de 30s para iniciar ou responder."
    except OSError as erro:
        return False, str(erro)


def verificar_saude(config: dict[str, Any], base_dir: Path) -> dict[str, Any]:
    tools_dir = resolver_tools_dir(config, base_dir)
    wsl_cfg = config.get("wsl") or {}
    wsl_ok = True
    wsl_erro = ""
    if wsl_cfg.get("habilitado", True):
        wsl_ok, wsl_erro = testar_wsl(wsl_cfg.get("distro", ""))
        if wsl_ok:
            try:
                resolver_home_wsl(wsl_cfg.get("distro", ""))
            except Exception as erro:
                wsl_ok = False
                wsl_erro = str(erro)

    motores_cfg = config.get("motores") or {}
    resultados: dict[str, Any] = {}

    def checar_um(nome: str, args_diag: list[str]) -> tuple[str, dict[str, Any]]:
        cfg = motores_cfg.get(nome)
        if not cfg:
            return nome, {
                "ok": False,
                "status": "ausente",
                "detalhes": {},
                "avisos": ["Motor não configurado em motores.local.json."],
            }
        if cfg.get("executor", "wsl") == "wsl" and not wsl_ok:
            return nome, {
                "ok": False,
                "status": "erro",
                "detalhes": {},
                "avisos": [f"WSL indisponível: {wsl_erro}"],
            }

        usar_extras = nome in ("analyze_music", "separate_stems", "analyze_piano")
        try:
            bruto = executar_script(
                cfg,
                tools_dir,
                args_diag,
                wsl_cfg=wsl_cfg,
                timeout_s=25.0,
                incluir_extras=usar_extras,
            )
            ok = bool(bruto.get("ok", True))
            avisos = list(bruto.get("warnings") or [])
            status = "pronto" if ok else ("ausente" if avisos else "erro")
            return nome, {
                "ok": ok,
                "status": status,
                "detalhes": bruto,
                "avisos": avisos,
            }
        except Exception as erro:
            msg = str(erro)
            status = "ausente" if ("ausente" in msg.lower() or "no such file" in msg.lower()) else "erro"
            return nome, {
                "ok": False,
                "status": status,
                "detalhes": {},
                "avisos": [msg],
            }

    with ThreadPoolExecutor(max_workers=4) as pool:
        for nome, res in pool.map(lambda item: checar_um(*item), DIAGNOSTICOS_SAUDE.items()):
            resultados[nome] = res

    return {
        "versao": 1,
        "verificadoEm": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "host": "windows",
        "wslDisponivel": wsl_ok,
        "motores": resultados,
    }
