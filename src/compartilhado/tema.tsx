import type { ReactNode } from "react"

import { ThemeProvider, createGlobalStyle } from "styled-components"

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
    erro: "#ed7777",
    sucesso: "#4fd4a2",
    alerta: "#e8b45e",
    esquema: "dark",
    sobreDestaque: "#06131d",
    sombra: "#000000",
    papel: "#ffffff",
    tinta: "#182019",
    notaAtiva: "#b63b10",
    secundario: "#c5adff",
    onda: "#8393a7",
    regiao: "rgba(105, 205, 245, .22)",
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
    sucesso: "#35712e",
    alerta: "#8c5419",
    esquema: "light",
    sobreDestaque: "#fffdf0",
    sombra: "#24351f",
    papel: "#fffef7",
    tinta: "#182019",
    notaAtiva: "#b63b10",
    secundario: "#7150a0",
    onda: "#59704d",
    regiao: "rgba(70, 105, 54, .20)",
  },
}
declare module "styled-components" {
  export interface DefaultTheme {
    fundo: string
    texto: string
    foco: string
    painel: string
    painel2: string
    painel3: string
    borda: string
    bordaSuave: string
    discreto: string
    fraco: string
    forte: string
    erro: string
    sucesso: string
    alerta: string
    esquema: string
    sobreDestaque: string
    sombra: string
    papel: string
    tinta: string
    notaAtiva: string
    secundario: string
    onda: string
    regiao: string
  }
}
const Base = createGlobalStyle`
  :root {
    color-scheme:${(p) => p.theme.esquema};
    --bg:${(p) => p.theme.fundo}; --panel:${(p) => p.theme.painel}; --panel-2:${(p) => p.theme.painel2}; --panel-3:${(p) => p.theme.painel3};
    --line:${(p) => p.theme.borda}; --line-soft:${(p) => p.theme.bordaSuave}; --text:${(p) => p.theme.texto};
    --muted:${(p) => p.theme.discreto}; --dim:${(p) => p.theme.fraco}; --cyan:${(p) => p.theme.foco}; --cyan-strong:${(p) => p.theme.forte};
    --red:${(p) => p.theme.erro}; --green:${(p) => p.theme.sucesso}; --amber:${(p) => p.theme.alerta};
    --on-accent:${(p) => p.theme.sobreDestaque}; --secondary:${(p) => p.theme.secundario};
    --shadow-color:${(p) => p.theme.sombra}; --paper:${(p) => p.theme.papel}; --ink:${(p) => p.theme.tinta}; --note-active:${(p) => p.theme.notaAtiva};
    --wave:${(p) => p.theme.onda}; --wave-progress:${(p) => p.theme.forte}; --region:${(p) => p.theme.regiao};
    --accent:var(--cyan-strong); --accent-hover:color-mix(in srgb, var(--accent), var(--text) 14%);
    --hover:color-mix(in srgb, var(--accent) 12%, var(--panel));
    --selected:color-mix(in srgb, var(--accent) 20%, var(--panel));
    --disabled-bg:var(--panel-3); --disabled-text:var(--dim);
    --error-bg:color-mix(in srgb, var(--red) 12%, var(--panel)); --error-line:color-mix(in srgb, var(--red) 45%, var(--line));
    --success-bg:color-mix(in srgb, var(--green) 12%, var(--panel)); --success-line:color-mix(in srgb, var(--green) 45%, var(--line));
    --warning-bg:color-mix(in srgb, var(--amber) 12%, var(--panel)); --warning-line:color-mix(in srgb, var(--amber) 45%, var(--line));
    --backdrop:color-mix(in srgb, var(--shadow-color) 72%, transparent);
    --glass:color-mix(in srgb, var(--panel) 80%, transparent);
    --shadow-sm:0 4px 15px color-mix(in srgb, var(--shadow-color) 10%, transparent);
    --shadow-lg:0 24px 70px color-mix(in srgb, var(--shadow-color) 30%, transparent);
    --brand-gradient:linear-gradient(120deg, var(--accent), color-mix(in srgb, var(--accent), var(--bg) 30%));
    --font-sans:system-ui, "Segoe UI", sans-serif; --font-display:Georgia, serif;
    --font-mono:ui-monospace, Consolas, monospace;
    --radius-sm:6px; --radius-md:12px; --radius-lg:20px; --radius-pill:999px;
    --space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px; --space-6:24px; --space-8:32px;
    font:16px/1.5 var(--font-sans); color:var(--text); background:var(--bg);
  }
  *,*::before,*::after {box-sizing:border-box}
  body,h1,h2,h3,h4,p,figure {margin:0}
  body {min-width:320px}
  :where(h1,h2,h3,h4,h5,h6) {color:inherit;line-height:1.2}
  :where(a) {color:var(--accent)}
  input,textarea,select,button {font:inherit;color:inherit}
  :where(input,textarea,select) {background:var(--panel);border:1px solid var(--line);border-radius:var(--radius-sm);padding:var(--space-2);accent-color:var(--accent);color-scheme:inherit}
  :where(input,textarea)::placeholder {color:var(--dim);opacity:1}
  :where(button) {cursor:pointer;background:var(--panel-2);border:1px solid var(--line);border-radius:var(--radius-sm);padding:var(--space-2) var(--space-3)}
  :where(button):hover:not(:disabled) {background:var(--hover)}
  :where(button,input,select,textarea):disabled {cursor:default;opacity:.55}
  :where(input,select,textarea):disabled {background:var(--disabled-bg);color:var(--disabled-text)}
  :where([role="alert"]) {color:var(--red)}
  :focus-visible {outline:2px solid var(--cyan);outline-offset:2px}
  ::selection {background:var(--selected);color:var(--text)}
  @media(prefers-reduced-motion:reduce) {
    *,*::before,*::after {animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
  }
  @media print {
    :root {color-scheme:light}
    body {background:white;color:black}
  }
`
export function Tema({ nome, children }: { nome: keyof typeof temas; children: ReactNode }) {
  return (
    <ThemeProvider theme={temas[nome]}>
      <Base />
      {children}
    </ThemeProvider>
  )
}
