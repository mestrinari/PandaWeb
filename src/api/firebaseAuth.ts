import { getApp, getApps, initializeApp } from "firebase/app"
import { getAuth } from "firebase/auth"

export const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
export const firebaseConfigurado = Object.values(config).every(
  (value) => typeof value === "string" && value.length > 0,
)
export function obterAuthAnotacoes() {
  if (!firebaseConfigurado) throw new Error("Login das anotações indisponível neste ambiente.")
  return getAuth(
    getApps().some((app) => app.name === "maestro-anotacoes")
      ? getApp("maestro-anotacoes")
      : initializeApp(config, "maestro-anotacoes"),
  )
}
