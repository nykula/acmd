#!/usr/bin/env gjs
/*
Show uncovered lines, given an lcov report file.

Thanks to:

Node.js developers for --experimental-test-coverage, the experience
of which I want to replicate.

Gjs developers for making it possible to export an lcov report file,
which gives me something to work on.

Dav Glass for lcov-parse, and azu for lcov-summary, which do similar
thing to what I want, but using Node.js.
*/
const path = String(new Error().stack).replace(/^.*?@(.*):[\s\S]*/, "$1");
const dirname = imports.gi.Gio.File.new_for_path(path)
  .resolve_relative_path("../..")
  .get_path();
imports.searchPath.push(dirname);
new imports["src"]["lib"]["Require"]["Require"]().require();

const Gio = require("gi://Gio");

/**
 * @typedef Record
 * @property {{ details: { block: number, branch: number, line: number, taken: number }[], found: number, hit: number }} branches
 * @property {{ details: { hit: number, line: number, name: string }[], found: number, hit: number }} functions
 * @property {{ details: { hit: number, line: number }[], found: number, hit: number }} lines
 * @property {string} sourceFile
 * @property {string} name
 */

/** @type {Record} */
let record = {
  branches: { details: [], found: 0, hit: 0 },
  functions: { details: [], found: 0, hit: 0 },
  lines: { details: [], found: 0, hit: 0 },
  name: "",
  sourceFile: "",
};
/** @type {Record[]} */
const records = [];

/** @type {any} */
const [, contents] = Gio.File.new_for_path(String(ARGV[0])).load_contents(null);
for (const line of new TextDecoder("utf-8").decode(contents).split(/\n/)) {
  const [type, ...parts] = line.split(/[:,]/);
  switch (type) {
    case "BRDA":
      record.branches.details.push({
        block: Number(parts[1]),
        branch: Number(parts[2]),
        line: Number(parts[0]),
        taken: Number(parts[3]) || 0,
      });
      break;
    case "BRF":
      record.branches.found = Number(parts[0]);
      break;
    case "BRH":
      record.branches.hit = Number(parts[0]);
      break;
    case "DA":
      record.lines.details.push({
        hit: Number(parts[1]),
        line: Number(parts[0]),
      });
      break;
    case "end_of_record":
      records.push(record);
      record = {
        branches: { details: [], found: 0, hit: 0 },
        functions: { details: [], found: 0, hit: 0 },
        lines: { details: [], found: 0, hit: 0 },
        name: "",
        sourceFile: "",
      };
      break;
    case "FN":
      record.functions.details.push({
        hit: 0,
        line: Number(parts[0]),
        name: String(parts[1]),
      });
      break;
    case "FNDA":
      for (const details of record.functions.details) {
        if (details.name == parts[1] && !details.hit) {
          details.hit = Number(parts[0]);
          break;
        }
      }
      break;
    case "FNF":
      record.functions.found = Number(parts[0]);
      break;
    case "FNH":
      record.functions.hit = Number(parts[0]);
      break;
    case "LF":
      record.lines.found = Number(parts[0]);
      break;
    case "LH":
      record.lines.hit = Number(parts[0]);
      break;
    case "SF":
      record.sourceFile = String(parts[0]);
      break;
    case "TN":
      record.name = String(parts[0]);
      break;
  }
}

/** @param {{ found: number, hit: number }} props */
function percent({ found, hit }) {
  return found ? Math.floor((hit / found) * 100) : 100;
}

const output = ["line%\tbranch%\tfuncs%\tfile\tuncovered lines\t"];
for (const { branches, functions, lines, sourceFile } of records.sort((a, b) =>
  a.sourceFile > b.sourceFile ? 1 : a.sourceFile < b.sourceFile ? -1 : 0,
)) {
  if (!/Fun|Require|test/.test(sourceFile)) {
    const uncovered = lines.details
      .filter(({ hit }) => !hit)
      .map(({ line }) => ({ first: line, last: line }));
    for (let i = uncovered.length; i > 0; i--) {
      const current = uncovered[i];
      const previous = uncovered[i - 1];
      if (
        current &&
        previous &&
        previous.last == previous.first &&
        previous.last == current.first - 1
      ) {
        previous.last = current.last;
        uncovered.splice(i, 1);
      }
    }
    output.push(
      [
        percent(lines),
        percent(branches),
        percent(functions),
        sourceFile.replace(/.+\/(coverage|src)\//, ""),
        uncovered
          .map(({ first, last }) => (first == last ? last : `${first}-${last}`))
          .join(" "),
      ].join("\t"),
    );
  }
}
// @ts-ignore No need for Gjs console.log complexity.
print(output.join("\n"));
