import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const artifacts = join(root, 'artifacts')
await mkdir(artifacts, { recursive: true })

const themeCandidates = [
  join(root, 'node_modules', '@deepseek-ai', 'dsh-client-ui-theme', 'src', 'styles', 'design-platform.css'),
  ...readdirSync(join(root, 'node_modules', '.pnpm'))
    .filter((name) => name.includes('dsh-client-ui-theme'))
    .map((name) => join(root, 'node_modules', '.pnpm', name, 'node_modules', '@deepseek-ai', 'dsh-client-ui-theme', 'src', 'styles', 'design-platform.css')),
]
const themePath = themeCandidates.find((path) => existsSync(path))
if (themePath === undefined) throw new Error('the installed DSH theme package was not found')
const themeCss = readFileSync(
  themePath,
  'utf8',
)

const harnessCss = `
html, body { margin: 0; width: 100%; min-height: 100%; }
body { font-family: "Segoe UI Variable Text", "Segoe UI", "Microsoft YaHei UI", "Noto Sans", sans-serif; }
#root { min-height: 100vh; }
html[data-windows-titlebar] {
  --dsh-windows-titlebar-height: 40px;
  --dsh-frame-top-clearance: 40px;
  --dsh-frame-chrome-top: 40px;
  --dsh-frame-overlay-top: 60px;
}
`

const entry = join(artifacts, 'ui-harness-entry.tsx')
await writeFile(entry, readFileSync(join(root, 'scripts', 'ui-harness.tsx'), 'utf8'), 'utf8')
await build({
  absWorkingDir: root,
  entryPoints: [entry],
  outfile: join(artifacts, 'ui-harness.js'),
  bundle: true,
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
})
await writeFile(join(artifacts, 'ui-harness.html'), `<!doctype html>
<html lang="zh" data-windows-titlebar><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Skill center harness</title><style>${themeCss}\n${harnessCss}</style></head>
<body><div id="root"></div><script src="./ui-harness.js"></script></body></html>`, 'utf8')

const browserCandidates = [
  process.env.LSC_BROWSER_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
].filter(Boolean)
const browserPath = browserCandidates.find((path) => existsSync(path))
if (browserPath === undefined) {
  throw new Error('No Chromium browser found for UI review. Set LSC_BROWSER_PATH to an Edge/Chrome/Chromium executable.')
}
const browser = await chromium.launch({
  executablePath: browserPath,
  headless: true,
  args: ['--no-sandbox', '--disable-gpu'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 950 }, deviceScaleFactor: 1 })
  page.on('console', (message) => { if (message.type() === 'error') console.log('BROWSER ERROR:', message.text()) })
  page.on('pageerror', (error) => console.log('PAGE ERROR:', error.message))
  await page.goto('file:///' + join(artifacts, 'ui-harness.html').replaceAll('\\', '/'), { waitUntil: 'load' })
  await page.getByText('拷问式思路压测').first().waitFor()
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(artifacts, 'ui-list-zh.png'), fullPage: false })
  console.log('light list layout', await page.evaluate(() => ({
    viewport: innerWidth,
    docScrollWidth: document.documentElement.scrollWidth,
    rows: document.querySelectorAll('.lsc-skill-row').length,
    rowOverflow: [...document.querySelectorAll('.lsc-skill-row')].some((el) => el.scrollWidth > el.clientWidth + 1),
    pageTopPadding: getComputedStyle(document.querySelector('.lsc-page')).paddingTop,
  })))

  await page.getByText('拷问式思路压测').first().click()
  await page.getByRole('dialog', { name: '技能详情' }).waitFor()
  await page.waitForTimeout(200)
  await page.screenshot({ path: join(artifacts, 'ui-detail-zh.png'), fullPage: false })

  await page.evaluate(() => {
    const brand = document.createElement('div')
    brand.id = 'fake-dsh-brand'
    brand.textContent = 'DeepSeek Harness'
    brand.style.cssText = 'position:fixed;top:46px;left:22px;z-index:50;font:600 20px "Segoe UI",sans-serif;color:var(--dsw-alias-label-primary);pointer-events:none;'
    document.body.appendChild(brand)
  })
  await page.getByRole('button', { name: '编辑 SKILL.md' }).click()
  await page.getByRole('dialog', { name: '编辑 SKILL.md' }).waitFor()
  await page.waitForTimeout(200)
  console.log('editor layer', await page.evaluate(() => {
    const backdrop = document.querySelector('.lsc-editor-backdrop')
    const head = document.querySelector('.lsc-editor-head')
    const point = document.elementFromPoint(70, 58)
    return {
      portaledToBody: backdrop?.parentElement === document.body,
      backdropTop: backdrop?.getBoundingClientRect().top,
      editorHead: head?.getBoundingClientRect().toJSON(),
      topHitIsOverlay: point?.closest('.lsc-editor-backdrop') !== null,
      topLevelZIndex: backdrop ? getComputedStyle(backdrop).zIndex : null,
      docScrollWidth: document.documentElement.scrollWidth,
    }
  }))
  await page.screenshot({ path: join(artifacts, 'ui-editor-zh.png'), fullPage: false })

  await page.getByRole('button', { name: '翻译全文' }).click()
  await page.getByText('只读译文预览').first().waitFor()
  await page.waitForTimeout(200)
  await page.screenshot({ path: join(artifacts, 'ui-translation-zh.png'), fullPage: false })
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: '编辑 SKILL.md' }).waitFor({ state: 'detached' })
  await page.getByRole('dialog', { name: '技能详情' }).getByRole('button', { name: '关闭' }).click()
  await page.evaluate(() => document.getElementById('fake-dsh-brand')?.remove())
  await page.waitForTimeout(200)

  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
  await page.waitForTimeout(200)
  await page.screenshot({ path: join(artifacts, 'ui-list-zh-dark.png'), fullPage: false })

  await page.locator('.lsc-skill-row').filter({ hasText: 'grilling' }).first().click()
  await page.getByRole('dialog', { name: '技能详情' }).waitFor()
  await page.getByRole('button', { name: '编辑 SKILL.md' }).click()
  await page.getByRole('dialog', { name: '编辑 SKILL.md' }).waitFor()
  await page.waitForTimeout(200)
  await page.screenshot({ path: join(artifacts, 'ui-editor-zh-dark.png'), fullPage: false })
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: '编辑 SKILL.md' }).waitFor({ state: 'detached' })
  await page.getByRole('dialog', { name: '技能详情' }).getByRole('button', { name: '关闭' }).click()
  await page.waitForTimeout(150)

  await page.evaluate(() => window.__lscSetLocale('en'))
  await page.getByRole('heading', { name: 'Skill center', exact: true }).waitFor()
  await page.waitForTimeout(150)
  await page.screenshot({ path: join(artifacts, 'ui-list-en-dark.png'), fullPage: false })
  console.log('english heading:', await page.locator('h1').first().textContent())

  await page.evaluate(() => {
    document.body.removeAttribute('data-ds-dark-theme')
    window.__lscSetLocale('zh')
  })
  await page.setViewportSize({ width: 430, height: 840 })
  await page.waitForTimeout(200)
  await page.screenshot({ path: join(artifacts, 'ui-list-zh-mobile.png'), fullPage: false })
  console.log('mobile layout', await page.evaluate(() => ({
    viewport: innerWidth,
    docScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    overflowers: [...document.querySelectorAll('body *')]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.right > innerWidth + 0.5 && r.width > 0)
      .slice(0, 12)
      .map(({ el, r }) => ({
        tag: el.tagName,
        cls: typeof el.className === 'string' ? el.className : '',
        left: Math.round(r.left),
        right: Math.round(r.right),
        width: Math.round(r.width),
        parent: el.parentElement && (typeof el.parentElement.className === 'string' ? el.parentElement.className : el.parentElement.tagName),
      })),
  })))

  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
  await page.waitForTimeout(150)
  await page.screenshot({ path: join(artifacts, 'ui-list-zh-mobile-dark.png'), fullPage: false })
} finally {
  await browser.close()
}
