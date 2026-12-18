import { defineConfig } from "kubb";
import { pluginTs } from "@kubb/plugin-ts";
import { pluginZod } from "@kubb/plugin-zod";
import { pluginFetch } from "@kubb/plugin-fetch";
import { pluginReactQuery } from "@kubb/plugin-react-query";
import { pluginMsw } from "@kubb/plugin-msw";
export default defineConfig({
 input: "./estudo.openapi.json",
 output: { path: "./src/api/estudo-gerado", clean: true, barrel: { type: "named" } },
 plugins: [pluginTs({ output: { path: "types" } }), pluginZod({ output: { path: "zod" }, inferred: true }),
 pluginFetch({ output: { path: "clients" }, validator: "zod" }),
 pluginReactQuery({ output: { path: "hooks" }, client: "fetch", hooks: true }),
 pluginMsw({ output: { path: "msw" }, parser: "data", handlers: true })],
});
