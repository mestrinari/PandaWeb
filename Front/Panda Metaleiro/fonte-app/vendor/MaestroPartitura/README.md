# Maestro Partitura

Componente único de renderização de partituras para aplicações web React e Next.js (TypeScript), extraído do snapshot fornecido do OpenSheetMusicDisplay (OSMD) 3.0.0, commit `84f896a17d2613094b4d1ff6a082d1ab39ebe9e3`.

## 1. Integração rápida — recomendada

O ZIP contém um pacote npm local já compilado. **Não é necessário reconstruir o motor nem instalar VexFlow, JSZip ou OSMD separadamente no projeto de destino.**

1. Extraia o ZIP, por exemplo, na raiz do projeto React/Next.js. A pasta deve se chamar `MaestroPartitura`.
2. No terminal, na raiz do projeto de destino:

```bash
npm install ./MaestroPartitura/maestro-partitura-1.0.0.tgz
```

3. Utilize o componente:

```tsx
"use client"

import { Partitura } from "maestro-partitura"

export default function Exercicio({ musicXml }: { musicXml: string }) {
  return (
    <Partitura
      source={musicXml}
      zoom={1}
      backend="svg"
      style={{ backgroundColor: "#fff" }}
      onError={(error) => console.error("Falha ao renderizar:", error)}
    />
  )
}
```

`musicXml` é o conteúdo XML bruto retornado pela API do Maestro. Não converta para JSON, HTML ou Base64. Se o backend devolver Base64, decodifique antes (Blob para MXL ou texto para XML).

O projeto de destino precisa de React e React DOM 18 ou 19; o pacote não inclui outra cópia de React. O motor já contém suas dependências de execução. É possível importar `Partitura` como export nomeado ou default. Não são necessários arquivos CSS, CDN ou serviços de terceiros para a renderização local.

### Carregar um arquivo ou URL

```tsx
<Partitura source="/partituras/escala-do.musicxml" />
<Partitura source="/partituras/escala-do.mxl" />
<Partitura source={arquivoSelecionado} />
<Partitura source={null} />
```

`arquivoSelecionado` pode ser um File/Blob, por exemplo, o arquivo retornado por um input. No Next.js, arquivos públicos são colocados em `public/partituras`. URLs externas precisam permitir CORS; se a API exigir cabeçalhos de autenticação, consulte-a no cliente com o seu serviço e passe o XML ou Blob resultante ao componente. Não repasse strings de URL arbitrárias de usuários sem validação.

### Uso direto a partir dos fontes, sem empacotar

Como alternativa, copie `src/Partitura.tsx` e a pasta `engine/dist/` mantendo **a mesma hierarquia relativa**:

```text
components/partitura/
├── src/
│   └── Partitura.tsx
└── engine/
    └── dist/
        ├── index.js
        ├── index.d.ts
        └── ... (demais tipos)
```

```tsx
import { Partitura } from "@/components/partitura/src/Partitura"
```

Use esta alternativa apenas se preferir editar o código diretamente. A instalação do pacote mantém a fronteira entre o aplicativo e o motor e evita incluir os tipos internos do motor na análise TypeScript do aplicativo. Alguns projetos que compilam diretamente a árvore de declarações do motor podem necessitar das dependências de tipagem; nesse caso, prefira instalar o pacote.

## 2. API pública

| Propriedade        | Tipo                            | Padrão              | Uso                                                              |
| ------------------ | ------------------------------- | ------------------- | ---------------------------------------------------------------- |
| source             | string / Document / Blob / null | Obrigatória         | MusicXML bruto, URL de XML/MXL, Blob/File, Document. Null limpa. |
| zoom               | number                          | 1                   | Escala do layout; intervalo 0,25–3, limitado automaticamente.    |
| backend            | "svg" / "canvas"                | "svg"               | SVG recomendado para notação nítida; Canvas desenha pixels.      |
| showTitle          | boolean                         | true                | Exibe título e subtítulo.                                        |
| showComposer       | boolean                         | true                | Exibe compositor.                                                |
| showPartNames      | boolean                         | true                | Exibe nomes das partes/instrumentos.                             |
| showMeasureNumbers | boolean                         | true                | Exibe numeração dos compassos.                                   |
| compact            | boolean                         | false               | Reduz espaçamentos com a opção compact do OSMD.                  |
| pageFormat         | string                          | "Endless"           | Formato de página reconhecido pelo motor, como A4 P e A4 L.      |
| ariaLabel          | string                          | "Partitura musical" | Identificação acessível da região.                               |
| className          | string                          | —                   | Classe do contêiner externo.                                     |
| style              | CSSProperties                   | —                   | Estilos do contêiner externo, incluindo o fundo.                 |
| onReady            | () => void                      | —                   | Primeira renderização concluída de cada carga.                   |
| onRender           | () => void                      | —                   | Cada renderização concluída, incluindo zoom/redimensionamento.   |
| onError            | (error: Error) => void          | —                   | Falha de importação, leitura, parsing ou desenho.                |

As funções de callback não são dependências de recarga e devem terminar normalmente. O componente não controla o zoom; recebe o valor do componente pai. Não há botões, barras, seletores ou controles internos.

## 3. Estrutura do ZIP

```text
MaestroPartitura/
├── maestro-partitura-1.0.0.tgz   # Pacote instalável, já compilado
├── src/
│   └── Partitura.tsx           # Único componente público
├── dist/                     # Componente compilado e tipos públicos
├── engine/
│   ├── src/                  # Código TypeScript do OSMD preservado
│   │   ├── Common/
│   │   ├── MusicalScore/
│   │   ├── OpenSheetMusicDisplay/
│   │   ├── Util/
│   │   └── index.ts          # Entrada restrita à renderização
│   ├── vexflow/              # Fontes VexFlow 1.2.93 modificados pelo OSMD
│   ├── dist/                 # Motor compilado + declarações
│   ├── licenses/             # Licenças de dependências
│   ├── LICENSE
│   ├── AUTHORS
│   ├── VEXFLOW-LICENSE.txt
│   ├── VEXFLOW-PATCHES.txt
│   ├── tsconfig.json
│   └── webpack.config.cjs
├── example/
│   ├── ExemploPartitura.tsx
│   ├── escala-do.musicxml
│   └── escala-do.mxl
├── tests/
│   ├── harness.cjs
│   └── smoke.mjs
├── package.json
├── package-lock.json
├── tsconfig.json
├── VALIDACAO.md
└── README.md
```

### O que foi extraído do projeto original

- Parsing MusicXML e MXL, objetos musicais, leitura de símbolos e relações de duração/altura.
- Cálculo de layout, espaçamento, sistemas, compassos, páginas, fontes/glifos e desenho SVG/Canvas.
- Motor VexFlow presente no snapshot. O Webpack resolve `vexflow` diretamente para as fontes fornecidas (com os patches originais), em vez de modificar o node_modules do projeto consumidor.
- Bibliotecas internas necessárias para descompactação, coleções e logging.
- Licenças e autoria.

### O que não integra o componente

- Demo do OSMD, CSS e widgets de demonstração.
- Plugins Braille e de transposição: não exportados nem empacotados no motor isolado.
- Navegação, player áudio, metrônomo, afinador, sintetizador, serviço HTTP, regras de negócios, integração com banco e editor de partituras.
- Testes/repositório de regressão visual do upstream, scripts de publicação e dezenas de partituras de teste.
- Cursores visuais estão desativados; a classe interna Cursor permanece porque o OSMD a referencia.

Algumas classes internas são necessárias mesmo se você só deseja renderizar uma nota ou escala. Removê-las manualmente fragilizaria a compatibilidade do MusicXML completo.

## 4. Fluxo e responsabilidades

```text
Aplicação/serviço do Maestro
        ↓ source (MusicXML/MXL)
    Partitura.tsx
        ↓ importação do motor no efeito do cliente
    OpenSheetMusicDisplay.load(...)
        ↓
    Leitura XML → MusicSheet → GraphicalMusicSheet
        ↓
    Cálculo de layout / VexFlow modificado
        ↓ OpenSheetMusicDisplay.render()
    SVG ou Canvas dentro do contêiner React
```

O componente é responsável por vincular o motor a um elemento do DOM, carregar a fonte, exibir carregamento ou erro, recalcular quando zoom/largura mudam e liberar a instância ao desmontar.

Cada mudança de source/opções estruturais encerra a instância anterior (inclusive cargas pendentes), recriando o motor com a nova fonte. A mudança de zoom não relê a fonte. ResizeObserver observa a largura do contêiner e agrupa atualizações em 100 ms; quando oculto, aguarda uma largura positiva. Uma segunda instância do componente tem seu próprio contêiner e estado. O OSMD não manipula os elementos de status controlados pelo React.

A importação do motor é adiada para o efeito no cliente. A função Partitura pode ser importada em ambiente SSR, mas só o navegador é capaz de produzir a notação. No Next.js, componentes que passam callbacks/Blob/Document a Partitura devem ser componentes de cliente.

## 5. Rebuild da implementação

Somente necessário para modificar o componente ou motor. O desenvolvimento usa Node 22+ (validado com Node 24.24.0), scripts npm e as versões fixadas no lockfile do ZIP.

```bash
cd MaestroPartitura
npm ci
npm run build
npm run check
npm pack
```

A nova versão do `.tgz` pode ser instalada no projeto de destino. O build do motor compila declarações do TypeScript e um único bundle do Webpack. É propositalmente separado do empacotamento do componente React. O build original de demonstração do OSMD não é executado.

### Teste funcional

```bash
npx playwright-core install chromium --only-shell
npm test
```

Se já houver Chromium/Chrome instalado, defina a variável CHROMIUM_PATH para o executável e execute npm test. O teste compila um pequeno harness temporário, inicia um servidor HTTP local, abre um navegador headless, executa os cenários e limpa arquivos/processos temporários. Não publica nem instala nada no aplicativo de destino.

No exemplo Windows PowerShell:

```powershell
$env:CHROMIUM_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
npm test
```

## 6. Limites do escopo

- É um componente web. React Native não fornece a DOM esperada pelo OSMD; seria necessário um WebView ou uma arquitetura própria para mobile.
- O trabalho preserva o motor de layout original, mas não garante equivalência visual para toda a especificação MusicXML. A suíte completa do upstream não foi executada.
- O renderizador não valida regras de negócio do Maestro, não gera XML musical a partir de notas e não toca áudio. O conteúdo precisa ser MusicXML ou MXL.
- Partituras muito grandes podem bloquear temporariamente a thread principal durante parsing/layout. O componente renderiza a partitura inteira; não foi habilitado o modo incremental.
- A velocidade de extração e apresentação depende do tamanho/complexidade do arquivo e do navegador. Fora do navegador, o SSR retorna apenas o markup do contêiner.
- Não foram modificadas regras de notação, duração, altura, métrica ou desenho musical do motor.

O código OSMD está sob BSD-3-Clause (ver engine/LICENSE); VexFlow está licenciado conforme engine/VEXFLOW-LICENSE.txt. As licenças originais de dependências foram preservadas. A extração adapta unicamente o ponto de entrada e a configuração de build, acrescentando o componente de integração.
