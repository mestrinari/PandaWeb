# Relatório de validação

## Build

- Origem: opensheetmusicdisplay-master.zip, commit 84f896a17d2613094b4d1ff6a082d1ab39ebe9e3.
- OSMD 3.0.0, VexFlow 1.2.93 com fontes e patches do snapshot.
- Node 24.24.0, TypeScript 6.0.3, Webpack 5.112.2, React 19.2.0.
- Compilação do motor: aprovada. Bundle mínimo isolado de aproximadamente 1,36 MiB sem compressão.
- Compilação e tipagem do componente: aprovadas.
- Navegador: Chromium headless 158.0.8127.0.
- Testes executados em 18/12/2026.

## Verificações funcionais — 14/14 aprovadas

1. Importação do componente e SSR sem DOM.
2. MusicXML bruto, título e oito notas em SVG no React StrictMode.
3. Zoom sem recarga.
4. Alteração de largura do contêiner.
5. Carga oculta seguida de exibição da partitura.
6. MusicXML por URL HTTP.
7. MusicXML comprimido MXL por URL.
8. Blob com XML.
9. Document com XML.
10. Corrida entre fontes: carga antiga não sobrescreve a atual.
11. XML inválido: callback/estado de erro sem resíduos visuais.
12. Canvas: presença de pixels escuros de notação.
13. Duas instâncias simultâneas.
14. Limpeza ao passar null e ao desmontar, sem erros JavaScript na página.

Os testes utilizam uma escala de Dó maior original e deliberadamente simples. Não substituem os testes visuais e de regressão do OSMD, nem cobrem toda a complexidade de partituras reais. A validação de SSR foi feita com ReactDOMServer, não em um projeto Next.js compilado. React 18 é suportado pela API usada, mas a execução foi testada em React 19.

## Verificação de distribuição

- Conteúdo das pastas Common, MusicalScore, OpenSheetMusicDisplay, Util e fontes VexFlow comparado recursivamente com o ZIP original: nenhuma alteração.
- Pacote npm local instalado em um segundo projeto de teste, sem instalar as dependências de desenvolvimento do motor: aprovado.
- Export nomeado em CommonJS e ESM, SSR na instalação e inclusão do bundle: aprovados.
- Nenhuma cópia adicional de React no pacote instalado.
