import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { languageRules, oursOf, parseLanguages, skipRules, techRules } from './sources.mjs'

test('an extension shared by two languages is left out', () => {
  const yml = `---
Kotlin:
  type: programming
  extensions:
  - ".kt"
  - ".x"
Other:
  type: programming
  extensions:
  - ".x"
TSX:
  type: programming
  group: TypeScript
  extensions:
  - ".tsx"
TypeScript:
  type: programming
  extensions:
  - ".ts"
GCC:
  type: programming
  extensions:
  - ".md"
Markdown:
  type: prose
  extensions:
  - ".md"
XML:
  type: data
  extensions:
  - ".ts"
  filenames:
  - App.config
`
  assert.deepEqual(languageRules(parseLanguages(yml)), ['lang .kt Kotlin', 'lang .ts TypeScript', 'lang .tsx TypeScript'])
})

test('folders of other people', () => {
  assert.deepEqual(skipRules('- (^|/)node_modules/\n- (^|/)[Tt]ests?/fixtures/\n- (^|/)[Vv]+endor/\n- (\\.|-)min\\.js$\n'),
    ['skip Test/fixtures', 'skip Tests/fixtures', 'skip Vendor', 'skip node_modules', 'skip test/fixtures', 'skip tests/fixtures', 'skip vendor'])
})

test('our table wins, and gives its names', () => {
  const file = (name, deps) => `register({\n  name: '${name}',\n  dependencies: [\n${deps.map(([t, n]) => `    { type: '${t}', name: '${n}' },`).join('\n')}\n  ],\n});`
  const ours = ['npm pg ~PostgreSQL', 'npm @sentry/* ~Sentry', 'image postgres* PostgreSQL']
  assert.deepEqual(techRules([
    ['db', file('Postgres', [['npm', 'pg'], ['npm', 'postgres'], ['docker', 'x/postgres-ha'], ['docker', 'x/agent']])],
    ['monitoring', file('OpenTelemetry', [['npm', '@sentry/opentelemetry'], ['npm', '@opentelemetry/api']])],
    ['iconset', file('Icons', [['npm', 'icons']])],
    ['test', file('Vitest', [['npm', 'vitest']])],
  ], ours), ['npm @opentelemetry/api ~OpenTelemetry', 'npm postgres ~PostgreSQL', 'npm vitest Vitest'])
})

test('the generated table does not repeat ours', () => {
  const read = (f) => oursOf(readFileSync(new URL(`../src/${f}.blood`, import.meta.url), 'utf8')).filter(Boolean)
  const key = (l) => l.split(/\s+/).slice(0, 2).join(' ')
  const mine = new Set(read('rules').filter((l) => !l.startsWith('lang ')).map(key))
  assert.deepEqual(read('data').map(key).filter((k) => mine.has(k)), [])
})
