interface EntradaZip {
  nome: string;
  metodo: number;
  tamanhoComprimido: number;
  offsetHeaderLocal: number;
}

export function ehAssinaturaZip(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

function lerUint16LE(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function lerUint32LE(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function encontrarCentralDirectory(bytes: Uint8Array, view: DataView): { offset: number; total: number } {
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (lerUint32LE(view, i) === 0x06054b50) {
      return {
        total: lerUint16LE(view, i + 10),
        offset: lerUint32LE(view, i + 16),
      };
    }
  }
  throw new Error("Arquivo .mxl inválido: diretório central ZIP não encontrado.");
}

function listarEntradasZip(bytes: Uint8Array): EntradaZip[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const { offset: cdOffset, total } = encontrarCentralDirectory(bytes, view);
  const decodificador = new TextDecoder("utf-8");
  const entradas: EntradaZip[] = [];

  let cursor = cdOffset;
  for (let i = 0; i < total && cursor + 46 <= bytes.length; i += 1) {
    if (lerUint32LE(view, cursor) !== 0x02014b50) break;
    const metodo = lerUint16LE(view, cursor + 10);
    const tamanhoComprimido = lerUint32LE(view, cursor + 20);
    const tamanhoNome = lerUint16LE(view, cursor + 28);
    const tamanhoExtra = lerUint16LE(view, cursor + 30);
    const tamanhoComentario = lerUint16LE(view, cursor + 32);
    const offsetHeaderLocal = lerUint32LE(view, cursor + 42);
    const nome = decodificador.decode(bytes.subarray(cursor + 46, cursor + 46 + tamanhoNome));

    entradas.push({ nome, metodo, tamanhoComprimido, offsetHeaderLocal });
    cursor += 46 + tamanhoNome + tamanhoExtra + tamanhoComentario;
  }

  return entradas;
}

async function descomprimirDeflateRaw(comprimido: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined" || typeof ReadableStream === "undefined") {
    throw new Error("DecompressionStream não disponível neste navegador para ler .mxl.");
  }
  const copia = new Uint8Array(comprimido.byteLength);
  copia.set(comprimido);
  const entrada = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(copia);
      controller.close();
    },
  });
  const leitor = entrada
    .pipeThrough(new DecompressionStream("deflate-raw") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)
    .getReader();

  const partes: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { value, done } = await leitor.read();
    if (done) break;
    if (value) {
      partes.push(value);
      total += value.byteLength;
    }
  }

  const saida = new Uint8Array(total);
  let offset = 0;
  for (const parte of partes) {
    saida.set(parte, offset);
    offset += parte.byteLength;
  }
  return saida;
}

async function extrairBytesEntrada(bytes: Uint8Array, entrada: EntradaZip): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const offset = entrada.offsetHeaderLocal;
  if (offset + 30 > bytes.length || lerUint32LE(view, offset) !== 0x04034b50) {
    throw new Error(`Entrada ZIP corrompida no .mxl (${entrada.nome}).`);
  }
  const tamanhoNome = lerUint16LE(view, offset + 26);
  const tamanhoExtra = lerUint16LE(view, offset + 28);
  const inicioDados = offset + 30 + tamanhoNome + tamanhoExtra;
  const comprimido = bytes.subarray(inicioDados, inicioDados + entrada.tamanhoComprimido);

  if (entrada.metodo === 0) return comprimido;
  if (entrada.metodo === 8) return descomprimirDeflateRaw(comprimido);
  throw new Error(`Método de compressão ZIP não suportado (${entrada.metodo}).`);
}

export async function extrairXmlDeMxl(bytes: Uint8Array): Promise<string> {
  const entradas = listarEntradasZip(bytes);
  const decodificador = new TextDecoder("utf-8");

  let caminhoAlvo: string | null = null;
  const container = entradas.find((e) => e.nome.toLowerCase() === "meta-inf/container.xml");
  if (container) {
    const containerXml = decodificador.decode(await extrairBytesEntrada(bytes, container));
    const match = containerXml.match(/full-path\s*=\s*["']([^"']+)["']/i);
    if (match?.[1]) caminhoAlvo = match[1];
  }

  const entradaXml =
    (caminhoAlvo ? entradas.find((e) => e.nome === caminhoAlvo) : undefined) ??
    entradas.find(
      (e) =>
        !e.nome.toLowerCase().startsWith("meta-inf/") &&
        /\.(musicxml|xml)$/i.test(e.nome),
    );

  if (!entradaXml) {
    throw new Error("Nenhum arquivo MusicXML encontrado dentro do pacote .mxl.");
  }

  const xmlBytes = await extrairBytesEntrada(bytes, entradaXml);
  return decodificador.decode(xmlBytes);
}
