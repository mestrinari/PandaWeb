import { defineConfig } from "kubb";
import { pluginFaker } from "@kubb/plugin-faker";
import { pluginFetch } from "@kubb/plugin-fetch";
import { pluginKy } from "@kubb/plugin-ky";
import { pluginMcp } from "@kubb/plugin-mcp";
import { pluginMsw } from "@kubb/plugin-msw";
import { pluginReactQuery } from "@kubb/plugin-react-query";
import { pluginRedoc } from "@kubb/plugin-redoc";
import { pluginTs } from "@kubb/plugin-ts";
import { pluginValibot } from "@kubb/plugin-valibot";
import { pluginZod } from "@kubb/plugin-zod";
import { pluginValidonce } from "kubb-plugin-validonce";

export default defineConfig([
  {
    input: "./v1.json",
    output: {
      path: "./src/api/kubb",
      clean: true,
      barrel: { type: "named" },
    },
    plugins: [
      pluginTs({
        output: { path: "./types" },
      }),
      pluginZod({
        output: { path: "./zod" },
        inferred: true,
      }),
      pluginFaker({
        output: { path: "./mocks" },
        seed: [42],
      }),
      pluginFetch({
        output: { path: "./clients" },
        baseURL: "https://localhost:7174",
        validator: "zod",
      }),
      pluginReactQuery({
        output: { path: "./hooks" },
        client: "fetch",
        hooks: true,
      }),
      pluginMsw({
        output: { path: "./msw" },
        baseURL: "https://localhost:7174",
        handlers: true,
        parser: "faker",
      }),
    ],
  },
  {
    input: "./v1.json",
    output: {
      path: "./src/api/kubb-ky",
      clean: true,
      barrel: { type: "named" },
    },
    plugins: [
      pluginTs({
        output: { path: "./types" },
      }),
      pluginValibot({
        output: { path: "./valibot" },
        inferred: true,
      }),
      pluginKy({
        output: { path: "./clients" },
        baseURL: "https://localhost:7174",
        validator: "valibot",
      }),
    ],
  },
  {
    input: "./v1.validonce-demo.json",
    output: {
      path: "./src/api/kubb-validonce",
      clean: true,
      barrel: { type: "named" },
    },
    plugins: [
      pluginZod({
        output: { path: "./zod" },
        inferred: true,
      }),
      pluginValidonce({
        zod: "zod",
        output: "validonce.gen.ts",
      }),
    ],
  },
  {
    input: "./v1.json",
    output: {
      path: "./public",
      clean: false,
    },
    plugins: [
      pluginRedoc({
        output: { path: "redoc-api.html" },
      }),
    ],
  },
  {
    input: "./v1.json",
    output: {
      path: "./src/api/kubb-mcp",
      clean: true,
      barrel: { type: "named" },
    },
    plugins: [
      pluginTs({
        output: { path: "./types" },
      }),
      pluginZod({
        output: { path: "./zod" },
        inferred: true,
      }),
      pluginFetch({
        output: { path: "./clients" },
        baseURL: "https://localhost:7174",
        validator: "zod",
      }),
      pluginMcp({
        output: { path: "./mcp" },
        client: "fetch",
      }),
    ],
  },
]);
