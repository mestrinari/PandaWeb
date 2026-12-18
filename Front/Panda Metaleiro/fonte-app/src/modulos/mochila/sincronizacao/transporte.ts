import { type SessaoAnotacoes, particaoSessao } from "../anotacoes/contratos"
import { consultarEstudo, invalidarEstudo, trocarContaConsultas } from "../integracao/consultas"
import { httpEstudoGerado } from "../integracao/httpGerado"
import {
  type EnvioDuravel,
  type OperacaoLocal,
  chaveLocal,
  confirmar,
  guardar,
  limparCache,
  registro,
  registros,
  remover,
  salvar,
} from "./banco"

export class SalvoLocalmente extends Error {
  constructor() {
    super("Salvo localmente. Aguardando confirmação; consulte a fila de sincronização.")
  }
}
let contaAtual: string | null | undefined
export function definirContaSincronizacao(sessao: SessaoAnotacoes | null) {
  trocarContaConsultas(sessao)
  contaAtual = sessao ? particaoSessao(sessao) : null
  window.dispatchEvent(new Event("maestro-conta"))
}
const conferir = (s: SessaoAnotacoes, signal: AbortSignal) => {
  if (signal.aborted || (contaAtual !== undefined && contaAtual !== particaoSessao(s)))
    throw new DOMException("Conta suspensa", "AbortError")
}
const alterou = () => window.dispatchEvent(new Event("maestro-fila"))
// Evita duplo processamento na aba. Web Locks faz a mesma coordenacao entre abas.
const travas = new Map<string, Promise<unknown>>()
async function trava<T>(p: string, fn: () => Promise<T>): Promise<T> {
  const anterior = travas.get(p) || Promise.resolve()
  const job: Promise<T> = anterior
    .catch(() => {})
    .then(async () => {
      if (typeof navigator.locks?.request === "function")
        return (await navigator.locks.request("maestro-fila:" + p, fn)) as T
      return await fn()
    })
  travas.set(p, job)
  try {
    return await job
  } finally {
    if (travas.get(p) === job) travas.delete(p)
  }
}
const copia = <T>(v: T): T =>
  JSON.parse(
    JSON.stringify(v, (_k, value) => {
      if (typeof value === "number" && !Number.isFinite(value))
        throw new Error("Número inválido na intenção. Confira os campos.")
      return value
    }),
  )
const serializar = (v: unknown): string =>
  JSON.stringify(v, (_k, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, x[k]]),
        )
      : x,
  )
function agregado(e: EnvioDuravel) {
  if (e.metodo === "POST" && !e.rota.includes("/")) return e.rota + "/" + (e.corpo as any).publicId
  return /planos-estudo\/[^/]+\/sessoes$/.test(e.rota)
    ? "sessoes-estudo/" + (e.corpo as any).publicId
    : e.rota.split("/").slice(0, 2).join("/")
}
function rotaEstado(e: EnvioDuravel, id: string) {
  if (e.rota === "usuarios/me") return "usuarios/me"
  return (
    ((e.rota.startsWith("planos-estudo/") && e.rota.endsWith("/sessoes")) ||
    e.rota.startsWith("sessoes-estudo/")
      ? "sessoes-estudo/"
      : e.rota.startsWith("exercicios")
        ? "exercicios/"
        : "planos-estudo/") + id
  )
}
async function http(
  s: SessaoAnotacoes,
  signal: AbortSignal,
  rota: string,
  metodo = "GET",
  corpo?: unknown,
  e?: EnvioDuravel,
) {
  for (let n = 0; n < 2; n++) {
    conferir(s, signal)
    const token = await s.obterToken(n === 1)
    conferir(s, signal)
    const headers: Record<string, string> = { Authorization: "Bearer " + token }
    if (corpo !== undefined) headers["Content-Type"] = "application/json"
    if (e) {
      headers["Idempotency-Key"] = e.chave
      if (e.versao) headers["If-Match"] = '"' + e.versao + '"'
    }
    const local = new AbortController()
    const cancelar = () => local.abort()
    signal.addEventListener("abort", cancelar, { once: true })
    const timer = setTimeout(cancelar, 20000)
    try {
      const r = await httpEstudoGerado(s.ambiente, rota, {
        method: metodo,
        headers,
        signal: local.signal,
        cache: "no-store",
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
      })
      conferir(s, signal)
      if (r.status === 401 && n === 0) continue
      return r
    } finally {
      clearTimeout(timer)
      signal.removeEventListener("abort", cancelar)
    }
  }
  throw new Error("Autenticação não confirmada.")
}
async function consultar(s: SessaoAnotacoes, signal: AbortSignal, rota: string) {
  const p = particaoSessao(s)
  const r = await consultarEstudo(s, signal, rota, () => http(s, signal, rota))
  if (r.ok) {
    const valor = await r.clone().json()
    conferir(s, signal)
    if (!rota.includes("/conteudos") || (await registro(p, "cache", rota)))
      await guardar(p, "cache", rota, valor)
  } else if (r.status === 404) await remover(p, "cache", rota)
  return r
}
export async function operacoesConta(s: SessaoAnotacoes) {
  return (await registros(particaoSessao(s)))
    .filter((r): r is OperacaoLocal => r.tipo === "operacao")
    .sort((a, b) => a.criadaEm - b.criadaEm || a.id.localeCompare(b.id))
}
export async function retomarOperacao(s: SessaoAnotacoes, id: string) {
  const r = await registro(particaoSessao(s), "operacao", id)
  if (
    r?.tipo === "operacao" &&
    ["pendente", "enviada", "aguardando", "autenticacao", "negada"].includes(r.estado)
  ) {
    await salvar({ ...r, estado: "pendente", tentativas: 0, proxima: r.retryDepois || 0 })
    alterou()
  }
}
function atividadeCompativel(a: any, base?: Record<string, unknown>) {
  if (!base)
    return (
      !a.concluidoEm &&
      a.duracaoRealSegundos === null &&
      a.bpmRealizado === null &&
      a.observacao === null
    )
  return (
    Boolean(a.concluidoEm) === Boolean(base.concluidoEm) &&
    [
      "titulo",
      "descricao",
      "ordem",
      "duracaoPlanejadaSegundos",
      "bpmPlanejado",
      "duracaoRealSegundos",
      "bpmRealizado",
      "observacao",
    ].every((k) => a[k] === base[k])
  )
}
async function executar(
  s: SessaoAnotacoes,
  signal: AbortSignal,
  op: OperacaoLocal,
): Promise<Response | null> {
  const p = op.particao
  conferir(s, signal)
  if (!op.congelado) {
    const e = copia(op.envio)
    if (e.dependeDe) {
      const rec = await registro(p, "confirmacao", e.dependeDe)
      if (!rec || rec.tipo !== "confirmacao") {
        if (!(await registro(p, "operacao", e.dependeDe))) {
          op.estado = "conflito"
          op.erro =
            "Dependência não disponível. Preserve o rascunho e reconcilie a intenção anterior."
          await salvar(op)
          alterou()
        }
        return null
      }
      const d = rec.valor.estado
      const id = rec.valor.confirmacao.recursoPublicId
      e.rota = e.rota.replace(/^([^/]+)\/[^/]+/, "$1/" + id)
      if (e.atividadeOrigem) {
        const a = d?.atividades?.find((x: any) => x.planoAtividadePublicId === e.atividadeOrigem)
        if (!a || !atividadeCompativel(a, e.baseAtividade)) {
          op.estado = "conflito"
          op.erro =
            "Ocorrência canônica já contém prática ou atividade indisponível. Compare antes de reenviar."
          op.remoto = d
          await salvar(op)
          alterou()
          return null
        }
        e.rota = e.rota.replace(/\/atividades\/[^/]+/, "/atividades/" + a.publicId)
      }
      e.versao = d?.sessao?.versao || d?.plano?.versao || d?.ficha?.versao
      if (!e.versao) return null
    }
    op = { ...op, congelado: e } // Resolucao de dependencias ocorre SOMENTE antes do primeiro envio.
  }
  const e = op.congelado!
  op = { ...op, estado: "enviada", tentativas: op.tentativas + 1 }
  await salvar(op)
  alterou()
  try {
    const r = await http(s, signal, e.rota, e.metodo, e.corpo, e)
    if (r.ok) {
      const c = await r.clone().json()
      if (
        c.operacaoId !== e.chave ||
        ((e.rota !== "usuarios/me" || c.recursoPublicId !== null) &&
          (typeof c.recursoPublicId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
              c.recursoPublicId,
            ))) ||
        !["OK", "CRIADO"].includes(c.status)
      )
        throw new Error("Confirmação inválida; intenção mantida.")
      // Se a leitura falhar, conservar comando congelado: replay reconhecera o commit.
      await invalidarEstudo(s, e.rota)
      const state = await consultar(s, signal, rotaEstado(e, c.recursoPublicId))
      let estado: unknown = null
      if (state.ok) estado = await state.json()
      else if (!(e.metodo === "DELETE" && e.rota.split("/").length === 2 && state.status === 404))
        throw new Error("Estado autoritativo indisponível.")
      conferir(s, signal)
      await confirmar(op, { confirmacao: c, estado, status: r.status, envio: op.envio })
      window.dispatchEvent(
        new CustomEvent("maestro-confirmada", {
          detail: { particao: p, confirmacao: c, rota: rotaEstado(e, c.recursoPublicId) },
        }),
      )
      alterou()
      return r
    }
    const status = r.status
    op.estado =
      status === 401
        ? "autenticacao"
        : status === 403
          ? "negada"
          : status === 409 || status === 412
            ? "conflito"
            : status === 429 || status >= 500
              ? "aguardando"
              : "dados"
    op.erro = "HTTP " + status + ". A intenção e o rascunho foram preservados."
    if (op.estado === "conflito") {
      try {
        const alvo = /^planos-estudo\/[^/]+\/sessoes$/.test(e.rota)
          ? e.rota.split("/").slice(0, 2).join("/")
          : op.agregado
        const a = await consultar(s, signal, alvo)
        if (a.ok) op.remoto = await a.json()
      } catch {
        /* comparacao pode ser refeita explicitamente */
      }
    }
    const retry = r.headers.get("Retry-After")
    const seconds =
      retry && /^\d+$/.test(retry)
        ? Number(retry) * 1000
        : retry
          ? Math.max(0, Date.parse(retry) - Date.now())
          : 0
    op.retryDepois = Date.now() + (Number.isFinite(seconds) ? seconds : 0)
    op.proxima =
      Date.now() +
      Math.max(
        Number.isFinite(seconds) ? seconds : 0,
        Math.min(60000, 1000 * 2 ** Math.min(op.tentativas, 6)) * (0.75 + Math.random() * 0.5),
      )
    await salvar(op)
    alterou()
    return r
  } catch (err) {
    op.estado = "aguardando"
    op.erro = "Sem confirmação. Salvo localmente para reenvio idêntico."
    op.proxima =
      Date.now() +
      Math.min(60000, 1000 * 2 ** Math.min(op.tentativas, 6)) * (0.75 + Math.random() * 0.5)
    await salvar(op)
    alterou()
    throw err
  }
}
export async function sincronizarConta(s: SessaoAnotacoes, signal: AbortSignal) {
  const p = particaoSessao(s)
  return trava(p, async () => {
    conferir(s, signal)
    if (!navigator.onLine) return
    const rows = await operacoesConta(s)
    if (rows.some((o) => o.estado === "autenticacao" || o.estado === "negada")) return
    const bloqueados = new Set<string>()
    for (const op of rows) {
      conferir(s, signal)
      if (bloqueados.has(op.agregado)) continue
      if (
        !["pendente", "enviada", "aguardando"].includes(op.estado) ||
        op.tentativas >= 5 ||
        op.proxima > Date.now()
      ) {
        bloqueados.add(op.agregado)
        continue
      }
      try {
        const r = await executar(s, signal, op)
        if (!r?.ok) bloqueados.add(op.agregado)
        if (r?.status === 401 || r?.status === 403) break
      } catch {
        bloqueados.add(op.agregado)
        if (signal.aborted) break
      }
    }
  })
}
export async function transporteEstudo(
  s: SessaoAnotacoes,
  signal: AbortSignal,
  rota: string,
  metodo = "GET",
  corpo?: unknown,
  envio?: EnvioDuravel,
): Promise<Response> {
  conferir(s, signal)
  const p = particaoSessao(s)
  if (envio)
    return trava(p, async () => {
      conferir(s, signal)
      const old = await registro(p, "operacao", envio.chave)
      const receipt = await registro(p, "confirmacao", envio.chave)
      if (receipt?.tipo === "confirmacao") {
        if (serializar(receipt.valor.envio ?? envio) !== serializar(envio))
          throw new Error("Intenção diferente para chave confirmada.")
        return Response.json(receipt.valor.confirmacao, { status: receipt.valor.status })
      }
      if (old?.tipo === "operacao" && serializar(old.envio) !== serializar(envio))
        throw new Error("A chave local já pertence a outra intenção. Crie uma nova operação.")
      const op: OperacaoLocal =
        old?.tipo === "operacao"
          ? old
          : {
              chave: chaveLocal(p, "operacao", envio.chave),
              particao: p,
              tipo: "operacao",
              id: envio.chave,
              agregado: agregado(envio),
              envio: copia(envio),
              estado: "pendente",
              tentativas: 0,
              proxima: 0,
              criadaEm: Math.max(
                Date.now(),
                ...(await operacoesConta(s)).map((x) => x.criadaEm + 1),
              ),
            }
      await salvar(op)
      alterou()
      const prev = (await operacoesConta(s)).find(
        (x) =>
          x.agregado === op.agregado &&
          x.id !== op.id &&
          (x.criadaEm < op.criadaEm || (x.criadaEm === op.criadaEm && x.id < op.id)),
      )
      if (
        !navigator.onLine ||
        prev ||
        (op.retryDepois || 0) > Date.now() ||
        (await operacoesConta(s)).some(
          (o) => o.id !== op.id && ["autenticacao", "negada"].includes(o.estado),
        ) ||
        ["conflito", "dados", "negada", "autenticacao"].includes(op.estado)
      )
        throw new SalvoLocalmente()
      try {
        const r = await executar(s, signal, op)
        if (r) return r
      } catch (e) {
        if (signal.aborted) throw e
      }
      throw new SalvoLocalmente()
    })
  if (metodo === "GET") {
    try {
      if (!navigator.onLine) throw new TypeError("offline")
      return await consultar(s, signal, rota)
    } catch (e) {
      conferir(s, signal)
      const cache = await registro(p, "cache", rota)
      if (cache?.tipo === "cache") {
        window.dispatchEvent(
          new CustomEvent("maestro-cache-local", {
            detail: { particao: p, salvoEm: cache.salvoEm },
          }),
        )
        return Response.json(cache.valor)
      }
      throw e
    }
  }
  // Provisionamento tem unicidade UID, sem OperacaoId. Offline so desbloqueia UI de conta ja provisionada.
  if (rota === "usuarios/me/provisionar") {
    if (!navigator.onLine) {
      const c = await registro(p, "cache", "provisionada")
      if (c) return Response.json({})
      throw new Error("Primeiro acesso exige conexão para provisionar a conta.")
    }
    try {
      const r = await http(s, signal, rota, metodo, corpo)
      if (r.ok) await guardar(p, "cache", "provisionada", true)
      return r
    } catch (e) {
      conferir(s, signal)
      if (await registro(p, "cache", "provisionada")) return Response.json({})
      throw e
    }
  }
  return http(s, signal, rota, metodo, corpo)
}

export async function limparConsultasConta(s: SessaoAnotacoes) {
  return trava(particaoSessao(s), async () => {
    conferir(s, new AbortController().signal)
    await limparCache(s)
  })
}
