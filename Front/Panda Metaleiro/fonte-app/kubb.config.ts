import { defineConfig } from "kubb";
import { pluginFaker } from "@kubb/plugin-faker";
import { pluginFetch } from "@kubb/plugin-fetch";
import { pluginTs } from "@kubb/plugin-ts";
import { pluginZod } from "@kubb/plugin-zod";

export default defineConfig({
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
  ],
});
