import { appendFileSync, readFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Runs after a failed build too, which must show its own error. Some packages ship without their licence text. This adds it to the list the build writes from the others. */
function missingLicences(): Plugin {
  let out = ''
  return {
    name: 'missing-licences', apply: 'build',
    configResolved: (c) => { out = resolve(c.root, c.build.outDir) },
    closeBundle: (error) => { if (!error) appendFileSync(join(out, 'licences.txt'), readFileSync(new URL('scripts/licences-missing.txt', import.meta.url), 'utf8')) },
  }
}

/**
 * The physics engine comes with its program written out as text inside the script: a third more to download, and the
 * phone has to read it all before anything else can run. The same program lies next to it as a plain file, which can be
 * compiled while it downloads.
 */
function plainPhysics(): Plugin {
  return {
    name: 'plain-physics', apply: 'build', enforce: 'pre',
    transform(code, id) {
      if (!/rapier3d-compat[\\/]rapier\.mjs$/.test(id)) return null
      let n = 0
      const out = code.replace(/(\b\w+\()\w+\.toByteArray\("[A-Za-z0-9+/=]{1000,}"\)\.buffer\)/, (_, call: string) => { n++; return `${call}{ module_or_path: physicsFile })` })
      if (n !== 1) this.error('The physics engine is packed differently now. Look at plainPhysics in vite.config.ts.')
      return { code: `import physicsFile from './rapier_wasm3d_bg.wasm?url'\n${out}`, map: null }
    },
  }
}

/** Asks for everything the first view needs at once, instead of finding out file by file. */
function askEarly(): Plugin {
  return {
    name: 'ask-early', apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_, { bundle }) {
        const tags = [], seen = new Set<string>(), files = Object.values(bundle ?? {})
        const add = (name: string) => {
          const c = bundle?.[name]
          if (seen.has(name) || c?.type !== 'chunk') return
          seen.add(name)
          c.imports.forEach(add)
          if (!c.isEntry) tags.push({ tag: 'link', attrs: { rel: 'modulepreload', crossorigin: true, href: `./${name}` }, injectTo: 'head' as const })
          c.viteMetadata?.importedCss.forEach((css) => { if (!c.isEntry) tags.push({ tag: 'link', attrs: { rel: 'preload', as: 'style', crossorigin: true, href: `./${css}` }, injectTo: 'head' as const }) })
        }
        for (const f of files) if (f.type === 'chunk' && f.isEntry) for (const d of f.dynamicImports) if (/^(world|stage)-/.test(basename(d))) add(d)
        const physics = files.find((f) => f.fileName.endsWith('.wasm'))
        if (tags.length < 2 || !physics) throw new Error('The files of the first view have new names. Look at askEarly in vite.config.ts.')
        tags.push({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: true, href: `./${physics.fileName}` }, injectTo: 'head' as const })
        return tags
      },
    },
  }
}

export default defineConfig({ worker: { format: 'es' }, plugins: [plainPhysics(), react(), askEarly(), missingLicences()], base: './', build: { license: { fileName: 'licences.txt' } } })
