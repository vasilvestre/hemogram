import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import plugin, { LINE } from './index.js'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

async function added(known) {
  const out = []
  const system = []
  await plugin.setup({
    skill: { transform: async (f) => f({ list: () => known, add: (s) => out.push(s) }) },
    session: { hook: async (_name, f) => f({ system }) },
  })
  assert.deepEqual(system, [{ type: 'text', text: LINE }])
  return out
}

test('adds the skill once', async () => {
  const [skill, ...rest] = await added([])
  assert.equal(rest.length, 0)
  assert.match(skill.description, /other local repositories/)
  assert.ok(skill.content.startsWith('# hemogram'))
  assert.deepEqual(await added([{ id: 'hemogram' }]), [])
})

test('the command and both plugins have the same version', () => {
  const version = /VERSION: str = "(.+)"/.exec(read('src/app.blood'))[1]
  assert.equal(JSON.parse(read('package.json')).version, version)
  assert.equal(JSON.parse(read('.claude-plugin/plugin.json')).version, version)
})
