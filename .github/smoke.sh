#!/bin/sh
# The real binary on real repositories: the unit tests do not run git or find.
set -eu
bin=$(realpath "$1")
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export HOME="$work" HEMOGRAM_DIR="$work/data"
for p in work/acme/shop work/globex/shop oss/tool; do
  git init -q "$work/$p"
  echo '{"scripts": {"test": "x"}, "dependencies": {"react": "^19.0.0"}}' > "$work/$p/package.json"
  mkdir "$work/$p/docker" && echo 'FROM scratch' > "$work/$p/docker/Dockerfile"
  git -C "$work/$p" add .
  git -C "$work/$p" -c user.name=ci -c user.email=ci@example.com commit -qm first
done
test "$("$bin" scan "$work/work" "$work/oss")" = "3 projects"
printf 'work/acme* work/acme\nwork/globex* work/globex\n' > "$HEMOGRAM_DIR/scopes"
cd "$work/work/acme/shop"
"$bin" note . "still alive"
"$bin" scan "$work/work" "$work/oss" > /dev/null
"$bin" react > out
cat out
grep -q '^work/acme/shop .*Docker, React ^19.0.0 | npm test |  | still alive$' out
grep -q '^oss/tool ' out
if grep -q globex out; then echo "a neighbour leaked"; exit 1; fi
"$bin" review "$work" > all
cat all
grep -q '^## No note: work/globex$' all
if grep -q '^work/acme/shop |' all; then echo "a project with a note was listed"; exit 1; fi
test "$(grep -A9 '^## No origin' all | grep -c shop)" = 2
if "$bin" ./missing-folder 2> /dev/null; then echo "a missing folder was accepted"; exit 1; fi
if "$bin" react --all 2> /dev/null; then echo "an unknown option was accepted"; exit 1; fi

git init -q --bare "$work/remote.git"
git -C "$work/work/acme/shop" remote add origin "$work/remote.git"
git -C "$work/oss/tool" remote add origin "$work/gone.git"
"$bin" scan "$work/work" "$work/oss" > /dev/null
"$bin" still > out
cat out
grep -q '^work/acme/shop .* | npm test | .*/remote | still alive$' out
"$bin" review "$work" > online
cat online
grep -A1 '^## Origin does not answer' online | grep -q '^oss/tool$'
if grep -A1 '^## Origin does not answer' online | grep -q 'work/acme/shop'; then echo "an origin that answers was reported"; exit 1; fi
