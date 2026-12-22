import { describe, expect, it } from "vitest"
import { validarAmbientePublicacao } from "./build-config"

const config = () => ({
  VITE_PUBLICACAO_EQUIPE: "true", VITE_API_URL: "/api",
  VITE_FIREBASE_PROJECT_ID: "panda-5854e",
  VITE_FIREBASE_AUTH_DOMAIN: "panda-5854e.firebaseapp.com",
  VITE_FIREBASE_API_KEY: "public-web-api-key", VITE_FIREBASE_APP_ID: "public-web-app-id",
})
describe("configuracao da publicacao", () => {
  it("aceita os parametros publicos e o contrato de origem unica", () => {
    expect(() => validarAmbientePublicacao(config())).not.toThrow()
  })
  it.each(["false", "", undefined])("impede desativar a protecao no build: %s", (value) => {
    expect(() => validarAmbientePublicacao({ ...config(), VITE_PUBLICACAO_EQUIPE: value })).toThrow()
  })
  it.each(["http://127.0.0.1:5080", "https://outro.invalid/api", ""]) ("impede outra origem da API: %s", (value) => {
    expect(() => validarAmbientePublicacao({ ...config(), VITE_API_URL: value })).toThrow()
  })
  it.each(["VITE_FIREBASE_API_KEY", "VITE_FIREBASE_APP_ID", "VITE_FIREBASE_AUTH_DOMAIN"])("exige Firebase: %s", (key) => {
    expect(() => validarAmbientePublicacao({ ...config(), [key]: "" })).toThrow()
  })
  it("recusa outro projeto e JSON administrativo em variavel publica", () => {
    expect(() => validarAmbientePublicacao({ ...config(), VITE_FIREBASE_PROJECT_ID: "outro" })).toThrow()
    expect(() => validarAmbientePublicacao({ ...config(), VITE_FIREBASE_API_KEY: '{"type":"service_account"}' })).toThrow()
  })
  it("distingue configuracao ausente de sobrescrita incorreta no Pages", () => {
    expect(() => validarAmbientePublicacao({ ...config(), VITE_FIREBASE_PROJECT_ID: undefined })).toThrow("ausente")
    expect(() => validarAmbientePublicacao({ ...config(), VITE_FIREBASE_PROJECT_ID: "outro" })).toThrow("Preview/Production")
  })
})
