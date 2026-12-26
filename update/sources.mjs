// Rebuilds src/data.blood from two public lists, both under the MIT license:
//   github.com/github-linguist/linguist   which extension is which language, and which folders hold other people's code
//   github.com/specfy/stack-analyser      which dependency is which technology
// Run `node update/sources.mjs`, read the diff, run the tests. Our own table, src/rules.blood, always wins.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'

// Not worth a place among the three languages of a project: styles, markup, and what the stack already says.
const NOT_LANGUAGES = new Set(['CSS', 'SCSS', 'Sass', 'Less', 'HTML', 'Roff', 'Makefile', 'Dockerfile', 'Gherkin', 'Procfile', 'MDX'])
// The rest of Specfy is icons, linters, small tools. Its CI, language and package manager rules repeat ours.
const CATEGORIES = new Set(['ai', 'analytics', 'app', 'auth', 'automation', 'cloud', 'cms', 'communication', 'crm', 'db', 'etl', 'framework',
  'hosting', 'maps', 'monitoring', 'network', 'notification', 'orm', 'payment', 'queue', 'saas', 'security', 'ssg', 'storage', 'test', 'tool', 'ui_framework'])
// The version of these is worth showing, when the package is the thing itself: `vitest`, not `@vitest/ui`.
// Elsewhere the dependency is only the client of a service.
const VERSIONED = new Set(['framework', 'orm', 'ssg', 'test', 'tool', 'ui_framework'])
const KINDS = { npm: 'npm', php: 'php', python: 'py', rust: 'rs', golang: 'go', ruby: 'rb', docker: 'image' }
// Symfony brings Twig everywhere, and Google or Microsoft say nothing about a project.
const NOT_TECHS = new Set(['Twig', 'Google', 'Microsoft', 'Apple', 'Testing Library', 'GitHub', 'PHPUnit'])

const work = mkdtempSync(join(tmpdir(), 'hemogram-'))
function fetch(repo, folder) {
  const dir = join(work, basename(repo))
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim()
  git('clone', '-q', '--depth', '1', '--filter=blob:none', '--sparse', `https://github.com/${repo}`, dir)
  git('-C', dir, 'sparse-checkout', 'set', folder)
  return { dir: join(dir, folder), license: readFileSync(join(dir, 'LICENSE'), 'utf8').trim(), from: `${repo} ${git('-C', dir, 'log', '-1', '--format=%h %cs')}` }
}

/** languages.yml is regular: a name, then `key: value` or `key:` and a list. */
export function parseLanguages(yml) {
  const all = []
  let key
  for (const line of yml.split('\n')) {
    let m
    if ((m = line.match(/^(\S.*):$/)) && line !== '---') all.push({ name: unquote(m[1]), extensions: [], filenames: [] })
    else if ((m = line.match(/^ {2}(\w+):(?: (.+))?$/))) { key = m[1]; if (m[2] && all.length) all.at(-1)[key] = unquote(m[2]) }
    else if ((m = line.match(/^ {2}- (.+)$/)) && (key === 'extensions' || key === 'filenames')) all.at(-1)[key].push(unquote(m[1]))
  }
  return all
}
const unquote = (s) => s.replace(/^(["'])(.*)\1$/, '$2')

/** Extensions and file names that belong to one language only. Markdown owns .md, so GCC does not get it;
 * Data formats do not count: XML also claims .ts, and Gerber images claim .sol. */
export function languageRules(all) {
  const types = new Map(all.map((l) => [l.name, l.type]))
  const owners = new Map()
  const code = new Set()
  for (const l of all) {
    if (l.type === 'data') continue
    const label = types.get(l.group) === 'programming' ? l.group : l.name
    if (l.type === 'programming' || l.type === 'markup') code.add(label)
    for (const f of [...l.extensions.map((e) => e.toLowerCase()), ...l.filenames]) owners.set(f, (owners.get(f) ?? new Set()).add(label))
  }
  return [...owners].filter(([f, o]) => o.size === 1 && code.has([...o][0]) && !/\s/.test(f) && !NOT_LANGUAGES.has([...o][0]))
    .map(([f, o]) => `lang ${f} ${[...o][0]}`).sort()
}

/** Whole folders only, `tests/fixtures` or `node_modules`: the patterns made of plain names. The others are left out. */
export function skipRules(yml) {
  const out = new Set()
  for (const m of yml.matchAll(/^- (.+)$/gm)) {
    const p = unquote(m[1]).match(/^\(\^\|\/\)(.+)\/$/)
    if (!p) continue
    let names = [p[1].replaceAll('\\.', '.').replaceAll(']+', ']')]
    const expand = (re, f) => { while (names.some((n) => re.test(n))) names = names.flatMap((n) => { const x = n.match(re); return x ? f(x).map((y) => n.replace(x[0], y)) : [n] }) }
    expand(/\(([^()]+)\)\?/, (x) => ['', x[1]])
    expand(/\(([^()]+)\)/, (x) => x[1].split('|'))
    expand(/\[([A-Za-z]+)\]/, (x) => [...x[1]])
    expand(/([a-z_])\?/, (x) => ['', x[1]])
    for (const n of names) if (/^[\w.-]+(\/[\w.-]+)?$/.test(n)) out.add(`skip ${n}`)
  }
  return [...out].sort()
}

const glob = (p, s) => new RegExp('^' + p.split('*').map((x) => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(s)

/** `files`: the Specfy sources, as [category, text]. `ours`: the lines of src/rules.blood. */
export function techRules(files, ours) {
  const mine = ours.map((l) => l.match(/^(\S+)\s+(\S+)\s+(.+)$/)).filter(Boolean).map(([, kind, pattern, label]) => ({ kind, pattern, label }))
  const labels = new Map(mine.filter((r) => r.kind !== 'test').map((r) => [r.label.replace('~', '').toLowerCase(), r.label.replace('~', '')]))
  const out = new Map()
  for (const [category, text] of files) {
    const name = text.match(/^ {2}name: '([^']+)'/m)?.[1]
    if (!name || !CATEGORIES.has(category) || NOT_TECHS.has(name)) continue
    const deps = [...text.matchAll(/type: '(\w+)',\s*name: '([^']+)'/g)].filter(([, t]) => KINDS[t]).map(([, t, n]) => ({ kind: KINDS[t], n: t === 'python' ? n.toLowerCase() : n }))
    const known = deps.map((d) => mine.find((r) => r.kind === d.kind && glob(r.pattern, d.n)))
    // Specfy says Postgres, we say PostgreSQL: a dependency we both know tells it is the same thing.
    const label = labels.get(name.toLowerCase()) ?? known.find((r, i) => r?.pattern === deps[i].n)?.label.replace('~', '') ?? name
    deps.forEach((d, i) => {
      if (known[i] || /\s/.test(d.n) || d.n.includes('opentelemetry/instrumentation')) return
      let n = d.n
      const flat = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
      if (d.kind === 'image') {
        // We drop the owner of an image. `grafana/agent` would become `agent`, which can be anything.
        n = basename(n)
        if (/(exporter|cli|action|release|configurator|auth)$/.test(n)) return
        if (n !== d.n && !flat(n).includes(flat(name))) return
        if (mine.some((r) => r.kind === 'image' && glob(r.pattern, n))) return
      }
      const key = `${d.kind} ${n}`
      if (!out.has(key)) out.set(key, `${key} ${d.kind === 'image' || (VERSIONED.has(category) && flat(basename(d.n)) === flat(name)) ? '' : '~'}${label}`)
    })
  }
  return [...out.values()].sort()
}

export const oursOf = (blood) => blood.slice(blood.indexOf('r#"') + 3, blood.indexOf('"#')).split('\n')

if (process.argv[1] === import.meta.filename) {
  try {
    const src = join(dirname(import.meta.dirname), 'src')
    const linguist = fetch('github-linguist/linguist', 'lib/linguist')
    const specfy = fetch('specfy/stack-analyser', 'src/rules')
    const files = readdirSync(specfy.dir, { recursive: true }).filter((f) => f.endsWith('.ts') && f.includes('/') && !f.includes('__')).sort()
      .map((f) => [dirname(f), readFileSync(join(specfy.dir, f), 'utf8')])
    const lang = languageRules(parseLanguages(readFileSync(join(linguist.dir, 'languages.yml'), 'utf8')))
    const skip = skipRules(readFileSync(join(linguist.dir, 'vendor.yml'), 'utf8'))
    const tech = techRules(files, oursOf(readFileSync(join(src, 'rules.blood'), 'utf8')))
    if (lang.length < 500 || skip.length < 20 || tech.length < 500) throw new Error(`too few rules: ${lang.length} ${skip.length} ${tech.length}. Did a source change its format?`)
    writeFileSync(join(src, 'data.blood'), `namespace data;

/// Generated by update/sources.mjs. Do not edit: a line in src/rules.blood wins over a line here.
///   ${linguist.from}, MIT, Copyright (c) 2017 GitHub, Inc.
///   ${specfy.from}, MIT, Copyright (c) 2023 Specfy (https://www.specfy.io)
/// Both licenses are in LICENSE-DATA.
pub const TABLE: str = r#"
${[...lang, ...skip, ...tech].join('\n')}
"#
`)
    writeFileSync(join(src, '../LICENSE-DATA'), [linguist, specfy].map((x) => `src/data.blood holds data from github.com/${x.from}\n\n${x.license}\n`).join('\n---\n\n'))
    console.log(`${lang.length} languages, ${skip.length} folders to skip, ${tech.length} dependencies`)
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}
