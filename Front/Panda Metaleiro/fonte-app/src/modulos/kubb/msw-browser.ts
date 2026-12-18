import type { SetupWorker } from "msw/browser";
import { createResumoReferenciaHarmonica } from "../../api/kubb/mocks/createResumoReferenciaHarmonica";
import { createStatusHarmonia } from "../../api/kubb/mocks/createStatusHarmonia";
import { getApiHarmoniaV1StatusHandler } from "../../api/kubb/msw/getApiHarmoniaV1StatusHandler";
import { createHandlers } from "../../api/kubb/msw/handlers";

export interface ResultadoMswNavegador {
  ok: boolean;
  mensagem: string;
}

let workerAtivo: SetupWorker | null = null;

export async function iniciarMswNavegador(baseURL: string): Promise<ResultadoMswNavegador> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) {
    return {
      ok: false,
      mensagem: "Service Worker indisponível neste ambiente.",
    };
  }

  try {
    const { setupWorker } = await import("msw/browser");
    if (workerAtivo) {
      workerAtivo.stop();
      workerAtivo = null;
    }

    const statusDeterministico = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({ versao: 1 }),
    });

    const listaHandlers = [
      getApiHarmoniaV1StatusHandler(statusDeterministico, { baseURL }),
      ...createHandlers({ baseURL }),
    ];

    workerAtivo = setupWorker(...listaHandlers);
    await workerAtivo.start({
      serviceWorker: {
        url: "/mockServiceWorker.js",
      },
    });

    return {
      ok: true,
      mensagem: `MSW ativo no navegador interceptando ${baseURL}`,
    };
  } catch (erro) {
    return {
      ok: false,
      mensagem:
        erro instanceof Error ? erro.message : "Falha ao iniciar o Service Worker do MSW.",
    };
  }
}

export function pararMswNavegador(): ResultadoMswNavegador {
  if (!workerAtivo) {
    return {
      ok: true,
      mensagem: "MSW já estava parado.",
    };
  }
  workerAtivo.stop();
  workerAtivo = null;
  return {
    ok: true,
    mensagem: "MSW parado no navegador.",
  };
}
