// OpenCode plugin: adds the hemogram skill, the same file Claude Code reads, and one line of instructions.
// The line is there because some models see the skill, do not open it, and search every folder anyway.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = fileURLToPath(new URL('../skills/hemogram/SKILL.md', import.meta.url))

export function loadSkill() {
  const [, head, content] = /^---\n([\s\S]*?)\n---\n+([\s\S]*)$/.exec(readFileSync(path, 'utf8'))
  const description = /^description: (.+)$/m.exec(head)[1]
  return { id: 'hemogram', name: 'hemogram', description, path, content }
}

export const LINE =
  "To find something across the user's local repositories, first run `hemogram WORDS` (for example `hemogram react`): " +
  'it lists the matching projects with their stack, versions and test commands. ' +
  'These facts were read from the manifests: answer from them, and search the folders only for what is missing. The hemogram skill has the details.'

export default {
  id: 'vasilvestre.hemogram',
  async setup(ctx) {
    const skill = loadSkill()
    await ctx.skill.transform((editor) => {
      // A copy the user installed by hand wins.
      if (!editor.list().some((known) => known.id === skill.id)) editor.add(skill)
    })
    await ctx.session.hook('context', (event) => {
      event.system.push({ type: 'text', text: LINE })
    })
  },
}
