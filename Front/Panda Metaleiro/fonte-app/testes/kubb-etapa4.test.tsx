import type { ServerContext } from "@modelcontextprotocol/server";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createResumoReferenciaHarmonica } from "../src/api/kubb/mocks/createResumoReferenciaHarmonica";
import { createStatusHarmonia } from "../src/api/kubb/mocks/createStatusHarmonia";
import {
  client as mcpClient,
  defaultTransport as defaultMcpTransport,
} from "../src/api/kubb-mcp/.kubb/client";
import { getApiHarmoniaV1StatusHandler } from "../src/api/kubb-mcp/mcp/getApiHarmoniaV1Status";

describe("Etapa 4 Kubb — Redoc + MCP", () => {
  it("gera public/redoc-api.html com referência à API v1.json", () => {
    const redocPath = path.resolve(process.cwd(), "public", "redoc-api.html");
    expect(existsSync(redocPath)).toBe(true);

    const html = readFileSync(redocPath, "utf-8");
    expect(html.toLowerCase()).toContain("<html");
    expect(html.toLowerCase()).toContain("redoc");
    expect(html).toContain("/api/harmonia/v1/status");
  });

  it("gera servidor MCP em disco e executa handler MCP retornando CallToolResult", async () => {
    const serverPath = path.resolve(process.cwd(), "src", "api", "kubb-mcp", "mcp", "server.ts");
    expect(existsSync(serverPath)).toBe(true);

    const payload = createStatusHarmonia({
      referencia: createResumoReferenciaHarmonica({
        tonalidade: "Fá# menor",
        versao: 1,
      }),
    });
    const controller = new AbortController();

    try {
      mcpClient.setConfig({
        baseURL: "https://localhost:7174",
        transport: async (req) => {
          const webResponse = new Response(JSON.stringify(payload), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
          return {
            webResponse,
            request: new Request(req.url, { method: req.method }),
            response: webResponse,
          };
        },
      });

      const res = await getApiHarmoniaV1StatusHandler({
        mcpReq: { signal: controller.signal },
      } as ServerContext);

      expect(res.content[0]?.type).toBe("text");
      const texto = res.content[0]?.type === "text" ? res.content[0].text : "";
      expect(texto).toContain("Fá# menor");
    } finally {
      mcpClient.setConfig({
        baseURL: "https://localhost:7174",
        transport: defaultMcpTransport,
      });
    }
  });
});
