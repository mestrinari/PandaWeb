import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import App from "../src/App";
import { ContextoPersistencia } from "../src/persistencia/contexto";
import { criarRepositorioEmMemoria } from "../src/persistencia/memoria";
import { type Repositorio } from "../src/persistencia/contratos";
import { useSessao } from "../src/estado/sessao";
import { esquemaRascunho, rascunhoInicial } from "../src/modulos/pet/campo-vivo/esquemas";
import { esquemaConfiguracoes } from "../src/modulos/pet/configuracoes/esquemas";
import { esquemaPreset, esquemaSessao } from "../src/modulos/tutor/presets/esquemas";

function tela(repo: Repositorio) {
  return render(<ContextoPersistencia.Provider value={repo}><App /></ContextoPersistencia.Provider>);
}
const usuario = () => userEvent.setup();
type Usuario = ReturnType<typeof usuario>;
const nomePet = /Pet AI · Voz e transcrição/;
const chave = "campo/Tarefa/principal";

async function abrirCampo(u: Usuario) {
  await u.click(screen.getByRole("button", { name: nomePet }));
  await u.click(await screen.findByRole("tab", { name: /Campo Vivo/i }));
  return screen.findByRole("textbox", { name: "Objetivo" });
}

async function abrirConfiguracao(u: Usuario) {
  await u.click(screen.getByRole("button", { name: nomePet }));
  await u.click(await screen.findByRole("tab", { name: /Voz & Pet/i }));
  await u.click(screen.getByRole("button", { name: "Configurar" }));
  return within(await screen.findByRole("dialog", { name: /Configurar IAs/i }));
}

async function abrirTutor(u: Usuario) {
  await u.click(screen.getByRole("button", { name: /Tutor de Violão/ }));
  await u.click(await screen.findByRole("tab", { name: /Ritmo/ }));
  const nome = await screen.findByRole("textbox", { name: "Nome do ajuste" });
  await waitFor(() => expect(nome).toBeEnabled());
  return nome;
}

test("guarda rascunhos independentes, normaliza a prévia multilinha e restaura depois de remontar", async () => {
  const repo = criarRepositorioEmMemoria();
  const u = usuario();
  const primeira = tela(repo);
  const objetivo = await abrirCampo(u);
  fireEvent.change(objetivo, { target: { value: "Primeiro parágrafo\n\nSegundo parágrafo" } });
  expect(screen.getByText(/Primeiro parágrafo/)).toHaveTextContent(/Primeiro parágrafo\s+Segundo parágrafo/);
  await u.click(screen.getByRole("button", { name: "Chamado" }));
  fireEvent.change(await screen.findByRole("textbox", { name: "Resumo" }), { target: { value: "Outro modo" } });
  await u.click(screen.getByRole("button", { name: "Texto" }));
  fireEvent.change(await screen.findByRole("textbox", { name: "Texto principal" }), { target: { value: "Nota" } });
  await u.click(screen.getByRole("button", { name: "Tarefa" }));
  expect(await screen.findByRole("textbox", { name: "Objetivo" })).toHaveValue("Primeiro parágrafo\n\nSegundo parágrafo");
  await u.click(screen.getByRole("button", { name: "Fechar" }));
  await screen.findByRole("button", { name: nomePet });
  primeira.unmount();

  tela(repo);
  expect(await abrirCampo(u)).toHaveValue("Primeiro parágrafo\n\nSegundo parágrafo");
  await u.click(screen.getByRole("button", { name: "Chamado" }));
  expect(await screen.findByRole("textbox", { name: "Resumo" })).toHaveValue("Outro modo");
  await u.click(screen.getByRole("button", { name: "Texto" }));
  expect(await screen.findByRole("textbox", { name: "Texto principal" })).toHaveValue("Nota");
});

test("valida os obrigatórios e posiciona foco no campo vazio em vez de confirmar", async () => {
  tela(criarRepositorioEmMemoria());
  const u = usuario();
  const campo = await abrirCampo(u);
  await u.clear(campo);
  await u.click(screen.getByRole("button", { name: "Abrir na Lista de Tarefas" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Preencha este campo.");
  expect(campo).toHaveFocus();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("detecta concorrência e salva a edição divergente como cópia", async () => {
  const repo = criarRepositorioEmMemoria();
  const u = usuario();
  tela(repo);
  const campo = await abrirCampo(u);
  const remoto = rascunhoInicial("Tarefa");
  remoto.campos[0].valor = "Edição da outra aba";
  await repo.gravar(chave, esquemaRascunho, remoto, 0);
  fireEvent.change(campo, { target: { value: "Edição desta aba" } });
  await u.click(screen.getByRole("button", { name: "Salvar rascunho" }));
  expect(await screen.findByText(/Outra aba alterou este registro/)).toBeVisible();
  expect(campo).toHaveValue("Edição desta aba");
  await u.click(screen.getByRole("button", { name: "Salvar cópia" }));
  await waitFor(() => expect(useSessao.getState().rascunhos.Tarefa).toMatch(/^copia-/));
  expect((await repo.ler(chave, esquemaRascunho))?.dados?.campos[0].valor).toBe("Edição da outra aba");
  expect((await repo.listar("campo/Tarefa/copia-", esquemaRascunho))[0].dados?.campos[0].valor).toBe("Edição desta aba");
  expect(await screen.findByRole("textbox", { name: "Objetivo" })).toHaveValue("Edição desta aba");
});

test("continua editável quando IndexedDB falha e sinaliza quota ao salvar", async () => {
  const base = criarRepositorioEmMemoria();
  const repo: Repositorio = {
    ...base,
    async ler() { throw new Error("IndexedDB bloqueado"); },
    async gravar() { throw new DOMException("", "QuotaExceededError"); },
  };
  const u = usuario();
  tela(repo);
  const campo = await abrirCampo(u);
  expect(await screen.findByText(/Não foi possível acessar o armazenamento/)).toBeVisible();
  fireEvent.change(campo, { target: { value: "Edição só em memória" } });
  await u.click(screen.getByRole("button", { name: "Salvar rascunho" }));
  expect(await screen.findByText(/Armazenamento cheio/)).toBeVisible();
  expect(campo).toHaveValue("Edição só em memória");
  await u.click(screen.getByRole("button", { name: "Chamado" }));
  await screen.findByRole("textbox", { name: "Resumo" });
  await u.click(screen.getByRole("button", { name: "Tarefa" }));
  expect(await screen.findByRole("textbox", { name: "Objetivo" })).toHaveValue("Edição só em memória");
});

test("confirma remoção do rascunho e mantém o modo sem dados após remontagem", async () => {
  const repo = criarRepositorioEmMemoria();
  const u = usuario();
  const primeira = tela(repo);
  fireEvent.change(await abrirCampo(u), { target: { value: "Conteúdo a remover" } });
  await u.click(screen.getByRole("button", { name: "Salvar rascunho" }));
  await screen.findByText("Rascunho de Tarefa salvo");
  await u.click(screen.getByRole("button", { name: "Limpar" }));
  await u.click(screen.getByRole("button", { name: "Remover rascunho" }));
  await screen.findByText("Rascunho removido deste navegador.");
  primeira.unmount();
  tela(repo);
  expect(await abrirCampo(u)).toHaveValue("");
  expect((await repo.ler(chave, esquemaRascunho))?.dados).toBeNull();
});

test("salva e reabre configurações do Pet sem armazenar a chave privada", async () => {
  const repo = criarRepositorioEmMemoria();
  const u = usuario();
  tela(repo);
  let modal = await abrirConfiguracao(u);
  const minutos = await modal.findByRole("spinbutton", { name: /keep_alive/ });
  fireEvent.change(minutos, { target: { value: "45" } });
  await u.click(modal.getByRole("button", { name: /Voz Fish Audio/ }));
  fireEvent.change(modal.getByLabelText("API Key"), { target: { value: "segredo fictício" } });
  await u.click(modal.getByRole("button", { name: "Salvar configurações" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  const registro = await repo.ler("pet/config", esquemaConfiguracoes);
  expect(registro?.dados?.keepAlive).toBe(45);
  expect(JSON.stringify(registro)).not.toContain("segredo fictício");
  await u.click(screen.getByRole("button", { name: "Configurar" }));
  modal = within(await screen.findByRole("dialog", { name: /Configurar IAs/i }));
  expect(await modal.findByRole("spinbutton", { name: /keep_alive/ })).toHaveValue(45);
});

test("salva preset, renomeia sessão, registra histórico e permite excluir localmente", async () => {
  const repo = criarRepositorioEmMemoria();
  const u = usuario();
  const primeira = tela(repo);
  const nome = await abrirTutor(u);
  fireEvent.change(nome, { target: { value: "Estudo de sábado" } });
  await u.click(screen.getByRole("button", { name: "Salvar" }));
  await screen.findByText("Ajuste salvo neste navegador.");
  expect((await repo.ler("tutor/preset/refrao", esquemaPreset))?.dados?.nome).toBe("Estudo de sábado");

  await u.click(screen.getByRole("button", { name: "Renomear sessão" }));
  const modal = within(await screen.findByRole("dialog", { name: "Renomear sessão do Tutor" }));
  await u.clear(modal.getByRole("textbox", { name: "Novo nome" }));
  await u.click(modal.getByRole("button", { name: "Renomear" }));
  expect(await modal.findByRole("alert")).toHaveTextContent("Informe um nome.");
  expect(modal.getByRole("textbox", { name: "Novo nome" })).toHaveFocus();
  fireEvent.change(modal.getByRole("textbox", { name: "Novo nome" }), { target: { value: "Sessão da tarde" } });
  await u.click(modal.getByRole("button", { name: "Renomear" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect((await repo.ler("tutor/sessao", esquemaSessao))?.dados?.nome).toBe("Sessão da tarde");

  primeira.unmount();
  tela(repo);
  await abrirTutor(u);
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Nome do ajuste" })).toHaveValue("Estudo de sábado"));
  expect(screen.getByText("Modo Completo · Sessão da tarde")).toBeVisible();
  await u.click(screen.getByText("Histórico local de ajustes e sessões"));
  expect(await screen.findByText(/renomear · Sessão da tarde/)).toBeVisible();
  await u.click(screen.getByRole("button", { name: "Excluir…" }));
  await u.click(screen.getByRole("button", { name: "Excluir ajuste" }));
  await screen.findByText("Ajuste removido.");
  expect(await repo.historico()).toHaveLength(3);
  await u.click(screen.getByRole("button", { name: "Limpar histórico" }));
  await u.click(screen.getByRole("button", { name: "Confirmar limpeza" }));
  await waitFor(async () => expect(await repo.historico()).toEqual([]));
});

test("grava automaticamente após o debounce e informa sucesso só após a transação", async () => {
  const repo = criarRepositorioEmMemoria();
  tela(repo);
  const u = usuario();
  fireEvent.change(await abrirCampo(u), { target: { value: "Rascunho automático" } });
  expect(screen.getByText("Alterações pendentes.")).toBeVisible();
  expect(await repo.ler(chave, esquemaRascunho)).toBeNull();
  await screen.findByText("Rascunho de Tarefa salvo");
  expect((await repo.ler(chave, esquemaRascunho))?.dados?.campos[0].valor).toBe("Rascunho automático");
});
