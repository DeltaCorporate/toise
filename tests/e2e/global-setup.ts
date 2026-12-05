import { execSync, spawn } from 'node:child_process'
import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { TestProject } from 'vitest/node'

// Runs the end-to-end tests against the real production build, started on a free port with an
// empty temporary database. Set TOISE_E2E_SKIP_BUILD=1 to reuse an existing .output folder.

let server: ChildProcess | undefined
let dataDir: string | undefined

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = createServer()
    s.once('error', reject)
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number }
      s.close(() => resolve(port))
    })
  })
}

export default async function setup(project: TestProject) {
  if (!process.env.TOISE_E2E_SKIP_BUILD || !existsSync('.output/server/index.mjs'))
    execSync('pnpm build', { stdio: 'inherit' })

  const port = await freePort()
  dataDir = mkdtempSync(join(tmpdir(), 'toise-e2e-'))
  const baseUrl = `http://127.0.0.1:${port}`
  let output = ''

  server = spawn('node', ['.output/server/index.mjs'], {
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      DATABASE_PATH: join(dataDir, 'test.db'),
      NUXT_APP_SECRET: 'e2e-app-secret-of-at-least-32-characters-long',
      // Plain http in tests: the session cookie must not require https.
      NUXT_SESSION_COOKIE_SECURE: 'false',
      APP_URL: '',
      TOISE_DISABLE_SCHEDULER: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  server.stdout?.on('data', d => (output += d))
  server.stderr?.on('data', d => (output += d))

  const deadline = Date.now() + 30_000
  for (;;) {
    try {
      if ((await fetch(`${baseUrl}/api/auth/status`)).ok) break
    }
    catch {}
    if (server.exitCode != null || Date.now() > deadline) throw new Error(`The test server did not start:\n${output}`)
    await new Promise(r => setTimeout(r, 150))
  }

  project.provide('baseUrl', baseUrl)

  return () => {
    server?.kill()
    if (dataDir) rmSync(dataDir, { recursive: true, force: true })
  }
}

declare module 'vitest' {
  export interface ProvidedContext {
    baseUrl: string
  }
}
