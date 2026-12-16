import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import App from "../src/App";

test("lista os fluxos e indica o editor local no build estático", () => {
  render(<App />);
  const catalogo = within(screen.getByRole("region", { name: "Catálogo de fluxos" }));
  expect(catalogo.getByText("Campo Vivo")).toBeVisible();
  expect(catalogo.getByText("Laboratório IA & Fusão")).toBeVisible();
  expect(catalogo.getByText("Captura, reprodução e afinador locais. Editor de transcrição local.")).toBeVisible();
});

test("setas percorrem abas, Enter ativa o painel e fechar o módulo devolve foco", async () => {
  const usuario = userEvent.setup();
  render(<App />);
  const gatilho = screen.getByRole("button", { name: /Panda · Tutor de Violão/i });
  await usuario.click(gatilho);
  const abas = within(await screen.findByRole("tablist", { name: "Áreas do Tutor" }));
  const afinador = abas.getByRole("tab", { name: /SwiftF0/i });
  const acordes = abas.getByRole("tab", { name: /Chordino/i });
  afinador.focus();
  await usuario.keyboard("{ArrowDown}");
  expect(acordes).toHaveFocus();
  expect(afinador).toHaveAttribute("aria-selected", "true");
  await usuario.keyboard("{Enter}");
  expect(acordes).toHaveAttribute("aria-selected", "true");
  expect(await screen.findByRole("tabpanel", { name: /Chordino/i })).toBeVisible();
  await usuario.click(screen.getByRole("button", { name: "Fechar Tutor" }));
  expect(screen.getByRole("button", { name: /Panda · Tutor de Violão/i })).toHaveFocus();
});

test("Escape fecha o diálogo do Pet e retorna o foco ao acionador", async () => {
  const usuario = userEvent.setup();
  render(<App />);
  await usuario.click(screen.getByRole("button", { name: /Pet AI · Voz e transcrição/i }));
  await usuario.click(await screen.findByRole("tab", { name: /Voz & Pet/i }));
  const acionador = screen.getByRole("button", { name: "Configurar" });
  await usuario.click(acionador);
  const dialogo = screen.getByRole("dialog", { name: /Configurar IAs/i });
  expect(within(dialogo).getAllByRole("button", { name: "Fechar" })[0]).toHaveFocus();
  await usuario.keyboard("{Escape}");
  expect(dialogo).not.toBeInTheDocument();
  expect(acionador).toHaveFocus();
});

test("carrega a mesa de Stems sob demanda e fecha pelo botão do diálogo", async () => {
  const usuario = userEvent.setup();
  render(<App />);
  await usuario.click(screen.getByRole("button", { name: /Panda · Tutor de Violão/i }));
  await usuario.click(await screen.findByRole("tab", { name: /Stems \(Demucs\)/i }));
  const botao = await screen.findByRole("button", { name: /Mesa de stems/i });
  await usuario.click(botao);
  const mesa = await screen.findByRole("dialog", { name: /Mesa de stems/i });
  await usuario.keyboard("{Escape}");
  expect(mesa).not.toBeInTheDocument();
  expect(botao).toHaveFocus();
});
