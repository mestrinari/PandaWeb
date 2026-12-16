import { createGlobalStyle, ThemeProvider } from "styled-components";
import type { ReactNode } from "react";

const temas = {
  urbano: {
    fundo: "#070b12",
    texto: "#eaf1f8",
    foco: "#69cdf5",
    painel: "#111927",
    painel2: "#151f30",
    painel3: "#1a2639",
    borda: "#26354a",
    bordaSuave: "#1c293b",
    discreto: "#a8b8cc",
    fraco: "#8393a7",
    forte: "#29b8f0",
    erro: "#d84f4f",
    sucesso: "#4fd4a2",
    alerta: "#e8b45e",
    esquema: "dark",
  },
  bambu: {
    fundo: "#dce2be",
    texto: "#24351f",
    foco: "#466936",
    painel: "#fffdf0",
    painel2: "#f5f2d8",
    painel3: "#e7ebca",
    borda: "#a9b47d",
    bordaSuave: "#d3d8ad",
    discreto: "#536049",
    fraco: "#59704d",
    forte: "#315f31",
    erro: "#a9362d",
    sucesso: "#4c8a43",
    alerta: "#a4671f",
    esquema: "light",
  },
};
declare module "styled-components" {
  export interface DefaultTheme {
    fundo: string;
    texto: string;
    foco: string;
    painel: string;
    painel2: string;
    painel3: string;
    borda: string;
    bordaSuave: string;
    discreto: string;
    fraco: string;
    forte: string;
    erro: string;
    sucesso: string;
    alerta: string;
    esquema: string;
  }
}
const Base = createGlobalStyle`
  :root {
    color-scheme:${(p) => p.theme.esquema};
    --bg:${(p) => p.theme.fundo}; --panel:${(p) => p.theme.painel}; --panel-2:${(p) => p.theme.painel2}; --panel-3:${(p) => p.theme.painel3};
    --line:${(p) => p.theme.borda}; --line-soft:${(p) => p.theme.bordaSuave}; --text:${(p) => p.theme.texto};
    --muted:${(p) => p.theme.discreto}; --dim:${(p) => p.theme.fraco}; --cyan:${(p) => p.theme.foco}; --cyan-strong:${(p) => p.theme.forte};
    --red:${(p) => p.theme.erro}; --green:${(p) => p.theme.sucesso}; --amber:${(p) => p.theme.alerta};
    font: 16px/1.5 system-ui, "Segoe UI", sans-serif; color:var(--text); background:var(--bg);
  }
  *,*::before,*::after {box-sizing:border-box}
  body,h1,h2,h3,h4,p,figure {margin:0}
  input,textarea,select,button {font:inherit;color:inherit}
  button {cursor:pointer;background:none;border:0;padding:0}
  button:disabled {cursor:default}
  :focus-visible {outline:2px solid var(--cyan);outline-offset:2px}
  @media(prefers-reduced-motion:reduce) {
    *,*::before,*::after {animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
  }
`;
export function Tema({ nome, children }: { nome: keyof typeof temas; children: ReactNode }) {
  return (
    <ThemeProvider theme={temas[nome]}>
      <Base />
      {children}
    </ThemeProvider>
  );
}
