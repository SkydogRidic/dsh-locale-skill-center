import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const packageJson = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const lib = join(root, 'lib')

await rm(lib, { recursive: true, force: true })
await mkdir(lib, { recursive: true })

await build({
  absWorkingDir: root,
  entryPoints: ['src/host/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: false,
  minify: false,
  legalComments: 'inline',
  banner: {
    js: "import { createRequire as __lscCreateRequire } from 'node:module'; const require = __lscCreateRequire(import.meta.url);",
  },
  logLevel: 'info',
})

const client = await build({
  absWorkingDir: root,
  entryPoints: ['src/client/index.tsx'],
  outfile: 'lib/client.raw.cjs',
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: ['es2022'],
  external: ['react', 'react/jsx-runtime'],
  sourcemap: false,
  minify: false,
  legalComments: 'inline',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  write: false,
  logLevel: 'info',
})

const raw = client.outputFiles[0].text
const wrapped = [
  'window.__ModuleLoader__.load({',
  `  id: ${JSON.stringify(packageJson.name)},`,
  '  factory: (require) => {',
  '    var module = { exports: {} };',
  '    var exports = module.exports;',
  raw,
  '    return module.exports;',
  '  }',
  '});',
  '',
].join('\n')

await writeFile(join(lib, 'client.js'), wrapped, 'utf8')
console.log(`Built ${packageJson.name}: lib/index.js and lib/client.js`)
