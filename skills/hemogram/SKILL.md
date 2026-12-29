---
name: hemogram
description: Look up the user's other local repositories with the hemogram command, instead of searching every folder. Use when a question or a task reaches beyond the current repository - which of my projects use X, where have I done this before, which version does another project run, how are its tests started, is a project still alive - or when the user mentions hemogram or asks to save a note about a project.
---

# hemogram

hemogram keeps one line of facts per local repository. One command answers in milliseconds what a search across folders answers slowly.

## Look up

Run it from the current repository. Every word must match; case does not count.

```bash
hemogram sylius          # projects that mention sylius
hemogram react "npm test"
hemogram                 # all of them, one line each
```

Columns: path from the home folder, last commit, languages, stack, tests, the remote origin, the user's note.
The origin column is the host and repository, for example `github.com/me/tool`; it is empty when there is no origin.
Read it to know where a project lives instead of looping over `git remote` or `gh` yourself.

- For a question about stack, versions or tests, the line is the answer: it was read from the manifests. No need to open them again.
  Open the files before you change something, or when a detail matters and the last scan may be old.
- The index knows languages, main frameworks, versions and test commands. It does not know features or file contents.
  For "where did I do X", use it to pick likely projects, then search inside those only.
- PHP versions are the installed ones. The others are the ones asked for in the manifest.
- The last line can say that some projects belong to other scopes. That is on purpose: another client's work.
  Say how many were left out if it matters. Do not go around it by reading the index file or running from another folder.

If the command is missing or there is no index, say so and search the usual way. Do not install it or scan without the user's word.
Do not run `hemogram update` without the user's word.

## Notes

A note says what no file says: what the project is for, whether it is alive. Notes are optional.

- When the user tells you such a thing, offer to save it: `hemogram note . "live, two sites"`. A new note replaces the old one.
- When a task in a project ends and `hemogram missing .` lists that project, you may ask once, in one short sentence.
  If the user skips the question, drop it: do not ask again and do not write a note to say so.
- Never put a secret in a note.
