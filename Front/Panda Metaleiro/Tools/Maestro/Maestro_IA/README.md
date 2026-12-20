# Maestro IA — Configuração e laboratório CPU

Refatoração do analisador musical Python enviado. Os cinco motores continuam independentes, executados sequencialmente em CPU. O notebook contém seletores e uma árvore de edição gerada a partir do JSON Schema. O arquivo de configuração é a fonte central de valores; a CLI e o notebook compartilham o mesmo resolvedor.

## Arquivos

| Arquivo | Responsabilidade |
|---|---|
| config.json | Defaults, perfis, instrumentos, presets por motor, seleção e últimas sobrescritas. |
| config.schema.json | JSON Schema Draft 2020-12. Tipagem, valores fixos, enums, limites, nulabilidade, descrição e defaults. |
| maestro_ia.py | Script executável e módulo importável: validação, resolução de configurações, CLI, análise e serialização. |
| Maestro_IA.ipynb | Notebook interativo de seleção, edição, novos blocos, validação, health, processamento e leitura de resultados. |
| requirements-config.txt | Dependências adicionais da configuração e do notebook, sem modificar sua instalação de modelos. |
| test_maestro_ia.py | Testes estruturais e de processamento determinístico, sem pesos nem inferência real. |

## Uso inicial

Execute no ambiente em que já existem os motores (no seu cenário, WSL CPU). Instale as dependências complementares apenas se faltarem:

    python -m pip install -r requirements-config.txt

O ambiente de análise original precisa de SwiftF0 (swift_f0), PESTO (pesto), PyTorch, NumPy, SoundFile, SciPy, opcionalmente soxr, librosa, PyYAML, Basic Pitch e o runtime do modelo escolhido. Chordino exige sonic-annotator e os plugins Vamp NNLS Chroma. BTC exige seu repositório local, YAML e checkpoint. Não foi fornecido um lockfile com versões exatas; não há instalação automática dos pesos. Preserve o ambiente que já funciona.

Os paths de BTC e Chordino foram preservados do Python recebido. O arquivo WAV de entrada padrão é null.

### CLI

    python maestro_ia.py --dry-run
    python maestro_ia.py --mode health
    python maestro_ia.py --wav "/mnt/d/Musicas/musica.wav"
    python maestro_ia.py --profile classical --instruments piano,violin --wav "/mnt/d/Musicas/musica.wav"
    python maestro_ia.py --profile maximum_detail --engines chordino,btc --engine-preset btc=large_170 --wav "/mnt/d/Musicas/musica.wav"
    python maestro_ia.py --profile piano --engine-preset basic_pitch=sensitive --set 'postprocessing.chords.minDurationSeconds=0.08' --wav "/mnt/d/Musicas/musica.wav"
    python maestro_ia.py --config config.custom.json --dry-run

Para o backend que envia bytes WAV via stdin, mantenha o binário sem argumentos --wav e sem input.wavPath:

    python maestro_ia.py --profile maximum_detail < musica.wav > resultado.json

A CLI mantém aliases para os parâmetros --btc-repo, --btc-checkpoint, --sonic-annotator, --vamp-path, --engines e --config-json antigos. No novo contrato de configuração, o motor chama-se basicPitch; o alias basic_pitch é reconhecido pela CLI e preservado no resultado.

Para sobrescrever parcialmente:

    python maestro_ia.py --config-json '{"pitch":{"fallbackConfidence":0.6},"engines":{"pesto":{"minConfidence":null}}}' --dry-run

O valor de --set é JSON (por exemplo, números, false, null, strings entre aspas). Não passe booleanos como strings. Chaves desconhecidas são rejeitadas. O schema de configuração é 2.0; o contrato de saída continua 1.0, com estatísticas de pitch adicionadas.

### Notebook

Abra Maestro_IA.ipynb na pasta extraída, no kernel da instalação original. Execute a célula 1; na célula 2 escolha as opções e aplique a seleção. A árvore gerada permite editar os parâmetros segundo seus tipos. A célula 3 cria novos blocos reutilizáveis e salva uma configuração personalizada. As células 4–6 verificam disponibilidade, executam e consultam resultados. O caminho local do WAV evita cópia pela interface do navegador; a CLI continua suportando stdin.

O notebook chama o script usando sys.executable em um subprocesso e salva stdout e stderr separados em results/. Isso evita carregar todos os resultados em uma saída de célula. Não há indicador percentual real porque os motores não compartilham uma API de progresso.

## Precedência

1. defaults: configuração completa.
2. profiles[seleção].overrides: perfil global parcial.
3. enginePresets[motor][seleção].overrides: apenas a seção do motor escolhido.
4. instruments: envelope de frequências de interesse.
5. instruments[...].overrides: patches explícitos; conflito entre instrumentos rejeitado.
6. overrides: patches finais persistidos no documento.
7. --config-json, opções CLI e --set: patches finais de execução, nessa ordem.

Os objetos são mesclados recursivamente; listas e mapas de argumentos nativos (constructorArguments, predictArguments) são substituídos por inteiro. Null é um valor explícito, não ausência de chave. Um perfil novo pode fornecer somente o que pretende mudar. O perfil global não duplica todos os defaults por necessidade.

### Instrumentos

Há uma distinção central: as faixas selecionadas não identificam nem separam fontes de uma gravação. Ao selecionar múltiplos instrumentos, calcula-se o menor mínimo e maior máximo (envelope), intersectando com as faixas configuradas de pitch e Basic Pitch. Pode haver frequências pertencentes a outros instrumentos dentro desse envelope. A opção all, exclusiva, não restringe a faixa. Ao final, ainda se pode sobrescrever as faixas explicitamente. As faixas de instrumentos são aproximações de estudo para registros sonoros e não limites musicais absolutos.

Os filtros de frequência só afetam F0 e Basic Pitch; Chordino/BTC não recebem uma lista de instrumentos. SwiftF0 e PESTO não são transcritores polifônicos. Notas Basic Pitch não carregam identidade de instrumento. Para separar guitarra, baixo, piano etc. é necessário um estágio de separação/classificação de fontes, fora da arquitetura recebida.

### Criar novos blocos manualmente

Exemplo para adicionar um perfil em profiles (não substitua o documento inteiro):

    "meu_perfil": {
      "description": "Experimento de acordes rápidos e notas suaves",
      "overrides": {
        "postprocessing": {"chords": {"minDurationSeconds": 0.04}},
        "engines": {"basicPitch": {"onsetThreshold": 0.48, "minNoteLengthMs": 55}}
      }
    }

Depois selecione selection.profile = "meu_perfil" ou --profile meu_perfil.

Exemplo para adicionar em enginePresets.pesto:

    "meu_pesto": {
      "description": "Estudo de confiança",
      "overrides": {"minConfidence": 0.65, "timestampUnit": "ms"}
    }

Escolha apenas a unidade que verificou na versão instalada.

Exemplo para adicionar em instruments:

    "meu_instrumento": {
      "description": "Faixa medida do instrumento",
      "rangeHz": {"min": 80, "max": 1200},
      "overrides": {"engines": {"swiftf0": {"minConfidence": 0.6}}}
    }

Faixas e patches incompatíveis são rejeitados na resolução, não resolvidos pela ordem de seleção.

## Default de máxima informação

| Campo | Valor | Motivo |
|---|---|---|
| Duração máxima | 600 s | Limite validado no metadado do WAV antes da inferência. |
| Entrada | 1 GiB, 192 kHz, 2 canais | 600 s × 192000 × 2 × 4 = 921.600.000 bytes de PCM/float 32 bits, além do cabeçalho. |
| Motores | 5, sequenciais | Comparação independente; evita concorrência entre runtimes. |
| Threads | null | Configuração nativa de cada runtime; opção CPU explícita para OMP/MKL/PyTorch. |
| F0 | 20–5000 Hz | Faixa ampla de interesse; capacidade real depende dos modelos. |
| Passa-altas | false | Preserva graves. Pode habilitar para ruído/rumble, com corte de 25 Hz inicial. |
| SwiftF0 | 16 kHz e confiança 0,5 | Taxa vinculada ao modelo; limiar inicial não é garantia de precisão. |
| PESTO | confiança 0,5, passo nativo | Não pressupõe suporte a passos menores. Presets de 5/10 ms são experimentais. |
| Blocos F0 | núcleo 45 s, contexto 2 s por lado | Reduz RAM de pitch; recortes conservam offsets absolutos. |
| Limite frames F0 | null | Exporta todos os frames válidos, sem redução a 250. |
| Chordino | simplechord, timeout de análise null | Rótulos harmônicos, sem corte artificial por tempo de processamento. |
| BTC | vocabulário auto, parâmetros YAML null | Preserva representação esperada pelo checkpoint treinado. |
| Basic Pitch | onset 0,55; frame 0,30; nota 60 ms; melodia true | Ponto de partida experimental que preserva eventos suaves/curtos, com risco de falsos positivos. |
| Duração de acordes | 0 s | Preserva acordes positivos; permite ajustar filtro depois de unir rótulos contíguos. |
| Limite de notas | null | Não corta transcrição no meio da música para limitar JSON. |
| Precisão da saída | 6 casas para tempo; 3 Hz; 5 confiança/amplitude | Reduz arredondamento de serialização, não aumenta a resolução dos modelos. |

**Não existe um default universal de máxima precisão.** As configurações acima privilegiam disponibilidade de informação e evitam cortes arbitrários. Para comparar acurácia, use músicas anotadas e avalie falsos positivos, falsos negativos, duração, erro de onset e mudanças de acorde. Os presets strict/sensitive são referências experimentais, não modelos separados.

### Cuidados para 10 minutos
- O suporte ao limite ocorre pelo controle de duração, bytes, taxa e canais. Não equivale à garantia de que toda combinação de motores e WAV de 192 kHz executará sem consumo elevado de RAM.
- SwiftF0 e PESTO usam blocos de pitch com sobreposição. Esse particionamento pode produzir pequenas diferenças em bordas; teste com chunking desativado como referência, se houver RAM.
- Chordino, BTC e Basic Pitch recebem o WAV completo. BTC conserva o particionamento interno original do YAML. Preservar contexto é preferível a recortar indiscriminadamente esses motores.
- A duração global e os timeouts estão em segundos. Basic Pitch usa duração mínima de nota em milissegundos. Os campos com Hz, Samples e Frames são unidades distintas.
- Chordino chordnotes mantém o layout CSV da implementação recebida. Se a versão instalada alterar colunas, a interpretação deve ser adaptada e comparada com o plugin. Use simplechord como baseline.
- BTC: alterar YAML, nBins, hopLength, sampleRate ou framesPerBlock pode invalidar o treinamento mesmo que o código execute; null é o default correto. O vocabulário deve combinar com os pesos.
- Valores de confiança de modelos diferentes não são probabilidades calibradas entre si. Limiares iguais não garantem confiabilidade igual.
- O decoder filtra estimativas inválidas/fora de faixa e de baixa confiança. Todos os frames válidos significam exatamente isso, não exportação integral dos tensores brutos do modelo.

## Mapeamento das configurações do código recebido

| Constante original | Caminho novo |
|---|---|
| MAXIMUM_INPUT_BYTES | input.maxBytes |
| VERSAO_ESQUEMA_JSON | output.schemaVersion (fixo) |
| MODO_PADRAO | execution.mode |
| MOTORES_EXPLICITOS_PADRAO | execution.engines |
| CAMINHO_WAV_PADRAO | input.wavPath |
| MOTORES_POR_MODO | execution.enginesByMode |
| CAMINHO_REPOSITORIO_BTC | engines.btc.repositoryPath |
| CAMINHO_CHECKPOINT_BTC | engines.btc.checkpointPath |
| CAMINHO_SONIC_ANNOTATOR | engines.chordino.executable |
| CAMINHO_PLUGINS_VAMP | engines.chordino.vampPath |
| ATIVAR_FILTRO_PASSA_ALTAS | preprocessing.pitchMono.highpass.enabled |
| FREQUENCIA_CORTE_PASSA_ALTAS_HZ | preprocessing.pitchMono.highpass.cutoffHz |
| ORDEM_FILTRO_PASSA_ALTAS | preprocessing.pitchMono.highpass.order |
| MINIMO_AMOSTRAS_PARA_FILTRAGEM | preprocessing.pitchMono.highpass.minimumSamples |
| FATOR_MINIMO_TAXA_AMOSTRAGEM_PARA_FILTRO | preprocessing.pitchMono.highpass.minimumSampleRateFactor |
| FREQUENCIA_MINIMA_PITCH_HZ | pitch.minHz |
| FREQUENCIA_MAXIMA_PITCH_HZ | pitch.maxHz |
| CONFIANCA_MINIMA_PITCH_PADRAO | pitch.fallbackConfidence |
| LIMITE_FRAMES_PITCH_JSON | output.maxPitchFramesPerEngine |
| TAXA_AMOSTRAGEM_SWIFTF0_HZ | engines.swiftf0.sampleRateHz (fixo) |
| CONFIANCA_MINIMA_SWIFTF0 | engines.swiftf0.minConfidence |
| PARAMETROS_ADICIONAIS_SWIFTF0 | engines.swiftf0.constructorArguments |
| CONFIANCA_MINIMA_PESTO | engines.pesto.minConfidence |
| UNIDADE_TEMPO_PESTO | engines.pesto.timestampUnit |
| FATOR_DETECCAO_TEMPO_PESTO_EM_MS | engines.pesto.timestampAutoFactor |
| PARAMETROS_ADICIONAIS_PESTO | engines.pesto.stepSizeMs e predictArguments |
| IDENTIFICADOR_PLUGIN_CHORDINO | engines.chordino.pluginId |
| IDENTIFICADOR_SAIDA_CHORDINO | engines.chordino.outputId |
| TEMPO_LIMITE_HEALTH_CHORDINO_S | engines.chordino.healthTimeoutSeconds |
| TEMPO_LIMITE_ANALISE_CHORDINO_S | engines.chordino.analysisTimeoutSeconds |
| ROTULO_SEM_ACORDE | postprocessing.chords.noChordLabel |
| UNIFICAR_ACORDES_CONSECUTIVOS | postprocessing.chords.mergeConsecutive |
| ARQUIVO_CONFIGURACAO_BTC | engines.btc.yamlFilename |
| VOCABULARIO_BTC | engines.btc.vocabulary |
| MARCADOR_CHECKPOINT_VOCABULARIO_AMPLIADO | engines.btc.largeVocabularyMarker |
| QUANTIDADE_ACORDES_BTC_AMPLIADO | engines.btc.largeVocabularyClasses (fixo) |
| QUANTIDADE_ACORDES_BTC_REDUZIDO | engines.btc.smallVocabularyClasses (fixo) |
| DISPOSITIVO_BTC | engines.btc.device (fixo CPU) |
| EPSILON_LOGARITMO_CQT_BTC | engines.btc.cqtLogEpsilon |
| VALOR_PREENCHIMENTO_FRAMES_BTC | engines.btc.paddingValue |
| TOLERANCIA_FINAL_BTC_EM_FRAMES | engines.btc.endToleranceFrames |
| TAXA_AMOSTRAGEM_BTC_HZ | engines.btc.yamlOverrides.sampleRateHz |
| SALTO_CQT_BTC_AMOSTRAS | engines.btc.yamlOverrides.hopLengthSamples |
| BANDAS_CQT_BTC_POR_OITAVA | engines.btc.yamlOverrides.binsPerOctave |
| QUANTIDADE_BANDAS_CQT_BTC | engines.btc.yamlOverrides.nBins |
| QUANTIDADE_FRAMES_POR_BLOCO_BTC | engines.btc.yamlOverrides.framesPerBlock |
| CAMINHO_MODELO_BASIC_PITCH | engines.basicPitch.modelPath |
| PREFERIR_MODELO_ONNX_BASIC_PITCH | engines.basicPitch.preferOnnx |
| PARAMETROS_ADICIONAIS_BASIC_PITCH | engines.basicPitch: onsetThreshold, frameThreshold, minNoteLengthMs, melodiaTrick, minFrequencyHz, maxFrequencyHz, multiplePitchBends, predictArguments |
| LIMITE_NOTAS_BASIC_PITCH_JSON | output.maxBasicPitchNotes |
| NOMES_NOTAS_MIDI | output.midiNoteNames |
| CASAS_DECIMAIS_TEMPO_PITCH | output.decimals.pitchTime |
| CASAS_DECIMAIS_FREQUENCIA_HZ | output.decimals.frequencyHz |
| CASAS_DECIMAIS_CONFIANCA | output.decimals.confidence |
| CASAS_DECIMAIS_TEMPO_SEGMENTOS | output.decimals.segmentTime |
| CASAS_DECIMAIS_AMPLITUDE_NOTAS | output.decimals.noteAmplitude |
| CASAS_DECIMAIS_DURACAO_AUDIO | output.decimals.audioDuration |
| CASAS_DECIMAIS_LATENCIA_MS | output.decimals.latencyMs |
| TRUSTED_LEGACY_BTC_SHA256 | Invariante de segurança Python, deliberadamente não editável. |

Novas configurações cobrem o antigo end <= start + 1, limite de duração, formato/taxa/canais de entrada, buffer stdin, diretório temporário, resampling, estratégia de mono, processamento em blocos, precisão de agrupamento Chordino, clipping, CPU threads e tolerância a falhas. Constantes estruturais como faixa MIDI 0–127, fator de conversão ms→s, weights_only e dtype float32 permanecem no código. Não são controles de qualidade.

## Validação

    python -m unittest -v test_maestro_ia.py

A suíte testa as configurações, precedência, ranges, erros, status parcial e segmentos com dados sintéticos. A inferência real e a interação com widgets não foram executadas no ambiente de geração, que não possui os modelos, o plugin ou ipywidgets. A validade musical e o consumo de RAM/tempo precisam ser medidos localmente com suas versões e áudios. Não interprete os testes como benchmark de acurácia.
