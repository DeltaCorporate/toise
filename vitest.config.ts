import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { BaseSequencer } from 'vitest/node'
import type { TestSpecification } from 'vitest/node'

const root = fileURLToPath(new URL('.', import.meta.url))

// The end-to-end files share one server and one database, and the first one covers the first-run
// setup on an empty database: they must always run in file-name order.
class ByFileName extends BaseSequencer {
  override async sort(files: TestSpecification[]) {
    return [...files].sort((a, b) => a.moduleId.localeCompare(b.moduleId))
  }
}

export default defineConfig({
  resolve: { alias: { '~~': root } },
  test: {
    sequence: { sequencer: ByFileName },
    projects: [
      {
        extends: true,
        test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'e2e',
          include: ['tests/e2e/**/*.test.ts'],
          globalSetup: ['tests/e2e/global-setup.ts'],
          // One server and one database for the whole run: files run one after the other.
          fileParallelism: false,
          testTimeout: 20_000,
        },
      },
    ],
  },
})
