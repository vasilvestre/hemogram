# hemogram

A complete count of your repositories, for your coding agents. Written in [Blood](https://github.com/anomalyco/blood).

An agent knows the repository it is in and nothing about the others. hemogram keeps one line per repository:
languages, stack, versions, test commands, last commit. The agent reads the line instead of opening every folder.

```console
$ hemogram sylius
# path | last commit | languages | stack | tests | note from the user. The repository wins.
work/acme/shop | 2026-12-08 | PHP, Twig, JavaScript | PHP ^8.3, Sylius 2.3.4, Symfony 7.4.24 | make test, phpunit | live, two sites
```

It reads your repositories and never writes in them. It does not use the network.

## Install

You need Linux and git. The [releases](https://github.com/vasilvestre/hemogram/releases) have a static binary for x64 and arm64:

```sh
curl -fsSL https://github.com/vasilvestre/hemogram/releases/latest/download/hemogram-linux-x64.tar.gz | tar -xz hemogram
```

Or build it with Blood 0.0.22: clone this repository, then `blood build --release -o hemogram`.

Put `hemogram` in your `PATH`, then run `hemogram scan ~/projects`. Run it again when you like, or every day from a timer.
Each scan replaces the index, so name all your folders in one command.

## Use

| Command | What it does |
| --- | --- |
| `hemogram scan ROOT..` | Rebuild the index from the repositories under these folders |
| `hemogram [DIR] [WORDS..]` | List the projects visible from `DIR` that match every word |
| `hemogram missing [DIR]` | List the visible projects that have no note |
| `hemogram note DIR TEXT` | Add or replace the note of a project |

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

For `CLAUDE.md` or `AGENTS.md`:

> Before searching across projects, run `hemogram . <words>`. If the current project has no note, you may ask the user once,
> at the end of the task, what it is for and whether it is still alive, and save the answer with `hemogram note . "<answer>"`.
> If they skip the question, do not ask again.

## Limits

- Repositories up to four folders below a root. Worktrees and submodules are left out.
- Manifests at the top of a repository or one folder down.
- PHP packages show the installed version, from `composer.lock`. The others show the version asked for.

## Release

Change `VERSION` in `src/app.blood`, commit, then push the tag `vX.Y.Z`. The workflow builds, tests and publishes the archives.

## License

MIT
