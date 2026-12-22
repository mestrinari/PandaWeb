import { defineConfig } from 'kubb/config'
import { pluginFaker } from '@kubb/plugin-faker'
import { pluginFetch } from '@kubb/plugin-fetch'
import { pluginReactQuery } from '@kubb/plugin-react-query'
import { pluginTs } from '@kubb/plugin-ts'
import { pluginZod } from '@kubb/plugin-zod'

export default defineConfig({
  input: './v1.json',
  output: {
    path: './src/api/kubb',
    clean: true,
  },
  plugins: [pluginTs(), pluginZod(), pluginFetch(), pluginReactQuery(), pluginFaker()],
})
