export async function exportarWavMusical(buffer: AudioBuffer, sinal: AbortSignal): Promise<Blob> {
  sinal.throwIfAborted();
  const canais = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const taxa = Math.round(buffer.sampleRate);
  const quadros = buffer.length;
  const alinhamento = canais * 2;
  const bytesDados = quadros * alinhamento;
  const wav = new DataView(new ArrayBuffer(44 + bytesDados));
  const texto = (pos: number, valor: string) => {
    for (let i = 0; i < valor.length; i++) wav.setUint8(pos + i, valor.charCodeAt(i));
  };
  texto(0, "RIFF");
  wav.setUint32(4, wav.byteLength - 8, true);
  texto(8, "WAVEfmt ");
  wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true);
  wav.setUint16(22, canais, true);
  wav.setUint32(24, taxa, true);
  wav.setUint32(28, taxa * alinhamento, true);
  wav.setUint16(32, alinhamento, true);
  wav.setUint16(34, 16, true);
  texto(36, "data");
  wav.setUint32(40, bytesDados, true);

  const dadosCanais = Array.from({ length: canais }, (_, c) => buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < quadros; i++) {
    for (let c = 0; c < canais; c++) {
      const valor = Math.max(-1, Math.min(1, dadosCanais[c][i]));
      wav.setInt16(offset, Math.round(valor * (valor < 0 ? 32768 : 32767)), true);
      offset += 2;
    }
  }
  sinal.throwIfAborted();
  return new Blob([wav.buffer], { type: "audio/wav" });
}
