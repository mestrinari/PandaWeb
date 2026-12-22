# Temas globais

`src/compartilhado/tema.tsx` concentra as paletas Urbano e Bambu, o contrato
`DefaultTheme`, as variáveis CSS e os estilos básicos dos controles. O `App`
passa o tema ativo ao provider; os módulos herdam o mesmo tema.

## Variáveis para usar no CSS

| Uso                       | Variáveis                                                                    |
| ------------------------- | ---------------------------------------------------------------------------- |
| Página e superfícies      | `--bg`, `--panel`, `--panel-2`, `--panel-3`                                  |
| Texto                     | `--text`, `--muted`, `--dim`                                                 |
| Bordas                    | `--line`, `--line-soft`                                                      |
| Ação principal            | `--accent`, `--accent-hover`, `--on-accent`                                  |
| Foco                      | `--cyan`                                                                     |
| Interação                 | `--hover`, `--selected`, `--disabled-bg`, `--disabled-text`                  |
| Erro                      | `--red`, `--error-bg`, `--error-line`                                        |
| Sucesso                   | `--green`, `--success-bg`, `--success-line`                                  |
| Aviso                     | `--amber`, `--warning-bg`, `--warning-line`                                  |
| Identidade e sobreposição | `--brand-gradient`, `--secondary`, `--glass`, `--backdrop`                   |
| Sombras                   | `--shadow-sm`, `--shadow-lg`, `--shadow-color`                               |
| Partitura                 | `--paper`, `--ink`, `--note-active`                                          |
| Áudio                     | `--wave`, `--wave-progress`, `--region`                                      |
| Tipografia                | `--font-sans`, `--font-display`, `--font-mono`                               |
| Cantos                    | `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-pill`                 |
| Espaçamento               | `--space-1`, `--space-2`, `--space-3`, `--space-4`, `--space-6`, `--space-8` |

`--cyan-strong` continua disponível como origem de `--accent`. Os nomes
`--cyan` e `--cyan-strong` são históricos: suas cores também mudam no Bambu.

```css
.meu-painel {
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: var(--radius-md);
  padding: var(--space-4);
}
.minha-acao {
  background: var(--accent);
  color: var(--on-accent);
}
```

O CSS local mantém layout, dimensões e responsividade. Evite criar outra paleta
em `:root` ou forçar `color-scheme` em um módulo. As variáveis locais do afinador
e metrônomo apontam para as globais. `--cor` e `--colunas` são parâmetros dinâmicos
do metrônomo, fornecidos pelo componente.

## Mapa dos módulos

- **Home:** superfícies, cenário em CSS, gradientes, cartões e texto usam o tema.
- **Mochila:** cabeçalho, banner, abas, painéis, botões, campos e indicadores usam
  as variáveis globais. Exercícios, Planos, Perfil, Conta e Anotações compartilham
  os controles básicos; o CSS específico dos formulários mantém seu layout.
- **Tutor:** controles, editores, painéis, ondas, medidores e estados usam o tema.
- **Diálogos:** `compartilhado/dialogo.css` pertence ao `Dialogo`; não exige carregar
  o Tutor e não recebe uma segunda seleção de tema por propriedade.
- **Partitura:** regras limitadas a `.partitura-page` e `.partitura-score` para
  impedir que `.btn`, `.panel` ou `.toolbar` afetem outros módulos. As classes
  `osmd-*` dos controles recebem os mesmos estilos dentro desse escopo.
- **Afinadores e metrônomos:** paletas locais vinculadas às globais; precisão,
  alerta, batidas e referências de áudio possuem cores semânticas.
- **Conta e redimensionamento:** bordas, superfícies e foco acompanham o tema.

## Canvas, SVG e WaveSurfer

SVGs de interface usam `var(...)` em `fill` e `stroke`. Canvas e WaveSurfer usam
`useTheme()` para obter cores concretas do `DefaultTheme`.

Ao trocar o tema, os medidores e o editor redesenham com as novas cores. As ondas
atualizam `setOptions`, incluindo a região selecionada, sem recriar o transporte
ou reiniciar a reprodução. A criação assíncrona da região consulta o tema atual.

## Cores deliberadamente estáveis

As imagens do Panda, a ilustração `ForestArt` e as teclas claras/escuras do teclado
mantêm suas cores de representação. O papel musical permanece claro nos dois
temas para preservar a leitura da notação; sua paleta possui tokens próprios.
A impressão usa papel branco e texto preto, independentemente do tema da tela.

## Conferência ao adicionar uma tela

Confira os dois temas, foco de teclado, campos, seleção, estados desabilitados,
mensagens de erro e contraste sobre botões de destaque. Em gráficos, confira
que a troca de tema atualiza as cores sem perder posição ou seleção. Em regras
novas, prefira seletores com escopo do módulo.
