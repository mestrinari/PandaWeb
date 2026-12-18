# Integração do front-end com o Maestro

Contrato validado após a revisão final de 18/12/2026. A API oferece 65 operações de consulta/cálculo, sem persistir resultados. Este guia é independente de framework.

Referências: [OpenAPI completo](Validacao/Entrega/openapi.json), [inventário das operações](Validacao/Entrega/Endpoints.md), [revalidação final](Validacao/Resultado-Revalidacao-Final.md). O OpenAPI inclui duas rotas legadas de harmonia fora do escopo Maestro; use as rotas `/api/v1` deste guia. O servidor localhost registrado no export é da execução de testes: configure a URL do ambiente no cliente.

## Configuração e convenções

- Base ilustrativa local: `https://localhost:7174/api/v1`. Porta/origem são configuração do ambiente.
- Envie `Accept: application/json`; nos três POSTs, também `Content-Type: application/json`.
- Queries e JSON usam camelCase; números usam ponto decimal. GET não recebe corpo.
- IDs de nota incluem **0**. Não use testes de verdade como `if (!notaId)` para validar seleção: compare com null/undefined.
- Id identifica a escrita; MIDI identifica a altura. Notas enarmônicas compartilham MIDI/Hz, mas podem ter IDs, cifras e oitavas escritas diferentes. Preserve o ID selecionado, inclusive os maiores que 127.
- Cifras, nomes de notas e símbolos são exatos: `C#`, `Db`, `B##`, `DO#`, `2M`, `2m`. Não troque maiúsculas, não converta enarmonias e não acrescente espaços.
- Use URLSearchParams/encodeURIComponent. `#` deve chegar como `%23`; não concatene cifra crua na URL nem codifique duas vezes.
- `referenciaHz`: padrão 440, intervalo inclusivo 420–460. Hz medido em N15 é outro parâmetro, positivo e finito.
- `acidente` aceita somente `natural`, `sustenido`, `bemol`, `duplo-sustenido`, `duplo-bemol`. Valor vazio/branco retorna 400; para omitir o filtro, omita a chave.
- Listas vazias são 200; identidade individual inexistente é 404. Filtros combinam-se por AND. Ordenação de notas: MIDI/ID; estrutura: Ordem; catálogos: ID.

As rotas Maestro não exigem credenciais no código atual. Autenticação final não foi definida nesta fase. Para origens distintas, configure `Cors:AllowedOrigins` no back-end, por exemplo:

```json
{"Cors":{"AllowedOrigins":["http://localhost:5173"]}}
```

A política atual não habilita credenciais de cookies entre origens. O servidor usa redirecionamento HTTPS fora de Development. Swagger/OpenAPI dinâmicos estão disponíveis em Development; a entrega inclui o export estático.

## Cliente HTTP mínimo

```js
const API_BASE = "https://localhost:7174/api/v1"; // configuração do ambiente

class MaestroError extends Error {
  constructor(status, erro) {
    super(erro.mensagem ?? `HTTP ${status}`);
    this.status = status;
    this.codigo = erro.codigo;
    this.detalhes = erro.detalhes;
    this.correlacaoId = erro.correlacaoId;
  }
}

async function maestro(path, { query = {}, body, signal } = {}) {
  const url = new URL(API_BASE.replace(/\/$/, "") + path);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value)); // preserva 0 e false
    }
  }
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal,
  });
  const text = await response.text();
  let data;
  try { data = text ? JSON.parse(text) : null; }
  catch { data = null; } // trata também resposta de proxy/rota desconhecida
  if (!response.ok) throw new MaestroError(response.status, data ?? {});
  return data;
}
```

Valide números com Number.isFinite antes de serializar: JSON.stringify transforma NaN/Infinity em null. Use AbortController para cancelar a consulta anterior ao trocar seleções e descarte respostas antigas. AbortError é cancelamento local; não apresente como erro musical. Erro de rede também pode ocorrer antes de existir resposta HTTP.

## Inicialização e teclado

```js
const inicializacao = await maestro("/teoria-musical/inicializacao");
const { escalas, intervalos, catalogos, afinacao } = inicializacao;
// afinacao: { padraoHz: 440, minimaHz: 420, maximaHz: 460 }
const teclado = await maestro("/teoria-musical/teclado", {
  query: { midiInicial: 60, midiFinal: 72, referenciaHz: 442, incluirEnarmonias: true },
});
```

T03 retorna resumos de escalas/formas, intervalos e catálogos; não retorna notas. Cada forma de inicialização tem id, escalaId, direcaoId, cardinalidade `{quantidade, termo}` e classificacoes.

T04 exige ambos os limites MIDI: 0 <= inicial <= final <= 127. Retorna `{midiInicial, midiFinal, referenciaHz, teclas}`. Cada tecla contém midi, classeSonora, notaPrincipal, tipo (`branca`/`preta`) e enarmonias se solicitadas. Uma tecla representa uma altura, mesmo que existam várias grafias. `enarmonias` exclui a principal e é omitida quando incluirEnarmonias=false.

T01 fornece `{tabelas:[{schema,tabela,quantidade}], totalRegistros, catalogos}` com contagens reais das 11 tabelas musicais. T02 fornece os cinco catálogos. T05 é idêntico a N16: array de `{classe,cifraPrincipal,grafias}`, com as doze classes 0–11.

## Notas e afinação

NotaDto possui exatamente seis campos:

```json
{"id":60,"nome":"DO","cifra":"C","midi":60,"hz":261.625565300599,"oitava":4}
```

N02 retorna `{nota, referenciaHz}`. Listas de notas retornam `{itens, referenciaHz}`. N13 retorna `{notaId,midi,hz,referenciaHz}`. Não presuma que toda resposta seja um array ou tenha `itens`; confira a tabela de operações e o OpenAPI.

```js
const selecionada = await maestro("/notas/60", { query: { referenciaHz: 442 } });
const escrita = await maestro("/notas/por-cifra", { query: { cifra: "B#", oitava: 3 } });
const altura = await maestro("/notas/midi/60");
```

N05 retorna `{midi,notaPrincipal,representacoes,referenciaHz}` e inclui a principal em representacoes. N10 retorna outras grafias, excluindo o ID inicial. Em N11, a cifra é mantida nas outras oitavas. A oitava é escrita: C4/B#3 têm MIDI 60; Cb4 tem MIDI 59.

N14 faz deslocamento cromático e fornece principal/representações; não escolhe escrita intervalar. Para aplicar 5J preservando grafia, use I11. N12 devolve alturas vizinhas abaixo/acima, até quantidade 1–127, com flags de limite; não cria notas fora da extensão.

N15 recebe hz medido e retorna midiReal, midiMaisProximo, notaPrincipal, enarmonias, hzDaNota, desvioHz/desvioCents e referência. É aproximação sonora, sem inferência da grafia pretendida. Desempate escolhe a altura superior; diferenças até 1e-12 MIDI do meio semitom são tratadas como empate numérico. Não replique Math.round(midiReal) para substituir o resultado do servidor.

Guarde Hz com a precisão recebida. Arredonde somente para exibição; toque a frequência devolvida. Ao mudar referência, consulte novamente e atualize Hz, preservando a seleção por ID. Chaves de cache devem incluir referenciaHz nas operações que a recebem.

## Intervalos: consulta, aplicação e comparação

IntervaloDto: `{id,nome,simbolo,semitons,grau}`. Grau é número intervalar; semitons isolados não identificam qualidade. 4A/5d têm seis semitons; 2M/2m são diferentes.

```js
const par = await maestro("/intervalos/9/aplicar", {
  query: { notaId: 66, direcaoId: 1, referenciaHz: 442 }, // F#4 + 5J → C#5
});
const comparacao = await maestro("/intervalos/comparar", {
  query: { notaInicialId: par.notaInicial.id, notaFinalId: par.notaResultante.id },
});
```

I10 retorna notas, diferenças MIDI/diatônica, semitons, grau, classificacao, estado, intervalo e candidatosSonoros. `classificacao.direcao` é objeto ou null quando não há deslocamento sonoro. `classificacao.extensao` é o catálogo simples/composto.

- `catalogado`: intervalo contém a referência identificada.
- `naoCatalogado`: HTTP 200 e intervalo=null; mostre os dados calculados, sem inventar nome/ID. Exemplo: Eb4→E4, grau 1/semitons 1.
- `grafiaNaoSuportada`: dimensões sonora e escrita não permitem identificação suportada; não force qualidade.

I11 retorna `{notaInicial,notaResultante,intervalo,classificacao,direcaoSolicitada,referenciaHz}`. Direção de construção 1/2 é obrigatória salvo em 1J, inclusive em 2d. Direção acústica é null para 2d. Resultado fora da faixa ou exigindo acidente triplo gera 422 com detalhes calculados.

I12 aceita somente simples. I13 conserva 8J e informa oitavasRetiradas. I14 exige oitavasAdicionais inteiro >=0 e informa oitavasAdicionais; uma expansão além do catálogo é 200 com intervaloResultado=null e estado=naoCatalogado. `ExtensaoDto.quantidade` 0/1 não é a contagem de oitavas dessa transformação.

## Escalas: formas, fórmula e geração

Use escalaId para a identidade conceitual e formaId para a variante. A menor melódica clássica é escala 4, formas 4 (ascendente) e 5 (descendente), na carga inicial. Popular seletores pelos dados de T03/E01/E04 evita depender desses exemplos fixos.

E01/E04 filtram formas por interseção antes do agrupamento. Direção inclui formas gerais com direcaoId=null. Nome da escala admite busca parcial sem distinção de caixa. E06/E07 preservam Ordem e os IDs intervalares. Posição 4 da pentatônica maior corresponde a 5J, não a grau 4.

E08 retorna fórmula com intervalos, cardinalidade, semitonsAcumulados, semitonsConsecutivos e formulaTextual. O ciclo soma 12 mesmo sem tônica repetida na estrutura. E09 retorna `{quantidade,termo}`; termo pode ser null. Classificações são listas de vínculos existentes, não categorias exclusivas inferidas.

```js
const escala = await maestro("/escalas/1/gerar", {
  query: { tonicaId: 66, direcaoId: 1, referenciaHz: 442, incluirFechamento: true },
});
// F#4, G#4, A#4, B4, C#5, D#5, E#5, F#5
```

E11/E12 exigem tonicaId; incluirFechamento é true por padrão. Forma geral usa ascendente por padrão. E11 da menor melódica exige direção; E12 usa a direção da forma específica e rejeita uma direção explícita incompatível com 400.

EscalaMaterializadaDto contém escalaId, nomeEscala, escalaFormaId, direcao, tonica, referenciaHz, cardinalidade, cardinalidadeTermo, classificacoes, formula, incluirFechamento e notas. Cada elemento de notas contém:

| Campo | Uso no front |
|---|---|
| ordem | Ordem de execução a partir de 1. |
| ordemEstrutura | Posição do padrão persistido; null no fechamento. |
| nota | NotaDto completo para seleção, apresentação e áudio. |
| intervaloEstrutura | Referência estrutural; null no fechamento. |
| semitonsEstrutura | Acumulado do padrão abstrato; null no fechamento. |
| semitonsDaTonica | Deslocamento MIDI assinado da primeira nota executada. |
| semitonsDaNotaAnterior | Distância absoluta; null no primeiro elemento. |
| isFechamento | Repetição calculada da tônica. |

Na descida, a tônica selecionada é a primeira nota, sem subir uma oitava automaticamente. Ordem estrutural e execução diferem; execute o array recebido. Cardinalidade não inclui fechamento. HTTP 422 não contém escala parcial; mostre mensagem/detalhes.ordem. Não substitua E# por F, nem procure uma tônica alternativa automaticamente.

## Pertencimento e comparação de escalas

```js
const pertence = await maestro("/escalas/formas/1/pertence", {
  query: { tonicaId: 60, notaId: 55 }, // G3 pertence à escala de C4
});
const conjuntos = await maestro("/escalas/comparar", {
  body: { formaAId: 1, formaBId: 2, tonicaAId: 60, tonicaBId: 69 },
});
```

E13/E14 exigem tonicaId e notaId e comparam independentemente da oitava física. Retornam pertenceSonoramente e pertenceNaEscrita (booleano ou null), classeRelativa e estado. E13 fornece correspondencia/grafiaEsperada; E14 fornece correspondencias ordenadas. Referência das NotaDto desses retornos é fixa em 440, indicada em referenciaHz; não recebem afinação variável.

Estados: `naoPertence`, `pertenceNaEscrita`, `enarmoniaSonora`, `grafiaNaoRepresentavel`. Null na comparação escrita indica limitação, não false. Ausência sonora é 200 com false e correspondência null/lista vazia. Em F# maior, E# pertence na escrita; F é somente equivalência sonora. E15 reutiliza a fórmula com fechamento do ciclo, sem materialização.

E16 exige formaAId/formaBId. Informe as duas tônicas ou nenhuma. Sem elas, modo=estrutural e comparacaoAbsoluta=null. Com elas, modo=classesSonoras e permanecem os resultados relativos separados dos absolutos.

Use mesmaEstruturaCromatica para sequências de semitons e mesmaEstruturaIntervalar para pares grau/semitons. `semitonsEmComum`/exclusivosA/B são relativos; comparacaoAbsoluta contém classesEmComum, exclusivosA/B, totais e mesmasClassesSonoras. C maior/A menor possuem classes absolutas iguais e estruturas relativas diferentes. IDs conceituais continuam distintos; não apresente isso como inferência de tonalidade, acorde ou função.

## Lotes e erros

Os POSTs de lote preservam ordem e repetições, com máximo de 128 entradas. Listas vazias são válidas.

```js
const loteNotas = await maestro("/notas/lote", {
  body: { ids: [60, 0, 60, 99999], referenciaHz: 442 },
});
// { itens:[{idSolicitado,encontrada,nota}], referenciaHz }

const lotePares = await maestro("/intervalos/comparar-lote", {
  body: { pares: [{ notaInicialId: 60, notaFinalId: 64 }], referenciaHz: 442 },
});
// { itens:[{notaInicialId,notaFinalId,status,codigo,mensagem,resultado}], referenciaHz }
```

No lote de notas, encontrada=false e nota=null indicam ausência. No lote de intervalos, trate status/codigo de cada item mesmo com HTTP 200 global; resultado pode ser null. Par nulo/incompleto gera 400 individual, nota ausente gera 404 individual. Entrada global inválida excedendo limite ou referência inválida retorna 400 global. Falha de infraestrutura não é convertida em ausência de item.

ApiErroDto:

```json
{"status":422,"codigo":"RESULTADO_NAO_REPRESENTAVEL","mensagem":"...","detalhes":{"ordem":["7"]},"correlacaoId":"..."}
```

| HTTP | Tratamento sugerido |
|---|---|
| 400 / PARAMETRO_INVALIDO | Corrigir entradas; detalhes pode mapear campos. |
| 404 / RECURSO_NAO_ENCONTRADO | Atualizar seleção ou informar recurso ausente. |
| 422 / RESULTADO_NAO_REPRESENTAVEL | Exibir limite musical/físico e detalhes, sem corrigir enarmonia automaticamente. |
| 500 / ERRO_INTERNO | Mensagem genérica; guardar correlacaoId para suporte. |

Detalhes pode ser null. Não trate todo HTTP 200 como intervalo catalogado, pertencimento verdadeiro ou lote integralmente bem-sucedido. Erros de rota/proxy/rede podem não conter ApiErroDto; o cliente mínimo prevê esse caso.

## Reprodução sonora no navegador

Use nota.hz, as duas frequências de I10/I11 ou `escala.notas.map(e => e.nota.hz)`. Não é necessário baixar arquivo de áudio. Respeite a ordem recebida; não recalcule a grafia ou a afinação no cliente.

```js
let contextoAtivo;

async function tocarEscala() { // chamar no evento de clique do usuário
  await contextoAtivo?.close();
  const contexto = new AudioContext();
  contextoAtivo = contexto;
  await contexto.resume();
  try {
    const escala = await maestro("/escalas/1/gerar", {
      query: { tonicaId: 66, referenciaHz: 442 },
    });
    if (contextoAtivo !== contexto || contexto.state === "closed") return;
    const duracao = 0.25;
    const inicio = contexto.currentTime + 0.03;
    escala.notas.forEach((elemento, i) => {
      const oscilador = contexto.createOscillator();
      const ganho = contexto.createGain();
      const t = inicio + i * duracao;
      oscilador.frequency.value = elemento.nota.hz;
      ganho.gain.setValueAtTime(0, t);
      ganho.gain.linearRampToValueAtTime(0.08, t + 0.01);
      ganho.gain.setValueAtTime(0.08, t + duracao - 0.01);
      ganho.gain.linearRampToValueAtTime(0, t + duracao);
      oscilador.connect(ganho).connect(contexto.destination);
      oscilador.start(t);
      oscilador.stop(t + duracao);
      oscilador.onended = () => {
        oscilador.disconnect(); ganho.disconnect();
        if (i === escala.notas.length - 1) {
          if (contextoAtivo === contexto) contextoAtivo = undefined;
          if (contexto.state !== "closed") void contexto.close();
        }
      };
    });
  } catch (erro) {
    if (contextoAtivo === contexto) contextoAtivo = undefined;
    if (contexto.state !== "closed") await contexto.close();
    throw erro;
  }
}

async function pararAudio() {
  const contexto = contextoAtivo;
  contextoAtivo = undefined;
  if (contexto && contexto.state !== "closed") await contexto.close();
}
```

Ofereça controles de iniciar/parar e duração/volume no cliente. A validação automatizada usou síntese offline e fluxos HTTP em navegador; um produto real ainda deve integrar seus componentes visuais e tratar permissões de áudio do usuário. Não existe cache de áudio ou timbre no catálogo.

## Organização do estado no cliente

- Carregue T03 uma vez por sessão e mantenha IDs vindos dos catálogos. Atualize esse cache quando a base de referência mudar.
- Separe altura MIDI de identidade escrita, escala de forma e ordem de execução de ordem estrutural.
- Inclua tônica, forma, direção, referência e fechamento na chave de uma geração armazenada em cache.
- Use respostas mais recentes após mudança de seleção. Cancele requisições em trânsito e pare áudio anterior ao iniciar nova execução.
- Em troca de referência, atualize também as enarmonias/painéis que exibem Hz; não altere a escolha do usuário por índice da lista.
- Trate null, false, array vazio e propriedade enarmonias omitida como situações distintas.

## Referência das 65 operações

A tabela abaixo é derivada do OpenAPI validado. Parâmetros no caminho estão entre chaves. A coluna de entrada lista query/corpo; obrigatoriedade semântica e padrões seguem as seções anteriores. Os detalhes de todos os DTOs estão no OpenAPI.

| ID | Método e rota | Entrada | Retorno 200 |
|---|---|---|---|
| C01 | GET /api/v1/catalogos/graus | — | GrauDto[] |
| C02 | GET /api/v1/catalogos/graus/{id} | — | GrauDto |
| C03 | GET /api/v1/catalogos/direcoes-intervalares | — | DirecaoDto[] |
| C04 | GET /api/v1/catalogos/direcoes-intervalares/{id} | — | DirecaoDto |
| C05 | GET /api/v1/catalogos/extensoes-intervalares | — | ExtensaoDto[] |
| C06 | GET /api/v1/catalogos/extensoes-intervalares/{id} | — | ExtensaoDto |
| C07 | GET /api/v1/catalogos/cardinalidades-escalares | — | CardinalidadeDto[] |
| C08 | GET /api/v1/catalogos/cardinalidades-escalares/{id} | — | CardinalidadeDto |
| C09 | GET /api/v1/catalogos/classificacoes-escalares | — | EscalaClassificacaoDto[] |
| C10 | GET /api/v1/catalogos/classificacoes-escalares/{id} | — | EscalaClassificacaoDto |
| E01 | GET /api/v1/escalas | nome, cardinalidade, direcaoId, classificacaoId | EscalaDto[] |
| E02 | GET /api/v1/escalas/{id} | — | EscalaDto |
| E03 | GET /api/v1/escalas/{id}/formas | — | EscalaFormaDto[] |
| E04 | GET /api/v1/escalas/formas | escalaId, cardinalidade, direcaoId, classificacaoId | EscalaFormaDto[] |
| E05 | GET /api/v1/escalas/formas/{formaId} | — | EscalaFormaDto |
| E06 | GET /api/v1/escalas/formas/{formaId}/estrutura | — | EscalaEstruturaDto[] |
| E07 | GET /api/v1/escalas/formas/{formaId}/intervalos | — | IntervaloDto[] |
| E08 | GET /api/v1/escalas/formas/{formaId}/formula | — | EscalaFormulaDto |
| E09 | GET /api/v1/escalas/formas/{formaId}/cardinalidade | — | EscalaCardinalidadeDto |
| E10 | GET /api/v1/escalas/formas/{formaId}/classificacoes | — | EscalaClassificacaoDto[] |
| E11 | GET /api/v1/escalas/{id}/gerar | tonicaId, direcaoId, referenciaHz, incluirFechamento | EscalaMaterializadaDto |
| E12 | GET /api/v1/escalas/formas/{formaId}/gerar | tonicaId, direcaoId, referenciaHz, incluirFechamento | EscalaMaterializadaDto |
| E13 | GET /api/v1/escalas/formas/{formaId}/pertence | tonicaId, notaId | PertencimentoDto |
| E14 | GET /api/v1/escalas/formas/{formaId}/posicao-nota | tonicaId, notaId | PosicaoNotaDto |
| E15 | GET /api/v1/escalas/formas/{formaId}/distancias | — | EscalaFormulaDto |
| E16 | POST /api/v1/escalas/comparar | JSON: objeto | EscalaComparacaoDto |
| I01 | GET /api/v1/intervalos | grau, semitons, simbolo | IntervaloDto[] |
| I02 | GET /api/v1/intervalos/{id} | — | IntervaloDto |
| I03 | GET /api/v1/intervalos/por-simbolo | simbolo | IntervaloDto |
| I04 | GET /api/v1/intervalos/por-semitons/{semitons} | — | IntervaloDto[] |
| I05 | GET /api/v1/intervalos/por-grau/{grau} | — | IntervaloDto[] |
| I06 | GET /api/v1/intervalos/simples | — | IntervaloDto[] |
| I07 | GET /api/v1/intervalos/compostos | — | IntervaloDto[] |
| I08 | GET /api/v1/intervalos/{id}/equivalentes-sonoros | — | IntervaloDto[] |
| I09 | GET /api/v1/intervalos/{id}/classificacao | — | ClassificacaoIntervalarDto |
| I10 | GET /api/v1/intervalos/comparar | notaInicialId, notaFinalId, referenciaHz | IntervaloComparacaoDto |
| I11 | GET /api/v1/intervalos/{id}/aplicar | notaId, direcaoId, referenciaHz | IntervaloAplicacaoDto |
| I12 | GET /api/v1/intervalos/{id}/inversao | — | IntervaloTransformacaoDto |
| I13 | GET /api/v1/intervalos/{id}/reduzir | — | IntervaloTransformacaoDto |
| I14 | GET /api/v1/intervalos/{id}/expandir | oitavasAdicionais | IntervaloTransformacaoDto |
| I15 | POST /api/v1/intervalos/comparar-lote | JSON: objeto | RespostaLoteIntervalosDto |
| N01 | GET /api/v1/notas | nome, cifra, midi, midiInicial, midiFinal, oitava, somentePrincipais, somenteNaturais, acidente, referenciaHz | RespostaListaNotasDto |
| N02 | GET /api/v1/notas/{id} | referenciaHz | RespostaNotaDto |
| N03 | GET /api/v1/notas/por-cifra | cifra, oitava, referenciaHz | RespostaListaNotasDto |
| N04 | GET /api/v1/notas/por-nome | nome, oitava, referenciaHz | RespostaListaNotasDto |
| N05 | GET /api/v1/notas/midi/{midi} | referenciaHz | NotasPorMidiDto |
| N06 | GET /api/v1/notas/midi/{midi}/principal | referenciaHz | RespostaNotaDto |
| N07 | GET /api/v1/notas/oitava/{oitava} | referenciaHz | RespostaListaNotasDto |
| N08 | GET /api/v1/notas/principais | midiInicial, midiFinal, referenciaHz | RespostaListaNotasDto |
| N09 | GET /api/v1/notas/enarmonicas | midiInicial, midiFinal, referenciaHz | RespostaListaNotasDto |
| N10 | GET /api/v1/notas/{id}/enarmonias | referenciaHz | RespostaListaNotasDto |
| N11 | GET /api/v1/notas/{id}/outras-oitavas | referenciaHz | RespostaListaNotasDto |
| N12 | GET /api/v1/notas/{id}/vizinhas | quantidade, referenciaHz | NotasVizinhasDto |
| N13 | GET /api/v1/notas/{id}/frequencia | referenciaHz | FrequenciaDto |
| N14 | GET /api/v1/notas/{id}/deslocamento | semitons, referenciaHz | DeslocamentoCromaticoDto |
| N15 | GET /api/v1/notas/por-frequencia | hz, referenciaHz | NotaPorFrequenciaDto |
| N16 | GET /api/v1/notas/classes-sonoras | — | ClasseSonoraDto[] |
| N17 | GET /api/v1/notas/oitavas | — | ['integer', 'string'][] |
| N18 | GET /api/v1/notas/comparar | notaInicialId, notaFinalId, referenciaHz | NotaComparacaoDto |
| N19 | POST /api/v1/notas/lote | JSON: objeto | RespostaLoteNotasDto |
| T01 | GET /api/v1/teoria-musical/resumo | — | ResumoTeoriaDto |
| T02 | GET /api/v1/teoria-musical/catalogos | — | CatalogosTeoriaDto |
| T03 | GET /api/v1/teoria-musical/inicializacao | — | InicializacaoTeoriaDto |
| T04 | GET /api/v1/teoria-musical/teclado | midiInicial, midiFinal, referenciaHz, incluirEnarmonias | TecladoDto |
| T05 | GET /api/v1/teoria-musical/mapa-cromatico | — | ClasseSonoraDto[] |
