import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { test, expect } from "vitest";
import App from "../src/App";

async function abrirCampoVivo() {
  const usuario = userEvent.setup();
  render(<App />);
  await usuario.click(screen.getByRole("button", { name: /Pet AI · Voz e transcrição/i }));

  const abas = within(await screen.findByRole("navigation", { name: "Espaços de trabalho" }));
  await usuario.click(abas.getByRole("tab", { name: /Campo Vivo/i }));
  expect(screen.getByRole("heading", { name: "Campo Vivo" })).toBeVisible();
  await screen.findByRole("textbox", { name: "Objetivo" });
  return { usuario, abas };
}

function campoComTitulo(titulo: string) {
  const cartao = screen.getByRole("heading", { name: titulo, level: 3 }).closest("article");
  if (!cartao) throw new Error(`Cartão do campo "${titulo}" ausente`);
  return within(cartao);
}

test("edita um campo, atualiza a prévia e conserva a edição ao trocar de aba", async () => {
  const { usuario, abas } = await abrirCampoVivo();
  const objetivo = campoComTitulo("Objetivo").getByRole("textbox");

  await usuario.clear(objetivo);
  await usuario.type(objetivo, "Validar a fila do suporte");
  const previa = within(screen.getByRole("complementary"));
  expect(previa.getByText("Validar a fila do suporte")).toBeVisible();

  await usuario.click(abas.getByRole("tab", { name: /Transcrever/i }));
  expect(await screen.findByRole("heading", { name: "Transcrição editável" })).toBeVisible();
  await usuario.click(abas.getByRole("tab", { name: /Campo Vivo/i }));

  expect(campoComTitulo("Objetivo").getByRole("textbox")).toHaveValue("Validar a fila do suporte");
  expect(
    within(screen.getByRole("complementary")).getByText("Validar a fila do suporte"),
  ).toBeVisible();
});

test("adiciona e remove um campo opcional, atualizando contador e prévia", async () => {
  const { usuario } = await abrirCampoVivo();
  expect(screen.getByText("3 CAMPOS NA ESTRUTURA")).toBeVisible();
  expect(campoComTitulo("Objetivo").queryByTitle("Remover campo extra")).not.toBeInTheDocument();

  await usuario.click(screen.getByRole("button", { name: "Campo" }));
  const novoCampo = campoComTitulo("Novo passo 4");
  expect(screen.getByText("4 CAMPOS NA ESTRUTURA")).toBeVisible();
  await usuario.type(novoCampo.getByRole("textbox"), "Coletar evidências");
  const previa = within(screen.getByRole("complementary"));
  expect(previa.getByText("Coletar evidências")).toBeVisible();

  await usuario.click(novoCampo.getByTitle("Remover campo extra"));
  expect(screen.queryByRole("heading", { name: "Novo passo 4" })).not.toBeInTheDocument();
  expect(previa.queryByText("Coletar evidências")).not.toBeInTheDocument();
  expect(screen.getByText("3 CAMPOS NA ESTRUTURA")).toBeVisible();
});

test("exibe a opção de adicionar campo conforme o modo ativo", async () => {
  const { usuario } = await abrirCampoVivo();

  await usuario.click(screen.getByRole("button", { name: "Chamado" }));
  expect(await screen.findByRole("textbox", { name: "Resumo" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Campo" })).not.toBeInTheDocument();

  await usuario.click(screen.getByRole("button", { name: "Texto" }));
  expect(await screen.findByRole("textbox", { name: "Texto principal" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Campo" })).toBeEnabled();
});

test("leva a edição às anotações do diálogo e executa cancelar e confirmar", async () => {
  const { usuario } = await abrirCampoVivo();
  const objetivo = campoComTitulo("Objetivo").getByRole("textbox");
  await usuario.clear(objetivo);
  await usuario.type(objetivo, "Confirmar o diagnóstico");

  const abrirTarefa = screen.getByRole("button", { name: "Abrir na Lista de Tarefas" });
  await usuario.click(abrirTarefa);
  const dialogo = within(screen.getByRole("dialog", { name: "Confirmar tarefa" }));
  expect(dialogo.getByText(/Objetivo\s+Confirmar o diagnóstico\s+Contexto/)).toBeVisible();
  await usuario.click(dialogo.getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(objetivo).toHaveValue("Confirmar o diagnóstico");

  await usuario.click(abrirTarefa);
  await usuario.click(
    within(screen.getByRole("dialog", { name: "Confirmar tarefa" })).getByRole("button", {
      name: "Criar e abrir tarefa",
    }),
  );
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByText("Simulação concluída. Nenhuma tarefa foi enviada.")).toBeVisible();
});
