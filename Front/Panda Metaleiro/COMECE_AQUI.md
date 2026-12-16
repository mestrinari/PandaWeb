# Panda Metaleiro · Etapa 5

Esta entrega contém o código completo, a versão estática do Site, o build local pronto para ser servido, testes e evidências.

- `fonte-app/README.md` contém instalação, contrato da API, manutenção e reversão.
- `fonte-app/servico-transcricao/` contém o servidor local e seus testes.
- `build-local/` é o front-end compilado com transcrição habilitada.
- `dist/etapa-5-entrega.html` apresenta o relatório publicado. `dist/evidencias/etapa-5/` reúne os relatórios brutos em texto e JSON.
- `fixtures/fala-sintetica.wav` é a entrada de teste utilizada. Ela foi sintetizada com Piper e voz pt_BR-faber-medium. Nenhuma captura de microfone ou arquivo pessoal integra esta entrega.

## Usar o build local

Instale o Python 3.12, crie e ative um ambiente virtual. A partir da raiz deste ZIP extraído, execute:

```sh
python -m pip install -r fonte-app/servico-transcricao/requirements.txt
hf download Systran/faster-whisper-tiny config.json model.bin tokenizer.json vocabulary.txt --revision d90ca5fe260221311c53c58e660288d3deb8d356 --local-dir modelos/tiny
python fonte-app/servico-transcricao/servidor.py --modelo modelos/tiny --dist build-local --porta 8787 --threads 4
```

Abra http://127.0.0.1:8787 no navegador. No Pet AI, importe o WAV de teste e siga os botões para verificar a conexão, confirmar o envio e aplicar o resultado. Os pesos do modelo são uma dependência de instalação.

Com o servidor rodando, a prova por HTTP pode ser repetida em outro terminal:

```sh
python fonte-app/qa/transcricao-real.py fixtures/fala-sintetica.wav --porta 8787 --saida ensaio-local.json
```

## Escopo da validação

O serviço local foi validado de ponta a ponta em Chrome e Firefox nas três configurações de janela. O Edge não iniciou no ambiente de testes. A variante hospedada tem transcrição desativada enquanto não houver serviço remoto autorizado. A amostra sintética verifica o fluxo e termos esperados, e não mede qualidade geral de reconhecimento.

Revisão do projeto `100fd032dca4f6a3d59ff888ee79dd65998c741c`. SHA-256 do WAV `d54b66712bab1f54c8c70fc67dcfd879b8604fe3896d21152470d7df81afc189`.
