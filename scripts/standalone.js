// Single-file couch co-op build. No CDN or web server is needed to play it.
import { build } from 'vite'
import { readFile, writeFile, mkdir } from 'node:fs/promises'

const text = (path) => readFile(path, 'utf8')
const data = async (name, type) =>
  'data:' + type + ';base64,' + (await readFile('public/' + name)).toString('base64')
const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    minify: 'esbuild',
    // This edition intentionally inlines the engine and all game data.
    chunkSizeWarningLimit: 960,
    lib: { entry: 'src/main.js', name: 'Platebound', formats: ['iife'] },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const script = result.at(0).output.find((x) => x.type === 'chunk').code
const page = (await text('index.html'))
  .replace(/<link rel="preload".+?>/g, '')
  .replace(
    '<link rel="stylesheet" href="/src/style.css">',
    '<style>' + (await text('src/style.css')) + '</style>'
  )
  .replace(
    '<script type="module" src="/src/main.js"></script>',
    () => '<script>' + script.replaceAll('</script', '<\\/script') + '</script>'
  )
  .replaceAll('/supper.mp3', await data('supper.mp3', 'audio/mpeg'))
  .replaceAll('/toast.svg', await data('toast.svg', 'image/svg+xml'))
  .replaceAll('/title.woff', await data('title.woff', 'font/woff'))
  .replaceAll('/materials.webp', await data('materials.webp', 'image/webp'))
  .replaceAll('/kitchen.webp', await data('kitchen.webp', 'image/webp'))
await mkdir('release', { recursive: true })
await writeFile(
  'release/Platebound.html',
  page +
    '\n<!--\n' +
    ((await text('public/THREE-LICENSE.txt')) + '\n' + (await text('public/OFL.txt'))).replaceAll('--', '- -') +
    '\n-->\n'
)
