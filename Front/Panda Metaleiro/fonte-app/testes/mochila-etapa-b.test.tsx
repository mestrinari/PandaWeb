import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { gerarPdfTexto, slugArquivoPdf } from "../src/compartilhado/pdf";
import Mochila from "../src/modulos/mochila/Mochila";
import {
  ANOTACAO_INICIAL,
  PLANO_ESTUDO_INICIAL,
  esquemaAnotacaoMochila,
  esquemaPlanoEstudoMochila,
} from "../src/modulos/mochila/persistencia/esquemas";
import { ContextoPersistencia } from "../src/persistencia/contexto";
import { tornarRegistro, type Registro, type Repositorio } from "../src/persistencia/contratos";

afterEach(() => {
  cleanup();
});

function criarRepositorioMemoria(): Repositorio {
  const mapa = new Map<string, Registro<unknown>>();
  return {
    async ler(chave) {
      return (mapa.get(chave) as Registro<any> | undefined) ?? null;
    },
    async listar(prefixo) {
      return Array.from(mapa.values()).filter((r) => r.chave.startsWith(prefixo)) as any[];
    },
    async gravar(chave, schema, dados, revisao) {
      const reg = tornarRegistro(chave, schema, dados, revisao);
      mapa.set(chave, reg);
      return reg;
    },
    async historico() {
      return [];
    },
    async limparHistorico() {},
  };
}

describe("Mochila — Etapa B (PDF compartilhado e IndexedDB + Zod)", () => {
  it("gera PDF válido client-side com slug normalizado", async () => {
    expect(slugArquivoPdf("Pentatônica de Lá menor")).toBe("pentatonica-de-la-menor.pdf");

    const { blob, nomeArquivo, linhas } = gerarPdfTexto({
      titulo: "Trocas de acordes",
      subtitulo: "Harmonia | 10 min",
      blocos: ["| G | D | Em | C |", "1. Ajuste o metrônomo para 72 BPM em 4/4."],
    });

    expect(nomeArquivo).toBe("trocas-de-acordes.pdf");
    expect(blob.type).toBe("application/pdf");
    expect(linhas[0]).toBe("Trocas de acordes");

    const textoPdf = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob);
    });
    expect(textoPdf.startsWith("%PDF-1.4")).toBe(true);
    expect(textoPdf).toContain("%%EOF");
  });

  it("valida schemas Zod da Mochila", () => {
    expect(esquemaAnotacaoMochila.safeParse(ANOTACAO_INICIAL).success).toBe(true);
    expect(esquemaPlanoEstudoMochila.safeParse(PLANO_ESTUDO_INICIAL).success).toBe(true);
    expect(
      esquemaPlanoEstudoMochila.safeParse({
        itens: [{ id: 1, name: "", done: false }],
      }).success,
    ).toBe(false);
  });

  it("persiste anotação e plano de estudo no repositório entre remontagens", async () => {
    const repo = criarRepositorioMemoria();

    const { unmount } = render(
      <ContextoPersistencia.Provider value={repo}>
        <Mochila onClose={() => {}} />
      </ContextoPersistencia.Provider>,
    );

    fireEvent.click(screen.getByRole("tab", { name: /anotação/i }));
    const campoTitulo = screen.getByLabelText(/^título$/i);
    const campoTexto = screen.getByLabelText(/minhas anotações/i);
    fireEvent.change(campoTitulo, { target: { value: "Riff em Mi menor" } });
    fireEvent.change(campoTexto, { target: { value: "Palhetada alternada 120 BPM" } });

    await waitFor(() => {
      expect(screen.getByText(/salvo no navegador \(indexeddb\)/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("tab", { name: /plano de estudo/i }));
    fireEvent.change(screen.getByLabelText(/nova atividade/i), {
      target: { value: "Ligados · 5 min" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^adicionar$/i }));

    await waitFor(() => {
      expect(screen.getByText(/0 de 4 atividades concluídas/i)).toBeTruthy();
    });

    unmount();

    // Remonta Mochila com o mesmo repositório e verifica restauração
    render(
      <ContextoPersistencia.Provider value={repo}>
        <Mochila onClose={() => {}} />
      </ContextoPersistencia.Provider>,
    );

    fireEvent.click(screen.getByRole("tab", { name: /anotação/i }));
    await waitFor(() => {
      expect((screen.getByLabelText(/^título$/i) as HTMLInputElement).value).toBe(
        "Riff em Mi menor",
      );
      expect((screen.getByLabelText(/minhas anotações/i) as HTMLTextAreaElement).value).toBe(
        "Palhetada alternada 120 BPM",
      );
    });

    fireEvent.click(screen.getByRole("tab", { name: /plano de estudo/i }));
    await waitFor(() => {
      expect(screen.getByText(/0 de 4 atividades concluídas/i)).toBeTruthy();
      expect(screen.getByText("Ligados · 5 min")).toBeTruthy();
    });
  });
});
