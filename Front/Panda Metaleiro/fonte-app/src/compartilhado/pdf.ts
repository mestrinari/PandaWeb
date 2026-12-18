export interface DocumentoPdfTexto {
  titulo: string;
  subtitulo?: string;
  blocos: readonly string[];
}

function sanitizarWinAnsi(texto: string): string {
  return texto
    .replaceAll("–", "-")
    .replaceAll("—", "-")
    .replaceAll("↓", "B")
    .replaceAll("↑", "C")
    .replaceAll("♯", "#")
    .replaceAll("♭", "b")
    .replace(/[^\u0020-\u00ff]/g, "")
    .replace(/[()\\]/g, "\\$&");
}

function quebrarLinha(texto: string, limite = 75): string[] {
  return texto.split(/\s+/).reduce<string[]>((linhas, palavra) => {
    if (!palavra) return linhas;
    const ultima = linhas.at(-1) ?? "";
    if (!linhas.length || ultima.length + 1 + palavra.length > limite) {
      linhas.push(palavra);
    } else {
      linhas[linhas.length - 1] = `${ultima} ${palavra}`;
    }
    return linhas;
  }, []);
}

export function slugArquivoPdf(titulo: string): string {
  const base = titulo
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .toLowerCase()
    .replace(/^-+|-+$/g, "");
  return `${base || "documento"}.pdf`;
}

export function gerarPdfTexto(doc: DocumentoPdfTexto): {
  blob: Blob;
  nomeArquivo: string;
  linhas: string[];
} {
  const linhas: string[] = [doc.titulo];
  if (doc.subtitulo) linhas.push(doc.subtitulo);

  for (const bloco of doc.blocos) {
    linhas.push("");
    if (!bloco.trim()) continue;
    for (const sublinha of bloco.split("\n")) {
      if (!sublinha.trim()) {
        linhas.push("");
      } else {
        linhas.push(...quebrarLinha(sublinha));
      }
    }
  }

  const stream = `BT /F1 13 Tf 18 TL 50 778 Td ${linhas
    .map((s, j) => `${j ? "T* " : ""}(${sanitizarWinAnsi(s)}) Tj`)
    .join("\n")} ET`;

  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = objetos.map((obj, j) => {
    const pos = pdf.length;
    pdf += `${j + 1} 0 obj\n${obj}\nendobj\n`;
    return pos;
  });
  const xrefPos = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets
    .map((n) => `${String(n).padStart(10, "0")} 00000 n \n`)
    .join("")}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  const blob = new Blob([Uint8Array.from(pdf, (c) => c.charCodeAt(0))], {
    type: "application/pdf",
  });

  return {
    blob,
    nomeArquivo: slugArquivoPdf(doc.titulo),
    linhas,
  };
}

export function baixarPdfTexto(doc: DocumentoPdfTexto): string {
  const { blob, nomeArquivo } = gerarPdfTexto(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return nomeArquivo;
}
