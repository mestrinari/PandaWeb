"""Gera sons sintéticos, sem capturar entrada do usuário."""
import math
import pathlib
import struct
import subprocess
import sys
import wave

destino = pathlib.Path(sys.argv[1])
destino.mkdir(parents=True, exist_ok=True)
taxa = 48000
comando = "ffmpeg"
for nome, canais, segundos in [("mi-grave", 1, 2), ("estereo", 2, 2)]:
    with wave.open(str(destino / f"{nome}.wav"), "wb") as arquivo:
        arquivo.setparams((canais, 2, taxa, 0, "NONE", "not compressed"))
        for i in range(taxa * segundos):
            fase = 2 * math.pi * 82.406889 * i / taxa
            esquerda = round(8000 * math.sin(fase) + 3100 * math.sin(2 * fase))
            valores = (esquerda,) if canais == 1 else (esquerda, round(3500 * math.sin(2 * fase)))
            arquivo.writeframesraw(struct.pack("<" + "h" * canais, *valores))
for nome, codec in [("mp3", "libmp3lame"), ("opus.ogg", "libopus"), ("vorbis.ogg", "libvorbis"), ("opus.webm", "libopus"), ("vorbis.webm", "libvorbis")]:
    subprocess.run([comando, "-v", "error", "-y", "-i", str(destino / "estereo.wav"), "-c:a", codec, str(destino / f"amostra.{nome}")], check=True)
(destino / "corrompido.wav").write_bytes(b"RIFF\x08\x00\x00\x00WAVEfmt ")
