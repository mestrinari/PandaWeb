import { useEffect, useRef, useState } from "react"

import { type ServicoTranscricao, terminal } from "../../../api/transcricao/contrato"
import { bytesTranscricao } from "../../../audio/navegador/wav-transcricao"
import type { Take } from "../../../audio/sessao/SessaoAudio"
import { Button } from "../../../compartilhado/ui"
import { cabe, type useTranscricao } from "./useTranscricao"

const estados = {
  enfileirado: "Na fila",
  processando: "Processando",
  concluido: "Transcrição concluída",
  falhou: "A transcrição falhou",
  cancelado: "Job cancelado pelo serviço",
}

export function PainelTranscricao({
  servico,
  take,
  transcricao: t,
  aplicar,
  editorPreenchido,
}: {
  servico: ServicoTranscricao | null
  take: Take | null
  transcricao: ReturnType<typeof useTranscricao>
  aplicar(texto: string, jobId: string): void
  editorPreenchido: boolean
}) {
  const [consentimento, consentir] = useState<number>()
  const [substituir, confirmarSubstituicao] = useState<string>()
  const [abandonar, confirmarAbandono] = useState<string>()
  const erro = useRef<HTMLParagraphElement>(null)
  const { job, tentativa, capacidade } = t
  const erroAtual = t.erro
  useEffect(() => {
    if (erroAtual) erro.current?.focus()
  }, [erroAtual])

  if (!servico)
    return (
      <section className="panel">
        <div className="panel-heading">
          <h2>Serviço de transcrição</h2>
        </div>
        <p>Serviço indisponível nesta versão. Você pode usar o editor e o áudio local.</p>
      </section>
    )

  const limite = take && capacidade && !cabe(take, capacidade)
  const vinculado = Boolean(take && tentativa?.take.id === take.id)
  const inativo = Boolean(t.operacao || t.bloqueada)
  return (
    <section className="panel">
      <div className="panel-heading">
        <h2>Serviço de transcrição</h2>
      </div>
      <p>
        Destino <strong>{servico.destino}</strong>
      </p>
      <Button
        onClick={t.verificar}
        disabled={t.verificando || inativo}
      >
        {t.verificando
          ? "Verificando…"
          : capacidade
            ? "Verificar conexão novamente"
            : "Verificar conexão"}
      </Button>
      {capacidade && (
        <p>
          {capacidade.nome} · até {capacidade.maxSegundos} s · WAV mono a 16 kHz
        </p>
      )}
      {t.erro && (
        <p
          role="alert"
          tabIndex={-1}
          ref={erro}
        >
          {t.erro.message}
        </p>
      )}
      {t.bloqueada && (
        <p role="status">Aguarde o intervalo informado pelo serviço antes de uma nova tentativa.</p>
      )}
      {limite && <p>O take excede o limite anunciado. Importe ou grave um trecho menor.</p>}
      {!tentativa &&
        take &&
        capacidade &&
        !limite &&
        (consentimento === take.id ? (
          <div
            role="group"
            aria-label="Confirmar envio do áudio"
          >
            <p>
              Será enviado somente este take de{" "}
              {take.origem === "arquivo" ? "arquivo" : "microfone"}, com {take.duracao.toFixed(2)} s
              e {bytesTranscricao(take.duracao).toLocaleString("pt-BR")} bytes. O serviço usará o
              WAV para gerar texto.
            </p>
            <Button
              kind="primary"
              disabled={inativo}
              onClick={() => {
                consentir(undefined)
                void t.enviar()
              }}
            >
              Confirmar e enviar áudio
            </Button>
            <Button
              kind="ghost"
              onClick={() => consentir(undefined)}
            >
              Voltar sem enviar
            </Button>
          </div>
        ) : (
          <Button
            kind="primary"
            disabled={inativo}
            onClick={() => consentir(take.id)}
          >
            Preparar envio
          </Button>
        ))}
      {capacidade && !take && !tentativa && <p>Grave ou importe um take para preparar o envio.</p>}
      {t.operacao === "enviar" && (
        <div>
          <p role="status">Preparando ou enviando o áudio…</p>
          <Button onClick={t.pararConsulta}>Interromper no navegador</Button>
        </div>
      )}
      {tentativa && (
        <div>
          <p>
            Take enviado ou em verificação.{" "}
            {vinculado ? "Take atual." : "Take anterior. O resultado permanece associado a ele."}
          </p>
          {job && (
            <p role="status">
              {estados[job.estado]}
              {t.cancelamento && !terminal(job) ? " · cancelamento solicitado" : ""}
            </p>
          )}
          {job?.estado === "processando" && job.progresso !== undefined && (
            <progress
              aria-label="Progresso da transcrição"
              value={job.progresso}
              max={1}
            />
          )}
          {!job && !t.operacao && tentativa.ambigua && (
            <p role="status">
              O envio pode ter chegado. Consulte a tentativa para recuperar seu estado.
            </p>
          )}
          {job?.estado === "falhou" && (
            <p>
              {job.motivo === "prazo"
                ? "O serviço excedeu o prazo de processamento."
                : "O motor encontrou um erro."}{" "}
              Inicie uma nova tentativa quando estiver disponível.
            </p>
          )}
          {job?.estado === "concluido" &&
            (job.texto ? (
              <>
                <details>
                  <summary>Prévia do resultado</summary>
                  <p>{job.texto}</p>
                </details>
                {vinculado &&
                  (substituir === job.id ? (
                    <Button
                      kind="primary"
                      onClick={() => {
                        aplicar(job.texto, job.id)
                        confirmarSubstituicao(undefined)
                      }}
                    >
                      Confirmar substituição do texto
                    </Button>
                  ) : (
                    <Button
                      kind="primary"
                      onClick={() => {
                        if (editorPreenchido) confirmarSubstituicao(job.id)
                        else aplicar(job.texto, job.id)
                      }}
                    >
                      Usar resultado no editor
                    </Button>
                  ))}
              </>
            ) : (
              <p>O motor não identificou fala no take.</p>
            ))}
          {!terminal(job) && (
            <div className="button-row">
              {(t.pausada || t.erro || !job) && (
                <Button
                  disabled={inativo}
                  onClick={t.recuperar}
                >
                  Consultar tentativa
                </Button>
              )}
              {job && !t.pausada && <Button onClick={t.pararConsulta}>Pausar consulta</Button>}
              {job && capacidade?.cancelar && !t.cancelamento && (
                <Button
                  disabled={inativo}
                  onClick={t.cancelar}
                >
                  Solicitar cancelamento
                </Button>
              )}
            </div>
          )}
          {terminal(job) ? (
            <Button onClick={t.reiniciar}>Preparar outra tentativa</Button>
          ) : abandonar === tentativa.id ? (
            <Button
              disabled={Boolean(t.operacao)}
              onClick={() => {
                t.reiniciar()
                confirmarAbandono(undefined)
              }}
            >
              Confirmar abandono da consulta
            </Button>
          ) : (
            <Button
              kind="ghost"
              disabled={Boolean(t.operacao)}
              onClick={() => confirmarAbandono(tentativa.id)}
            >
              Abandonar consulta no navegador
            </Button>
          )}
          {abandonar === tentativa.id && !terminal(job) && (
            <p>O serviço pode continuar processando o áudio.</p>
          )}
        </div>
      )}
    </section>
  )
}
