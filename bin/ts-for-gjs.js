#!/usr/bin/env gjs
/*
Generate TypeScript definitions for Gtk-4.0 GObject repository and its dependencies.

Thanks to:

Sam Jansen for ts-for-gjs (former project name, mine is a tribute), a more
complex definition generator, powered by Node.js, that I once used and to
which I contributed fixes.

Yusuke Kawasaki for from-xml, an XML parser in pure JS that's more
universal than what I have here.
*/
const path = String(new Error().stack).replace(/^.*?@(.*):[\s\S]*/, "$1");
const dirname = imports.gi.Gio.File.new_for_path(path)
  .resolve_relative_path("../..")
  .get_path();
imports.searchPath.push(dirname);
new imports["src"]["lib"]["Require"]["Require"]().require();
new imports["src"]["lib"]["GtkDom"]["GtkDom"]().require();

const Gio = require("gi://Gio");

/**
 * @param {{ code: string[]; name: string }} props
 * @param {{ [name: string]: number }} localNames
 */
function deduplicate({ code, name }, localNames) {
  if (!code.length || localNames[name]) {
    return [];
  }
  localNames[name] = 1;
  return code;
}

/** @param {string} name */
function fixName(name, allowQuotes = false) {
  return name == "arguments" ||
    name == "eval" ||
    name == "function" ||
    name == "in"
    ? allowQuotes
      ? `"${name}"`
      : `${name}_`
    : name.replace(/-/g, "_");
}

/**
 * @typedef GiType
 * @property {string} [c_type]
 * @property {string} name
 */

/**
 * @typedef GiArray
 * @property {string} length
 * @property {GiType[]} [type]
 */

/**
 * @typedef GiVariable
 * @property {string} [fullName]
 * @property {GiRepository} [repository]
 * @property {string} [allow_none]
 * @property {string} [closure]
 * @property {string} [destroy]
 * @property {string} [direction]
 * @property {string} [introspectable]
 * @property {string} name
 * @property {string} [nullable]
 * @property {string} [private]
 * @property {string} [writable]
 * @property {GiType[]} [type]
 * @property {GiArray[]} [array]
 */

/**
 * @typedef GiFunction
 * @property {string} [fullName]
 * @property {GiRepository} [repository]
 * @property {string} [shadowed_by]
 * @property {string} [introspectable]
 * @property {string} name
 * @property {string} [shadows]
 * @property {{ parameter?: GiVariable[] }[]} [parameters]
 * @property {GiVariable[]} return_value
 */

/**
 * @typedef GiInterface
 * @property {string} [fullName]
 * @property {GiRepository} [repository]
 * @property {string} [glib_is_gtype_struct_for]
 * @property {string} name
 * @property {string} [parent]
 * @property {GiFunction[]} [glib_signal]
 * @property {(GiFunction | Function)[] | Function} [constructor]
 * @property {GiVariable[]} [field]
 * @property {GiFunction[]} [function]
 * @property {{name: string}[]} [implements]
 * @property {GiFunction[]} [method]
 * @property {GiVariable[]} [property]
 */

/**
 * @typedef GiEnumeration
 * @property {string} [fullName]
 * @property {GiRepository} [repository]
 * @property {string} name
 * @property {string} [introspectable]
 * @property {{ name: string }[]} member
 */

/**
 * @typedef GiNamespace
 * @property {string} name
 * @property {string} version
 * @property {{ fullName: string?, introspectable?: string, name: string, repository?: GiRepository }[]} [alias]
 * @property {GiEnumeration[]} [bitfield]
 * @property {GiFunction[]} [callback]
 * @property {GiInterface[]} [class]
 * @property {GiVariable[]} [constant]
 * @property {GiEnumeration[]} [enumeration]
 * @property {GiFunction[]} [function]
 * @property {GiInterface[]} [interface]
 * @property {GiInterface[]} [record]
 */

/** @param {string | undefined} gi */
function giBoolean(gi, fallback = false) {
  return gi ? parseInt(gi) : fallback;
}

/** @param {string} path */
function read(path) {
  /** @type {any} */
  const [, contents] = Gio.File.new_for_path(path).load_contents(null);
  return new TextDecoder("utf-8").decode(contents);
}

/**
 * @param {string} path
 * @param {string} content
 */
function write(path, content) {
  const directory = Gio.File.new_for_path(path).get_parent();
  if (directory) {
    if (!directory.query_exists(null)) {
      directory.make_directory(null);
    }
  }
  Gio.File.new_for_path(path).replace_contents(
    /** @type {any} */ (content),
    null,
    false,
    Gio.FileCreateFlags.REPLACE_DESTINATION,
    null,
  );
}

/** @type {{ [name: string]: any }} */
const symbols = {};

class GiRepository {
  /** @type {string[]} */
  dependencies = [];

  /** @type {GiNamespace} */
  ns = { name: "", version: "" };

  /** @type {string[]} */
  transitiveDependencies = [];

  /**
   * @param {GiInterface} gi
   * @param {(gi: GiInterface) => void} callback
   */
  forEachInterface(gi, callback) {
    this.walkInheritance(gi, callback);
    for (const impl of gi.implements || []) {
      callback(
        symbols[
          impl.name.indexOf(".") == -1
            ? this.ns.name + "." + impl.name
            : impl.name
        ],
      );
    }
  }

  /** @param {{ gi: GiFunction, name: string, prefix: string }} props */
  getConstructor({ gi, name, prefix }) {
    const fun = this.getFunction({ gi: gi, prefix });
    if (
      fun.code.length &&
      this.getParameters(gi).returnType.split(" ")[0] != name
    ) {
      gi.return_value = [{ name: "irrelevant", type: [{ name }] }];
      fun.code = this.getFunction({ gi: gi, prefix }).code;
    }
    return fun;
  }

  /** @param {{ gi: GiFunction, prefix?: string }} props */
  getFunction({ gi, prefix = "" }) {
    const name = gi["shadows"] || gi.name;

    if (
      !giBoolean(gi.introspectable, true) ||
      gi.shadowed_by ||
      name == "break"
    ) {
      return { code: [], name };
    }

    let { outParameters, parameters, returnType } = this.getParameters(gi);

    if (outParameters.length + (returnType == "void" ? 0 : 1) > 1) {
      if (returnType != "void") {
        outParameters.unshift(returnType);
      }
      returnType = `[${outParameters.join(", ")}]`;
    } else if (outParameters[0] && returnType == "void") {
      returnType = outParameters[0];
    }

    return { code: [`${prefix}${name}(${parameters}): ${returnType}`], name };
  }

  /** @param {GiFunction} gi */
  getParameters(gi) {
    const { parameters } = gi;
    const returnValue = gi.return_value[0];
    if (!returnValue) {
      throw new Error();
    }
    const outArrayLength =
      returnValue.array && returnValue.array[0]
        ? Number(returnValue.array[0].length)
        : 0;
    const code = [];
    const outParameters = [];
    if (parameters && parameters[0] && parameters[0].parameter) {
      const skip = outArrayLength
        ? [parameters[0].parameter[outArrayLength]]
        : [];
      for (const parameter of parameters[0].parameter) {
        const array =
          parameter.array && parameter.array[0]
            ? parameter.array[0]
            : undefined;
        if (array) {
          skip.push(parameters[0].parameter[parseInt(array.length)]);
        }
        if (parameter.closure) {
          skip.push(parameters[0].parameter[parseInt(parameter.closure)]);
        }
        if (parameter.destroy) {
          skip.push(parameters[0].parameter[parseInt(parameter.destroy)]);
        }
      }
      for (const parameter of parameters[0].parameter) {
        if (skip.indexOf(parameter) == -1) {
          if (parameter.direction == "out") {
            outParameters.push(this.variableType(parameter));
          } else {
            code.push(
              fixName(parameter.name) +
                (parameter.allow_none &&
                !parameters[0].parameter
                  .slice(parameters[0].parameter.indexOf(parameter))
                  .some(
                    (parameter) =>
                      !skip.includes(parameter) &&
                      !parameter.allow_none &&
                      parameter.direction != "out",
                  )
                  ? "?"
                  : "") +
                `: ${this.variableType(parameter)}`,
            );
          }
        }
      }
    }
    return {
      outParameters,
      parameters: code.join(", "),
      returnType: this.variableType(returnValue),
    };
  }

  /** @param {{ allowQuotes?: boolean, gi: GiVariable, optional?: boolean }} props */
  getVariable({ allowQuotes, gi, optional }) {
    const name = fixName(gi.name, allowQuotes);
    return !giBoolean(gi.introspectable, true) || giBoolean(gi.private)
      ? { code: [], name }
      : {
          code: [`${name}${optional ? "?" : ""}: ${this.variableType(gi)}`],
          name,
        };
  }

  /** @param {GiVariable} gi */
  variableType(gi) {
    let array = "";
    let type = gi.type && gi.type[0] ? gi.type[0] : undefined;
    const collection = gi.array
      ? gi.array
      : type && type.name == "GLib.List"
        ? /** @type {GiArray[]} */ (/** @type {any} */ (gi.type))
        : undefined;
    if (collection && collection[0]) {
      const typeArray = collection[0].type;
      if (!typeArray) {
        return "never";
      }
      if (!typeArray[0]) {
        throw new Error();
      }
      type = typeArray[0];
      array = "[]";
    } else if (!type) {
      return "never";
    }

    const nul =
      gi && (giBoolean(gi.nullable) || giBoolean(gi.allow_none))
        ? " | null"
        : "";

    if (type.name == "none") {
      return "void";
    }
    if (
      /^g(char|double|float|u?(int(8|16|32|64)?|long|short)|s?size|unichar)$/.test(
        type.name,
      ) ||
      type.name == "int32" ||
      type.name == "pid_t" ||
      type.name == "time_t" ||
      type.name == "uid_t"
    ) {
      return "number" + array + nul;
    }
    if (type.name == "gboolean") {
      return "boolean" + array + nul;
    }
    if (
      type.name == "gintptr" ||
      type.name == "gpointer" ||
      type.name == "guintptr"
    ) {
      return "object" + array + nul;
    }
    if (type.name == "filename" || type.name == "utf8") {
      return "string" + array + nul;
    }
    if (type.name == "Bytes" || type.name == "GLib.Bytes") {
      return "Uint8Array<ArrayBuffer>";
    }
    if (
      type.name == "GObject.Value" ||
      type.name == "Mutex" ||
      type.name == "TokenValue" ||
      type.name == "TypeCValue" ||
      type.name == "VaClosureMarshal" ||
      type.name == "_Value__data__union"
    ) {
      return "never";
    }

    if (type.c_type == "GType") {
      return (
        (this.ns.name == "GObject" ? "Type" : "GObject.Type") + array + nul
      );
    }

    const context = (gi.repository || this).ns.name;
    const fullName =
      type.name.indexOf(".") == -1 ? `${context}.${type.name}` : type.name;
    if (!symbols[fullName]) {
      throw new Error(`Bad type ${type.name} in ${context}`);
    }
    return fullName.indexOf(this.ns.name + ".") == 0
      ? fullName.substring(this.ns.name.length + 1) + array + nul
      : fullName + array + nul;
  }

  /**
   * @param {GiInterface} gi
   * @param {(gi: GiInterface) => void} callback
   */
  walkInheritance(gi, callback) {
    callback(gi);
    if (gi.parent) {
      this.walkInheritance(
        symbols[
          gi.parent.indexOf(".") == -1
            ? (gi.repository || this).ns.name + "." + gi.parent
            : gi.parent
        ],
        callback,
      );
    }
  }
}

/**
 * @typedef XmlNode
 * @property {(XmlNode | string)[]} children
 * @property {string} name
 * @property {string} rest
 */
class Xml {
  /**
   * @param {{ [key: string]: any }} object
   * @param {string} key
   * @param {any} value
   */
  static append(object, key, value) {
    object[key] = Array.isArray(object[key])
      ? [...object[key], value]
      : key in object
        ? [object[key], value]
        : [value];
  }

  /** @param {XmlNode} node */
  static object(node) {
    /** @type {{ [key: string]: any }} */
    const object = {};
    for (let part of node.rest.split(/([^\s="]+(?:="[\s\S]*?")?)/)) {
      part = part.trim();
      if (part) {
        const equal = part.indexOf("=");
        object[Xml.snake(part.slice(0, equal))] = part
          .slice(equal + 1)
          .slice(1, -1);
      }
    }
    node.rest = "";
    for (const child of node.children) {
      if (typeof child == "string") {
        Xml.append(object, "", child);
      } else {
        Xml.append(object, child.name, Xml.object(child));
      }
    }
    return object;
  }

  /** @param {string} text */
  static parse(text) {
    const parts = text
      .replace(/<\?[\s\S]*?\?>|<!--[\s\S]*?-->/g, "")
      .replace(/ +\/>/g, ">")
      .split(/<((?:"[^"]*"|[^>])*)>/);
    const open = [];
    /** @type {XmlNode} */
    const root = { children: [], name: "", rest: "" };
    let node = root;
    for (let i = 0; i < parts.length;) {
      let part = parts[i]?.trim();
      if (part) {
        node.children.push(part);
      }
      i++;

      part = parts[i];
      if (part && Xml.snake(part) == "/" + node.name) {
        node = /** @type {XmlNode} */ (/** @type {any} */ (open.pop()));
      } else if (part && part[0] != "!" && part[0] != "?") {
        const selfClosing = part[part.length - 1] == "/";
        if (selfClosing) {
          part = part.slice(0, -1);
        }
        const pos = part.search(/[\s="]/);
        /** @type {XmlNode} */
        const child =
          pos == -1
            ? { children: [], name: Xml.snake(part), rest: "" }
            : {
                children: [],
                name: Xml.snake(part.slice(0, pos)),
                rest: part.slice(pos),
              };
        node.children.push(child);
        if (!selfClosing) {
          open.push(node);
          node = child;
        }
      }
      i++;
    }
    return /** @type {any} */ (Xml.object(root));
  }

  /** @param {string} name */
  static snake(name) {
    return name.replace(/[:-]/g, "_");
  }
}

/** @type {{ [key: string]: GiRepository }} */
const repositories = {};
const queue = ["Gtk-4.0"];
while (queue.length) {
  const repository =
    /** @type {{ include?: { name: string; version: string }[], namespace: GiNamespace[] }} */ (
      Xml.parse(read(`/usr/local/share/gir-1.0/${queue.shift()}.gir`))
        .repository[0]
    );
  const gi = new GiRepository();
  for (const include of repository.include || []) {
    gi.dependencies.unshift(`${include.name}-${include.version}`);
  }
  if (repository.namespace && repository.namespace[0]) {
    gi.ns = repository.namespace[0];
  }
  repositories[`${gi.ns.name}-${gi.ns.version}`] = gi;
  for (const dependency of gi.dependencies) {
    if (!repositories[dependency] && !queue.includes(dependency)) {
      queue.unshift(dependency);
    }
  }
}

for (const repository of Object.values(repositories)) {
  for (const x of [
    ...(repository.ns.alias || []),
    ...(repository.ns.bitfield || []),
    ...(repository.ns.callback || []),
    ...(repository.ns.class || []),
    ...(repository.ns.constant || []),
    ...(repository.ns.enumeration || []),
    ...(repository.ns.function || []),
    ...(repository.ns.interface || []),
    ...(repository.ns.record || []),
  ]) {
    x.fullName = `${repository.ns.name}.${x.name}`;
    x.repository = repository;
    symbols[x.fullName] = x;
  }
  for (const iface of [
    ...(repository.ns.class || []),
    ...(repository.ns.record || []),
    ...(repository.ns.interface || []),
  ]) {
    for (const fun of [
      ...(iface.function || []),
      ...(iface.method || []),
      ...(iface.glib_signal || []),
    ]) {
      for (const parameters of fun.parameters || []) {
        for (const parameter of parameters.parameter || []) {
          parameter.fullName = `${fun.fullName}.${parameter.name}`;
          parameter.repository = repository;
        }
      }
      for (const returnValue of fun.return_value || []) {
        returnValue.repository = repository;
      }
    }
    for (const property of [
      ...(iface.field || []),
      ...(iface.property || []),
    ]) {
      property.repository = repository;
    }
  }
}

/** @type {{ [name: string]: string[] }} */
const dependencies = {};
for (const repository of Object.values(repositories)) {
  dependencies[repository.ns.name] = repository.dependencies.map((dependency) =>
    String(dependency.split("-")[0]),
  );
}
/**
 * @param {string} name
 * @param {{ [dependency: string]: number }} map
 */
function walkDependencies(name, map) {
  for (const dependency of dependencies[name] || []) {
    if (!map[dependency]) {
      map[dependency] = 1;
      walkDependencies(dependency, map);
    }
  }
}
for (const repository of Object.values(repositories)) {
  /** @type {{ [dependency: string]: number }} */
  const map = repository.ns.name == "GObject" ? {} : { GObject: 1 };
  walkDependencies(repository.ns.name, map);
  repository.transitiveDependencies = Object.keys(map);
}

const outDir = "src/types";

for (const repository of Object.values(repositories)) {
  /** @type {string[]} */
  let out = [];

  out.push(`declare module 'gi://${repository.ns.name}' {`);

  for (const dependency of repository.transitiveDependencies) {
    const [base] = dependency.split("-");
    out.push(`/// <reference path="${base}.d.ts" />`);
    out.push(`import * as ${base} from 'gi://${base}'`);
  }

  for (const gi of [
    ...(repository.ns.bitfield || []),
    ...(repository.ns.enumeration || []),
  ]) {
    out.push(`export enum ${gi.name} {`);
    for (const member of gi.member) {
      const name = member.name.toUpperCase();
      out.push(/^\d/.test(name) ? `"${name}",` : `${name},`);
    }
    out.push("}");
  }

  for (const gi of repository.ns.constant || []) {
    const { code } = repository.getVariable({ gi });
    if (code) {
      out.push(`export const ${code}`);
    }
  }

  for (const gi of repository.ns.function || []) {
    out = [
      ...out,
      ...repository.getFunction({ gi, prefix: "export function " }).code,
    ];
  }

  for (const gi of repository.ns.callback || []) {
    if (giBoolean(gi.introspectable, true)) {
      const { parameters, returnType } = repository.getParameters(gi);
      out.push(`export interface ${gi.name} {`);
      out.push(`(${parameters}): ${returnType}`);
      out.push("}");
    }
  }

  for (const iface of [
    ...(repository.ns.class || []),
    ...(repository.ns.interface || []),
    ...(repository.ns.record || []),
  ]) {
    let inheritsGObject = false;
    repository.walkInheritance(iface, ({ fullName }) => {
      if (fullName == "GObject.Object") {
        inheritsGObject = true;
      }
    });
    if (!iface.glib_is_gtype_struct_for) {
      /** @type {string[]} */
      let code = [];

      let counter = 0;
      let parent = "";
      repository.walkInheritance(iface, ({ fullName }) => {
        if (counter++ == 1) {
          parent = fullName || "";
        }
      });

      if (parent) {
        const short = parent.split(".");
        if (short[0] == repository.ns.name) {
          parent = String(short[1]);
        }
      }

      if (inheritsGObject) {
        code.push(
          `export interface ${iface.name}_ConstructProps ${parent ? `extends ${parent}_ConstructProps ` : ""}{`,
        );
        /** @type {{ [name: string]: number }} */
        const constructProps = {};
        for (const gi of iface.property || []) {
          code = [
            ...code,
            ...deduplicate(
              repository.getVariable({ allowQuotes: true, gi, optional: true }),
              constructProps,
            ),
          ];
        }
        code.push("}");
      }

      code.push(`export class ${iface.name} {`);

      /** @type {{ [name: string]: number }} */
      const localNames = {};
      repository.walkInheritance(iface, ({ field }) => {
        for (const gi of field || []) {
          code = [
            ...code,
            ...deduplicate(repository.getVariable({ gi }), localNames),
          ];
        }
      });
      repository.forEachInterface(
        iface,
        ({ glib_signal, method, property }) => {
          for (const gi of property || []) {
            code = [
              ...code,
              ...deduplicate(
                repository.getVariable({ allowQuotes: true, gi }),
                localNames,
              ),
            ];
          }
          for (const gi of method || []) {
            code = [
              ...code,
              ...deduplicate(repository.getFunction({ gi }), localNames),
            ];
          }
          for (const gi of glib_signal || []) {
            const { parameters, returnType } = repository.getParameters(gi);
            code.push(
              `connect(signal: "${gi.name}", callback: ((obj: ${iface.name}${parameters ? ", " : ""}${parameters}) => ${returnType})): number`,
            );
          }
        },
      );

      if (inheritsGObject) {
        code.push("connect(signal: string, callback: () => boolean): number");
        code.push("disconnect(id: number): void");
      }

      const construct = Array.isArray(iface.constructor)
        ? iface.constructor.filter((x) => typeof x == "object")
        : [];
      if (inheritsGObject) {
        code.push(`constructor (config?: ${iface.name}_ConstructProps)`);
      } else {
        for (const gi of construct) {
          const fun = repository.getConstructor({
            gi,
            name: iface.name,
            prefix: "static ",
          });
          if (fun.code.length && fun.name == "new") {
            code.push(
              String(fun.code[0])
                .replace("static new", "constructor")
                .replace(/:[^:]+$/, ""),
            );
          }
        }
      }
      for (const gi of construct) {
        code = [
          ...code,
          ...repository.getConstructor({
            gi,
            name: iface.name,
            prefix: "static ",
          }).code,
        ];
      }
      for (const gi of iface.function || []) {
        const fun = repository.getFunction({ gi, prefix: "static " });
        if (fun.name != "new") {
          code = [...code, ...fun.code];
        }
      }

      code.push("}");
      out = [...out, ...code];
    }
  }

  if (repository.ns.name == "GObject") {
    out.push(
      "export function registerClass<T>(info: { GTypeName: string }, implementation: T): T",
    );
  }

  if (repository.ns.name == "GObject") {
    out.push("export interface Type { name: string }");
  }

  out.push(`}`);
  write(`${outDir}/${repository.ns.name}.d.ts`, out.join("\n"));
}

write(
  `${outDir}/index.d.ts`,
  Object.keys(repositories)
    .map((key) => `/// <reference path="${key.split("-")[0]}.d.ts" />`)
    .join("\n") +
    `
declare global {
  const ARGV: string[]
  const imports: {
    [path: string]: any
    console: { interact(): void }
    gi: any
    searchPath: string[]
  }
}
export {}`,
);
