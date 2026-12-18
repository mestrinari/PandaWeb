import type { ClientConfig } from "./core"
import { multipartFormData } from "./mediaTypes/formData"
import { serializePath } from "./serializers/path"
import { serializeQuery } from "./serializers/query"

/**
 * The config `client.ts` starts with: what this spec needs from the runtime.
 */
export const defaultConfig: ClientConfig = {
  baseURL: "https://localhost:7174",
  mediaTypes: { "multipart/form-data": multipartFormData },
  serializer: { query: serializeQuery, path: serializePath },
}
