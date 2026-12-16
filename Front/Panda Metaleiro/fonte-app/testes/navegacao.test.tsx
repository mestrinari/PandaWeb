import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { test, expect } from "vitest";
import App from "../src/App";

test("abre o Pet AI, troca de aba, abre configurações e retorna à Home", async () => {
  const usuario = userEvent.setup();
  render(<App />);

  expect(screen.getByRole("heading", { name: "Escolha seu próximo riff" })).toBeVisible();
  await usuario.click(screen.getByRole("button", { name: /Pet AI · Voz e transcrição/i }));
  expect(await screen.findByRole("heading", { name: "Transcrição editável" })).toBeVisible();

  const abas = within(await screen.findByRole("navigation", { name: "Espaços de trabalho" }));
  await usuario.click(abas.getByRole("tab", { name: /Voz & Pet/i }));
  expect(screen.getByRole("heading", { name: "Resposta do Pet" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Transcrição editável" })).not.toBeInTheDocument();

  await usuario.click(screen.getByRole("button", { name: "Configurar" }));
  const configuracoes = screen.getByRole("dialog", { name: "Configurar IAs — Pet AI" });
  expect(configuracoes).toBeVisible();
  await within(configuracoes).findByRole("combobox", { name: "Modelo Ollama" });
  await usuario.click(within(configuracoes).getByRole("button", { name: "Salvar configurações" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  await usuario.click(screen.getByRole("button", { name: "Fechar" }));
  expect(screen.getByRole("heading", { name: "Escolha seu próximo riff" })).toBeVisible();
});

test("abre o Tutor, navega de Afinador a Ritmo e retorna à Home", async () => {
  const usuario = userEvent.setup();
  render(<App />);

  await usuario.click(screen.getByRole("button", { name: /Panda · Tutor de Violão/i }));
  expect(await screen.findByRole("heading", { name: "Afinador" })).toBeVisible();

  const abas = within(await screen.findByRole("navigation", { name: "Áreas do Tutor" }));
  await usuario.click(abas.getByRole("tab", { name: /Loops e estudo/i }));
  expect(screen.getByRole("heading", { name: "Ritmo" })).toBeVisible();
  expect(await screen.findByRole("heading", { name: "Prévia ilustrativa de Ritmo" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Afinador" })).not.toBeInTheDocument();

  await usuario.click(screen.getByRole("button", { name: "Fechar Tutor" }));
  expect(screen.getByRole("heading", { name: "Escolha seu próximo riff" })).toBeVisible();
});
