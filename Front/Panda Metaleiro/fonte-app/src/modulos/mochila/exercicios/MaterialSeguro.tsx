import { Fragment, type ReactNode, Suspense, lazy, useState } from "react"

const Partitura = lazy(() => import("../../OSMD/ScoreView"))

function urlSegura(value: string): string | null {
  try {
    const url = new URL(value, window.location.href)
    return ["https:", "http:"].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}
function inline(texto: string): ReactNode[] {
  return texto.split(/(\[[^\]\n]+\]\([^\s)]+\)|\*\*[^*\n]+\*\*|`[^`\n]+`)/g).map((parte, i) => {
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(parte)
    if (link) {
      const href = urlSegura(link[2])
      return href ? (
        <a
          key={i}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {link[1]}
        </a>
      ) : (
        <Fragment key={i}>{link[1]}</Fragment>
      )
    }
    if (parte.startsWith("**") && parte.endsWith("**"))
      return <strong key={i}>{parte.slice(2, -2)}</strong>
    if (parte.startsWith("`") && parte.endsWith("`"))
      return <code key={i}>{parte.slice(1, -1)}</code>
    return <Fragment key={i}>{parte}</Fragment>
  })
}
export function musicXmlSeguro(texto: string): boolean {
  if (new TextEncoder().encode(texto).length > 256 * 1024 || /<!DOCTYPE|<!ENTITY/i.test(texto))
    return false
  const xml = new DOMParser().parseFromString(texto, "application/xml")
  const raiz = xml.documentElement
  if (
    xml.querySelector("parsererror") ||
    raiz.tagName !== "score-partwise" ||
    !["3.1", "4.0"].includes(raiz.getAttribute("version") || "")
  )
    return false
  const elementos = [...xml.querySelectorAll("*")]
  if (
    elementos.length > 10000 ||
    !raiz.querySelector("part-list > score-part") ||
    !raiz.querySelector("part > measure")
  )
    return false
  return elementos.every((el) => {
    let depth = 0
    for (let p: Element | null = el; p; p = p.parentElement) if (++depth > 65) return false
    return (
      !["image", "opus"].includes(el.localName) &&
      [...el.attributes].every(
        (a) => !["href", "src", "source", "schemaLocation"].includes(a.localName),
      )
    )
  })
}

/** Produz nos React; HTML recebido nunca e interpretado. Markdown e um subconjunto deliberado. */
export default function MaterialSeguro({ tipo, texto }: { tipo: number; texto: string }) {
  const [mostrar, setMostrar] = useState(false)
  const [erro, setErro] = useState("")
  if (tipo === 2)
    return (
      <div className="exercicio-markdown">
        {texto.split("\n").map((linha, i) => {
          if (linha.startsWith("# ")) return <h4 key={i}>{inline(linha.slice(2))}</h4>
          if (/^[-*] /.test(linha)) return <p key={i}>• {inline(linha.slice(2))}</p>
          return (
            <p
              key={i}
              style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
            >
              {inline(linha)}
            </p>
          )
        })}
      </div>
    )
  return (
    <div>
      {tipo === 3 && (
        <>
          <button
            type="button"
            onClick={() => {
              if (musicXmlSeguro(texto)) {
                setMostrar(true)
                setErro("")
              } else
                setErro(
                  "Formato musical não suportado com segurança. O texto original continua disponível.",
                )
            }}
          >
            Visualizar partitura
          </button>
          {erro && <p role="alert">{erro}</p>}
          {mostrar && (
            <Suspense fallback={<p>Carregando partitura…</p>}>
              <Partitura
                source={texto}
                mostrarAudio={false}
                mostrarControles={false}
                onError={() =>
                  setErro(
                    "Não foi possível renderizar este bloco. O texto original foi preservado.",
                  )
                }
              />
            </Suspense>
          )}
        </>
      )}
      <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{texto}</pre>
    </div>
  )
}
