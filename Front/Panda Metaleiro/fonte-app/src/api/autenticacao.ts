let tokenManual = ""
let obterTokenLogin: ((renovar?: boolean) => Promise<string | undefined>) | undefined

export function definirTokenApi(token: string) {
  tokenManual = token.trim().replace(/^Bearer\s+/i, "")
}

export function definirProvedorTokenApi(provedor: (renovar?: boolean) => Promise<string | undefined>) {
  obterTokenLogin = provedor
}

export async function obterTokenApi(renovar = false) {
  return tokenManual || await obterTokenLogin?.(renovar)
}
