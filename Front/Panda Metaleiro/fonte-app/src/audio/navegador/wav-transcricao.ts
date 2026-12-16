const taxa = 16000;
export const quadrosTranscricao = (segundos: number) => Math.max(1, Math.round(segundos * taxa));
export const bytesTranscricao = (segundos: number) => 44 + quadrosTranscricao(segundos) * 2;

export async function exportarWavTranscricao(buffer: AudioBuffer, sinal: AbortSignal): Promise<Blob> {
  sinal.throwIfAborted();
  const frames = quadrosTranscricao(buffer.duration);
  const offline = new OfflineAudioContext(1, frames, taxa);
  const fonte = offline.createBufferSource();
  fonte.buffer = buffer;
  fonte.connect(offline.destination);
  fonte.start();
  const mono = (await offline.startRendering()).getChannelData(0);
  sinal.throwIfAborted();
  const wav = new DataView(new ArrayBuffer(44 + 2 * frames));
  const texto = (pos: number, valor: string) => {
    for (let i = 0; i < valor.length; i++) wav.setUint8(pos + i, valor.charCodeAt(i));
  };
  texto(0, "RIFF");
  wav.setUint32(4, wav.byteLength - 8, true);
  texto(8, "WAVEfmt ");
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true);
  wav.setUint16(22, 1, true);
  wav.setUint32(24, taxa, true);
  wav.setUint32(28, taxa * 2, true);
  wav.setUint16(32, 2, true);
  wav.setUint16(34, 16, true);
  texto(36, "data");
  wav.setUint32(40, frames * 2, true);
  for (let i = 0; i < frames; i++) {
    const valor = Math.max(-1, Math.min(1, mono[i]));
    wav.setInt16(44 + i * 2, Math.round(valor * (valor < 0 ? 32768 : 32767)), true);
  }
  return new Blob([wav.buffer], { type: "audio/wav" });
}
