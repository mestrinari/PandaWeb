export type ContaApi = Readonly<{
  uid: string
  email: string
  projeto: string
  ambiente: string
  expiraEm: number
}>
type Tokens = { uid: string; idToken: string; refreshToken: string; expiraEmSegundos: number; tipoToken: "Bearer" }
type Registro = { versao: 1; sessaoId: string; uid: string; email: string; projeto: string; ambiente: string;
  idToken: string; refreshToken: string; expiraEm: number }
type Armazenamento = Pick<Storage, "getItem" | "setItem" | "removeItem">

export class ErroLoginApi extends Error {
  status: number
  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.name = "ErroLoginApi"
    this.status = status
  }
}

function tokensValidos(data: unknown): data is Tokens {
  if (!data || typeof data !== "object") return false
  const d = data as Partial<Tokens>
  return typeof d.uid === "string" && d.uid.length > 0 && d.uid.length <= 128 &&
    typeof d.idToken === "string" && d.idToken.length > 0 && d.idToken.length <= 16384 && !/\s/.test(d.idToken) &&
    typeof d.refreshToken === "string" && d.refreshToken.length > 0 && d.refreshToken.length <= 16384 &&
    d.tipoToken === "Bearer" && typeof d.expiraEmSegundos === "number" && Number.isSafeInteger(d.expiraEmSegundos) &&
    d.expiraEmSegundos >= 1 && d.expiraEmSegundos <= 3600
}

export function criarSessaoApi(opcoes: {
  obterAmbiente: () => string
  projeto: string
  fetcher?: typeof fetch
  agora?: () => number
  armazenamento?: () => Armazenamento | undefined
  exclusivo?: <T>(chave: string, executar: () => Promise<T>) => Promise<T>
}) {
  const agora = opcoes.agora ?? Date.now
  const buscar = opcoes.fetcher ?? ((...args: Parameters<typeof fetch>) => fetch(...args))
  const observers = new Set<() => void>()
  let conta: ContaApi | null = null
  let registro: Registro | null = null
  let geracao = 0
  let pendente: AbortController | undefined
  let renovando: Promise<string> | undefined
  let renovacaoAbort: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let renovarDepois = 0
  const publicar = () => { for (const observer of observers) observer() }
  const chavePersistencia = (ambiente = opcoes.obterAmbiente()) =>
    "panda-metaleiro:sessao:v1:" + JSON.stringify([opcoes.projeto, ambiente])

  function ler(): Registro | null | undefined {
    try {
      const storage = opcoes.armazenamento?.()
      if (!storage) return undefined
      const texto = storage.getItem(chavePersistencia())
      if (!texto) return null
      const r: Partial<Registro> = JSON.parse(texto)
      if (r && r.versao === 1 && typeof r.sessaoId === "string" && r.sessaoId.length > 0 &&
          typeof r.email === "string" && r.email.length <= 320 && r.projeto === opcoes.projeto &&
          r.ambiente === opcoes.obterAmbiente() && typeof r.expiraEm === "number" && Number.isSafeInteger(r.expiraEm) &&
          r.expiraEm > 0 && tokensValidos({ ...r, tipoToken: "Bearer", expiraEmSegundos: 3600 })) return r as Registro
      storage.removeItem(chavePersistencia())
      return null
    } catch { return undefined }
  }

  function persistir() {
    try {
      if (registro) opcoes.armazenamento?.()?.setItem(chavePersistencia(registro.ambiente), JSON.stringify(registro))
    } catch { /* Storage bloqueado: mantém a sessão atual em memória. */ }
  }

  function limpar(remover: boolean) {
    const anterior = registro
    geracao++
    pendente?.abort()
    renovacaoAbort?.abort()
    pendente = undefined
    renovando = undefined
    renovarDepois = 0
    clearTimeout(timer)
    registro = null
    conta = null
    if (remover) {
      try { opcoes.armazenamento?.()?.removeItem(chavePersistencia(anterior?.ambiente)) } catch { /* Storage bloqueado. */ }
    }
    publicar()
  }
  const sair = () => limpar(true)

  function agendar(atraso?: number) {
    clearTimeout(timer)
    if (registro) timer = setTimeout(() => {
      void renovar().catch(() => {})
    }, atraso ?? Math.max(1000, registro.expiraEm - agora() - 60000))
  }

  function adotar(novo: Registro, salvar = false) {
    const mudou = !conta || registro?.sessaoId !== novo.sessaoId || registro.uid !== novo.uid
    if (mudou && conta) limpar(false)
    registro = novo
    if (mudou) {
      const id = novo.sessaoId
      conta = Object.freeze({ uid: novo.uid, email: novo.email, ambiente: novo.ambiente, projeto: novo.projeto,
        get expiraEm() { return registro?.sessaoId === id ? registro.expiraEm : 0 } })
    }
    if (salvar) persistir()
    agendar()
    // Renovar tokens não remonta os editores nem troca a identidade da sessão.
    if (mudou) publicar()
  }

  function sincronizar() {
    if (registro && registro.ambiente !== opcoes.obterAmbiente()) { sair(); return }
    const salvo = ler()
    if (salvo === null && registro) limpar(false)
    else if (salvo && (salvo.sessaoId !== registro?.sessaoId || salvo.idToken !== registro.idToken ||
        salvo.refreshToken !== registro.refreshToken || salvo.expiraEm !== registro.expiraEm)) {
      if (salvo.sessaoId !== registro?.sessaoId && pendente) { pendente.abort(); geracao++ }
      adotar(salvo)
    }
  }

  async function resposta(response: Response, login = false): Promise<Tokens> {
    if (!response.ok) throw new ErroLoginApi(response.status,
      response.status === 401 || response.status === 403
        ? login ? "E-mail ou senha inválidos, ou conta indisponível." : "Sua sessão não é mais válida. Entre novamente."
        : response.status === 429 ? "Muitas tentativas. Aguarde antes de tentar novamente."
        : "Serviço temporariamente indisponível. Sua sessão será preservada.")
    const data: unknown = await response.json()
    if (!tokensValidos(data)) throw new ErroLoginApi(503, "O serviço de autenticação retornou uma resposta inválida.")
    return data
  }

  async function renovar(): Promise<string> {
    if (renovando) return renovando
    const inicial = registro
    if (!inicial) throw new ErroLoginApi(401, "Entre para acessar seus estudos pessoais.")
    if (agora() < renovarDepois) throw new ErroLoginApi(503, "Aguardando o serviço de autenticação. Sua sessão foi preservada.")
    const tentativa = geracao
    const controller = new AbortController()
    renovacaoAbort = controller
    let retry = 30000
    const executar = async () => {
      sincronizar()
      const conferir = () => {
        controller.signal.throwIfAborted()
        if (tentativa !== geracao || !registro || registro.sessaoId !== inicial.sessaoId ||
            registro.ambiente !== opcoes.obterAmbiente()) throw new DOMException("Conta suspensa", "AbortError")
      }
      conferir()
      // Outra aba pode ter renovado enquanto esta aguardava o Web Lock.
      if ((registro!.idToken !== inicial.idToken || registro!.refreshToken !== inicial.refreshToken ||
          registro!.expiraEm !== inicial.expiraEm) && registro!.expiraEm > agora() + 30000) return registro!.idToken
      const r = await buscar(inicial.ambiente + "/api/v1/autenticacao/renovar", {
        method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: registro!.refreshToken }), cache: "no-store", credentials: "omit", redirect: "error",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
      })
      const espera = r.headers.get("Retry-After")
      if (espera) {
        const ms = /^\d+$/.test(espera) ? Number(espera) * 1000 : Date.parse(espera) - agora()
        if (Number.isFinite(ms)) retry = Math.min(2147483647, Math.max(retry, ms))
      }
      const data = await resposta(r)
      conferir()
      if (data.uid !== inicial.uid) throw new ErroLoginApi(401, "Sua sessão não é mais válida. Entre novamente.")
      // Não sobrescrever uma troca de conta/logout feita em outra aba durante a chamada.
      sincronizar()
      conferir()
      registro = { ...registro!, idToken: data.idToken, refreshToken: data.refreshToken, expiraEm: agora() + data.expiraEmSegundos * 1000 }
      renovarDepois = 0
      persistir()
      agendar()
      return data.idToken
    }
    const job = Promise.resolve().then(() => opcoes.exclusivo ? opcoes.exclusivo(chavePersistencia(), executar) : executar())
      .catch(erro => {
        if (tentativa === geracao && registro?.sessaoId === inicial.sessaoId) {
          if (erro instanceof ErroLoginApi && (erro.status === 401 || erro.status === 403)) sair()
          else if (!controller.signal.aborted) { renovarDepois = agora() + retry; agendar(retry) }
        }
        if (erro instanceof ErroLoginApi || controller.signal.aborted || erro instanceof DOMException && erro.name === "AbortError") throw erro
        throw new ErroLoginApi(503, "Não foi possível renovar agora. Sua sessão foi preservada; tente novamente quando houver conexão.")
      }).finally(() => { if (renovando === job) { renovando = undefined; renovacaoAbort = undefined } })
    renovando = job
    return job
  }

  async function obterToken(esperada?: ContaApi, recusado = false): Promise<string | undefined> {
    sincronizar()
    const conferir = () => {
      if (esperada && conta !== esperada) throw new DOMException("Conta suspensa", "AbortError")
    }
    conferir()
    if (!registro) return undefined
    if (recusado || registro.expiraEm <= agora() + 30000) {
      try { await renovar() }
      catch (erro) { if (recusado || !registro || registro.expiraEm <= agora()) throw erro }
    }
    conferir()
    return registro?.idToken
  }

  async function entrar(email: string, senha: string, signal?: AbortSignal): Promise<void> {
    const ambiente = opcoes.obterAmbiente()
    const url = new URL(ambiente)
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
      throw new ErroLoginApi(400, "Configure uma API HTTPS para entrar na conta.")
    if (!email.trim() || email.trim().length > 320 || !senha || senha.length > 4096)
      throw new ErroLoginApi(400, "Informe um e-mail e uma senha válidos.")
    sair()
    const tentativa = geracao
    const controller = new AbortController()
    pendente = controller
    const combinado = AbortSignal.any([controller.signal, AbortSignal.timeout(20000), ...(signal ? [signal] : [])])
    try {
      const data = await resposta(await buscar(ambiente + "/api/v1/autenticacao/login", {
        method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), senha }), cache: "no-store", credentials: "omit", redirect: "error", signal: combinado,
      }), true)
      combinado.throwIfAborted()
      if (tentativa !== geracao || ambiente !== opcoes.obterAmbiente()) throw new DOMException("Login cancelado", "AbortError")
      adotar({ versao: 1, sessaoId: crypto.randomUUID(), uid: data.uid, email: email.trim(), projeto: opcoes.projeto,
        ambiente, idToken: data.idToken, refreshToken: data.refreshToken, expiraEm: agora() + data.expiraEmSegundos * 1000 }, true)
    } catch (erro) {
      if (erro instanceof ErroLoginApi || controller.signal.aborted || signal?.aborted) throw erro
      throw new ErroLoginApi(503, "Não foi possível conectar ao serviço de login. Verifique a API local e o certificado HTTPS.")
    } finally { if (pendente === controller) pendente = undefined }
  }

  sincronizar()
  return { entrar, sair, obterToken, sincronizar, chavePersistencia,
    obterConta: () => conta,
    observar(callback: () => void) { observers.add(callback); return () => { observers.delete(callback) } },
    descartar() { clearTimeout(timer); pendente?.abort(); renovacaoAbort?.abort(); observers.clear() },
  }
}
