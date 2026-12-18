import { useCallback, useEffect, useRef, useState } from "react";
import "./redimensionavel.css";

type EixoHandle = "x" | "y" | "xy";

const SELETOR_UNIVERSAL = [
  ".panda-stage",
  ".launcher-panel",
  ".module-card",
  ".home-weather",
  ".control-column",
  ".panel",
  ".action-panel",
  ".editor-panel",
  ".conditional-panel",
  ".dynamic-card",
  ".consolidated-panel",
  ".worker-card",
  ".settings-nav",
  ".settings-card",
  ".next-step-card",
  ".preview-block",
  ".trace-box",
  ".diagnostics-drawer",
  ".workspace",
  ".global-block",
  ".tutor-nav",
  ".tutor-workspace",
  ".t-card",
  ".feedback-card",
  ".tutor-audio-transporte",
  ".maestro-v2-tab > *",
  ".parameter-grid > *",
  ".experiment-grid > *",
  ".kubb-topo",
  ".kubb-barra-global",
  ".kubb-lista-lateral",
  ".kubb-card",
  ".mochila-hero",
  ".mochila-panel",
  ".mochila-card",
  ".osmd-panel",
].join(", ");

interface IndicadorTamanho {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

function obterDimensaoSegura(el: HTMLElement): { largura: number; altura: number } {
  const rect = el.getBoundingClientRect();
  return {
    largura: Math.round(rect.width || el.offsetWidth || 320),
    altura: Math.round(rect.height || el.offsetHeight || 220),
  };
}

function analisarTrilhasGrid(parent: HTMLElement): string[] {
  const estiloComputado = window.getComputedStyle(parent);
  const ehGridPorClasse =
    parent.classList.contains("tutor-global") ||
    parent.classList.contains("home-stage") ||
    parent.classList.contains("two-column") ||
    parent.classList.contains("field-columns") ||
    parent.classList.contains("two-cards") ||
    parent.classList.contains("transcription-split") ||
    parent.classList.contains("kubb-split") ||
    parent.classList.contains("mochila-grid-2") ||
    parent.classList.contains("osmd-page-grid");

  if (!estiloComputado.display.includes("grid") && !ehGridPorClasse) return [];

  const template = parent.style.gridTemplateColumns || estiloComputado.gridTemplateColumns || "";
  const tokens = template
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0 && t !== "none");

  if (tokens.length >= 2) {
    return tokens;
  }

  // Fallback para ambientes onde getComputedStyle não resolve trilhas (ex.: jsdom)
  if (parent.classList.contains("tutor-global")) {
    return ["1.05fr", "2.05fr", "0.9fr", "1.45fr"];
  }
  if (ehGridPorClasse) {
    return ["1fr", "1fr"];
  }
  return [];
}

export default function RedimensionamentoGlobal() {
  const alvosAlteradosRef = useRef<Set<HTMLElement>>(new Set());
  const paisAlteradosRef = useRef<Set<HTMLElement>>(new Set());
  const [totalAlterados, setTotalAlterados] = useState(0);
  const [indicador, setIndicador] = useState<IndicadorTamanho | null>(null);
  const limparArrasteRef = useRef<(() => void) | null>(null);

  const atualizarContador = useCallback(() => {
    for (const el of Array.from(alvosAlteradosRef.current)) {
      if (!el.isConnected) alvosAlteradosRef.current.delete(el);
    }
    setTotalAlterados(alvosAlteradosRef.current.size);
  }, []);

  const restaurarElemento = useCallback(
    (el: HTMLElement) => {
      el.style.removeProperty("width");
      el.style.removeProperty("height");
      el.style.removeProperty("min-height");
      el.style.removeProperty("flex");
      el.style.removeProperty("max-width");
      delete el.dataset.redimensionado;
      alvosAlteradosRef.current.delete(el);

      const parent = el.parentElement;
      if (parent && paisAlteradosRef.current.has(parent)) {
        const aindaTemAlterado = Array.from(parent.children).some(
          (filho) => filho instanceof HTMLElement && filho.dataset.redimensionado === "true",
        );
        if (!aindaTemAlterado) {
          parent.style.removeProperty("grid-template-columns");
          parent.style.removeProperty("flex-basis");
          paisAlteradosRef.current.delete(parent);
        }
      }
      atualizarContador();
    },
    [atualizarContador],
  );

  const restaurarTodos = useCallback(() => {
    for (const el of Array.from(alvosAlteradosRef.current)) {
      el.style.removeProperty("width");
      el.style.removeProperty("height");
      el.style.removeProperty("min-height");
      el.style.removeProperty("flex");
      el.style.removeProperty("max-width");
      delete el.dataset.redimensionado;
    }
    alvosAlteradosRef.current.clear();

    for (const parent of Array.from(paisAlteradosRef.current)) {
      parent.style.removeProperty("grid-template-columns");
      parent.style.removeProperty("flex-basis");
    }
    paisAlteradosRef.current.clear();
    setTotalAlterados(0);
  }, []);

  const iniciarArraste = useCallback(
    (evento: PointerEvent, el: HTMLElement, eixo: EixoHandle) => {
      evento.preventDefault();
      evento.stopPropagation();

      limparArrasteRef.current?.();

      const { largura: larguraInicial, altura: alturaInicial } = obterDimensaoSegura(el);
      const startX = evento.clientX;
      const startY = evento.clientY;
      const parent = el.parentElement;
      const trilhasGrid = parent ? analisarTrilhasGrid(parent) : [];
      const filhosParent = parent ? Array.from(parent.children) : [];
      const indiceFilho = filhosParent.indexOf(el);
      const parentEstilo = parent ? window.getComputedStyle(parent) : null;

      document.body.classList.add("redim-arrastando");
      setIndicador({
        x: evento.clientX + 12,
        y: evento.clientY + 12,
        largura: larguraInicial,
        altura: alturaInicial,
      });

      const aoMover = (ev: PointerEvent) => {
        const deltaX = ev.clientX - startX;
        const deltaY = ev.clientY - startY;

        let novaLargura = larguraInicial;
        let novaAltura = alturaInicial;

        if (eixo === "x" || eixo === "xy") {
          novaLargura = Math.max(160, Math.round(larguraInicial + deltaX));
          if (parent && trilhasGrid.length >= 2 && indiceFilho >= 0) {
            const coluna = indiceFilho % trilhasGrid.length;
            if (trilhasGrid.length === 2 && coluna === 0) {
              parent.style.gridTemplateColumns = `${novaLargura}px minmax(200px, 1fr)`;
            } else {
              const novasTrilhas = [...trilhasGrid];
              novasTrilhas[coluna] = `${novaLargura}px`;
              if (coluna !== novasTrilhas.length - 1) {
                novasTrilhas[novasTrilhas.length - 1] = "minmax(160px, 1fr)";
              }
              parent.style.gridTemplateColumns = novasTrilhas.join(" ");
            }
            paisAlteradosRef.current.add(parent);
          } else if (
            parent &&
            parentEstilo?.display.includes("flex") &&
            (parentEstilo.flexDirection === "row" || parentEstilo.flexDirection === "")
          ) {
            el.style.width = `${novaLargura}px`;
            el.style.flex = "0 0 auto";
          } else {
            el.style.width = `${novaLargura}px`;
            el.style.maxWidth = "100%";
          }
        }

        if (eixo === "y" || eixo === "xy") {
          novaAltura = Math.max(72, Math.round(alturaInicial + deltaY));
          el.style.height = `${novaAltura}px`;
          if (parent && parent.classList.contains("tutor-global")) {
            parent.style.flexBasis = "auto";
            paisAlteradosRef.current.add(parent);
          }
        }

        el.dataset.redimensionado = "true";
        alvosAlteradosRef.current.add(el);
        setTotalAlterados(alvosAlteradosRef.current.size);
        setIndicador({
          x: ev.clientX + 12,
          y: ev.clientY + 12,
          largura: novaLargura,
          altura: novaAltura,
        });
      };

      const encerrar = () => {
        window.removeEventListener("pointermove", aoMover);
        window.removeEventListener("pointerup", encerrar);
        window.removeEventListener("pointercancel", encerrar);
        document.body.classList.remove("redim-arrastando");
        setIndicador(null);
        limparArrasteRef.current = null;
      };

      window.addEventListener("pointermove", aoMover);
      window.addEventListener("pointerup", encerrar);
      window.addEventListener("pointercancel", encerrar);
      limparArrasteRef.current = encerrar;
    },
    [],
  );

  const equiparElemento = useCallback(
    (el: HTMLElement) => {
      if (el.dataset.redimAlvo === "true") return;
      if (el.classList.contains("utilidade-card")) return;
      if (el.dataset.semRedimensionar === "true") return;

      el.dataset.redimAlvo = "true";
      const estilo = window.getComputedStyle(el);
      if (!estilo.position || estilo.position === "static") {
        el.dataset.redimPos = "relative";
      }

      const eixos: readonly EixoHandle[] = ["x", "y", "xy"];
      for (const eixo of eixos) {
        const handle = document.createElement("span");
        handle.setAttribute("aria-hidden", "true");
        handle.dataset.redimHandle = eixo;
        handle.className = `redim-alca redim-alca--${eixo}`;
        handle.title = "Arraste para redimensionar · Duplo clique para restaurar";

        const bloquear = (ev: Event) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        handle.addEventListener("mousedown", bloquear);
        handle.addEventListener("click", bloquear);
        handle.addEventListener("pointerdown", (ev) => iniciarArraste(ev, el, eixo));
        handle.addEventListener("dblclick", (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          restaurarElemento(el);
        });

        el.appendChild(handle);
      }
    },
    [iniciarArraste, restaurarElemento],
  );

  const varrerArvore = useCallback(() => {
    const candidatos = document.querySelectorAll<HTMLElement>(SELETOR_UNIVERSAL);
    for (const el of candidatos) {
      equiparElemento(el);
    }
    atualizarContador();
  }, [atualizarContador, equiparElemento]);

  useEffect(() => {
    varrerArvore();

    let rafId = 0;
    const observador = new MutationObserver(() => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        varrerArvore();
      });
    });

    observador.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observador.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
      limparArrasteRef.current?.();
      document.body.classList.remove("redim-arrastando");
    };
  }, [varrerArvore]);

  return (
    <>
      {indicador && (
        <div
          className="redim-indicador"
          role="status"
          aria-live="off"
          style={{ left: indicador.x, top: indicador.y }}
        >
          {indicador.largura} × {indicador.altura} px
        </div>
      )}
      {totalAlterados > 0 && (
        <button
          type="button"
          className="redim-reset-btn"
          onClick={restaurarTodos}
          title="Restaurar tamanho original de todos os blocos"
        >
          Restaurar layout ({totalAlterados})
        </button>
      )}
    </>
  );
}
