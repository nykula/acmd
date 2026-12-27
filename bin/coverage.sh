#!/bin/sh
# Runs tests and writes a coverage report.

dir="$(realpath "$(dirname "$0")/..")"

rm -rf "$dir"/coverage

main="$dir"/bin/test.js
if [ ! -z "$1" ]; then
  main="$1"
fi

# Gjs coverage uses absolute paths.
NODE_ENV=development gjs \
  --coverage-prefix="$dir"/src \
  --coverage-output="$dir"/coverage \
  "$main"

gjs "$dir"/bin/coverage.js "$dir"/coverage/coverage.lcov
