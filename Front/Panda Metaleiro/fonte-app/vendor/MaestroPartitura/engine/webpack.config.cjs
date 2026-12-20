const path = require("node:path")
module.exports = {
  mode: "production",
  target: "web",
  entry: path.resolve(__dirname, "src/index.ts"),
  output: {
    path: path.resolve(__dirname, "dist"),
    filename: "index.js",
    library: { type: "umd", name: "MaestroOSMD" },
    globalObject: "globalThis",
  },
  resolve: {
    extensions: [".ts", ".js"],
    alias: { vexflow$: path.resolve(__dirname, "vexflow/index.js") },
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: {
          loader: "ts-loader",
          options: {
            configFile: path.resolve(__dirname, "tsconfig.json"),
            transpileOnly: true,
            compilerOptions: { emitDeclarationOnly: false, declaration: false },
          },
        },
      },
    ],
  },
  performance: { hints: false },
}
