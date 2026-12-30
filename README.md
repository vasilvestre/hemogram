# hemogram

A complete count of your repositories, for your coding agents. Written in [Blood](https://github.com/anomalyco/blood).

An agent knows the repository it is in and nothing about the others. hemogram keeps one line per repository:
languages, stack, versions, test commands, last commit, remote origin. The agent reads the line instead of opening every folder.

```console
$ hemogram sylius
# path | last commit | languages | stack | tests | origin | note from the user. Read from the manifests at the last scan.
work/acme/shop | 2026-12-08 | PHP, Twig, JavaScript | PHP ^8.3, Sylius 2.3.4, Symfony 7.4.24 | make test, phpunit | github.com/acme/shop | live, two sites
```

The origin is the host and repository of `origin`, for example `github.com/acme/shop`. It is empty when there is no origin.

It reads your repositories and never writes in them. A scan does not use the network. `hemogram review` asks each origin whether it still answers; a private repository you cannot access fails that check too. `hemogram update` downloads the latest release.

## Install

You need Linux and git. The [releases](https://github.com/vasilvestre/hemogram/releases) have a static binary for x64 and arm64:

```sh
curl -fsSL https://github.com/vasilvestre/hemogram/releases/latest/download/hemogram-linux-x64.tar.gz | tar -xz hemogram
```

Or build it with Blood 0.0.28: clone this repository, then `blood build --release -o hemogram`.

Put `hemogram` in your `PATH`, then run `hemogram scan ~/projects`. Run it again when you like, or every day from a timer.
Each scan replaces the index, so name all your folders in one command.

To install a newer release, run `hemogram update`. It downloads the latest release for your machine, checks its SHA-256, and replaces the binary.

## Use

| Command | What it does |
| --- | --- |
| `hemogram scan ROOT..` | Rebuild the index from the repositories under these folders |
| `hemogram [DIR] [WORDS..]` | List the projects visible from `DIR` that match every word |
| `hemogram missing [DIR]` | List the visible projects that have no note |
| `hemogram review [DIR]` | For you: every scope under `DIR`, projects without a note, clones of one repository, no origin, origins that do not answer, gone folders |
| `hemogram note DIR TEXT` | Add or replace the note of a project |
| `hemogram update` | Replace the binary with the latest release |

`DIR` is `.`, `..` or anything with a `/`.

The data is in `~/.config/hemogram`, or in `$HEMOGRAM_DIR`: `index.tsv` for the facts, `notes.tsv` for your notes.
A scan never touches the notes. Keep this folder out of public repositories: it lists your projects.

## Scopes

If you work for several clients, an agent working for one should not hear about the others.
Write `~/.config/hemogram/scopes`, one pattern and one scope per line. The first match wins, and `*` also matches `/`.

```
# from your home       scope
work/acme*             work/acme
work/globex*           work/globex
work/*                 work
```

From `work/acme`, you see `work/acme`, `work`, and the projects without a scope. You do not see `work/globex`.
The output says how many projects were left out. This cuts noise; it does not protect anything, since any program can read the file.

## Tell your agents

The repository is also a plugin, for Claude Code and for OpenCode v2. Nothing to add to `CLAUDE.md` or `AGENTS.md`.
Both need the `hemogram` command in the `PATH`.

Claude Code:

```
/plugin install hemogram --marketplace vasilvestre/hemogram
```

OpenCode:

```sh
opencode plugin add github:vasilvestre/hemogram
```

Both add the same [skill](skills/hemogram/SKILL.md). It tells the agent when to use the command, and to ask you for a note
at most once. The OpenCode plugin also adds one line to the instructions, because some models see a skill and do not open it.

## What it recognizes

More than 900 file extensions, and more than 1,500 dependencies: npm, Composer, Python, Cargo, Go, Bundler, NuGet, and the images of
compose files. This comes from two tables:

- [src/rules.blood](src/rules.blood) is ours, written by hand. It always wins.
- [src/data.blood](src/data.blood) is generated from [Linguist](https://github.com/github-linguist/linguist), the list GitHub uses
  for languages, and from [Specfy](https://github.com/specfy/stack-analyser) for technologies.

To refresh the generated one, run `node update/sources.mjs`, read the diff and run the tests. hemogram itself never uses the network.

### Add a framework or a tool

Add one line to `src/rules.blood`. The top of the file says what each kind means.

```
npm  astro      Astro
file fly.toml   Fly.io
```

Something shows up and should not? Give it the label `-`.

### Add a language

Linguist knows most languages, so there is often nothing to do. If yours is missing, or if two languages share its extension,
add it to `src/rules.blood`, with the files that give it away and its usual test command. For Kotlin, that would be:

```
lang .kt                   Kotlin
file settings.gradle.kts   Kotlin
test gradlew               ./gradlew test
```

To also show its frameworks and their versions, hemogram has to read its manifest. In [src/app.blood](src/app.blood):

1. In `ecosystem()`, link the manifest to a new kind: `"libs.versions.toml=kt"`.
2. In `dependencies()`, add a branch for this kind that returns the names and versions.
3. Add the kind to the test "every rule can be used", and a sample manifest to "read the manifests of the other languages".

Your rules can now start with `kt`.

Then check it, on the tests and on your own repositories, without touching your index:

```sh
blood test
npm test
blood build --release -o hemogram
sh .github/smoke.sh ./hemogram
HEMOGRAM_DIR=$(mktemp -d) sh -c './hemogram scan ~/projects && ./hemogram kotlin'
```

Pull requests are welcome.

## Limits

- Repositories up to four folders below a root. Worktrees and submodules are left out.
- Manifests at the top of a repository or up to two folders down, as in `packages/web/package.json`.
- PHP packages show the installed version, from `composer.lock`. The others show the version asked for.
- Code in `vendor`, `node_modules`, `tests/fixtures` and the like does not count in the languages. Neither do CSS, HTML and Makefiles.
- A label only says that a manifest names the package or the image, not that the code uses it.

## Release

Change `VERSION` in `src/app.blood` and the version in `package.json` and `.claude-plugin/plugin.json`, commit, then push the tag `vX.Y.Z`. The workflow builds, tests and publishes the archives.

## License

MIT. The data from Linguist and Specfy is under the MIT license too, see [LICENSE-DATA](LICENSE-DATA).
