// tslint:disable:variable-name

const Gio = require("gi://Gio");
const {
  AppInfoCreateFlags,
  File,
  FileCreateFlags,
  FileQueryInfoFlags,
  SubprocessFlags,
} = Gio;
const GLib = require("gi://GLib");
const { MAXINT32, PRIORITY_DEFAULT } = GLib;
const nullthrows = require("nullthrows").default;

const { autoBind } = require("../lib/autoBind");
const schema = require("./schema");

/**
 * Makes JS promise out of Gio async function.
 *
 * @template T
 * @param {(ready: (_: any, result: Gio.AsyncResult) => void) => void} start
 * @param {(asyncResult: Gio.AsyncResult) => T} finish
 */
function GioAsync(start, finish) {
  return new Promise((resolve, reject) => {
    start((_, asyncResult) => {
      let result;
      try {
        result = finish(asyncResult);
      } catch (error) {
        reject(error);
        return;
      }
      resolve(result);
    });
  });
}
exports.GioAsync = GioAsync;

/** URIs in copy prompt. */
const GioUri = {
  /**
   * Normalizes a URI edited by user.
   *
   * @param {string} userInput
   */
  normalize(userInput) {
    const file =
      userInput[0] === "/"
        ? File.new_for_path(userInput)
        : File.new_for_uri(userInput);

    let uri = file.get_uri();

    if (
      userInput[userInput.length - 1] === "/" &&
      uri[uri.length - 1] !== "/"
    ) {
      uri += "/";
    }

    return uri;
  },

  /**
   * Unescapes a URI so user can edit.
   *
   * @param {string} gioOutput
   */
  unescape(gioOutput) {
    return nullthrows(GLib.uri_unescape_string(gioOutput, null)).replace(
      /^file:\/\//,
      "",
    );
  },
};
exports.GioUri = GioUri;

/** Let the front-end use drives. */
class GioService {
  constructor(_Gio = Gio) {
    autoBind(this, GioService.prototype, __filename);

    this.fileAttributes = "standard::*,time::*,unix::*";
    this.Gio = _Gio;
  }

  /**
   * Runs a subprocess and returns its output.
   * @param {string[]} argv
   */
  async communicate(argv) {
    const subprocess = new this.Gio.Subprocess({
      argv,
      flags: SubprocessFlags.STDOUT_PIPE,
    });
    /** @type {[boolean, string | null]} */
    const [, stdout] = await GioAsync(
      (ready) => subprocess.communicate_utf8_async(null, null, ready),
      (result) => subprocess.communicate_utf8_finish(result),
    );
    return stdout;
  }

  /**
   * Returns root uri of the mount enclosing a given file.
   *
   * @param {Gio.File} gFile
   */
  getMountUri(gFile) {
    let mount;

    try {
      mount = gFile.find_enclosing_mount(null);
    } catch (err) {
      return "file:///";
    }

    return mount.get_root().get_uri();
  }

  /**
   * Opens URIs in an application.
   *
   * @param {schema.FileHandler} handler
   * @param {string[]} uris
   */
  launch(handler, uris) {
    const gAppInfo = this.Gio.AppInfo.create_from_commandline(
      nullthrows(handler.commandline),
      null,
      AppInfoCreateFlags.NONE,
    );

    const gFiles = uris.map((x) => this.Gio.File.new_for_uri(x));
    gAppInfo.launch(gFiles, null);
  }

  /**
   * Lists every file in a given directory.
   * @param {string} uri
   */
  async ls(uri) {
    const dir = this.Gio.File.new_for_uri(uri);
    const selfFile = mapGFileInfoToFile(await this.queryInfo(dir));
    selfFile.displayName = ".";
    selfFile.mountUri = this.getMountUri(dir);
    selfFile.name = ".";
    selfFile.uri = dir.get_uri();
    const files = [selfFile];

    const parent = dir.get_parent();
    const parentInfo = parent ? await this.queryInfo(parent) : undefined;
    if (parent && parentInfo) {
      const parentFile = mapGFileInfoToFile(parentInfo);
      parentFile.displayName = "..";
      parentFile.name = "..";
      parentFile.icon = "go-up";
      parentFile.iconType = "ICON_NAME";
      parentFile.uri = parent.get_uri();
      files.push(parentFile);
    }

    /** @type {Gio.FileEnumerator} enumerator */
    const enumerator = await GioAsync(
      (ready) =>
        dir.enumerate_children_async(
          this.fileAttributes,
          FileQueryInfoFlags.NONE,
          PRIORITY_DEFAULT,
          null,
          ready,
        ),
      (result) => dir.enumerate_children_finish(result),
    );
    /** @type {Gio.FileInfo[]} */
    const list = await GioAsync(
      (ready) =>
        enumerator.next_files_async(MAXINT32, PRIORITY_DEFAULT, null, ready),
      (result) => enumerator.next_files_finish(result),
    );
    return [...files, ...list.map(mapGFileInfoToFile)];

    /** @param {Gio.FileInfo} gFileInfo */
    function mapGFileInfoToFile(gFileInfo) {
      const mode = gFileInfo.get_attribute_as_string("unix::mode");
      const name = gFileInfo.get_name();

      const gIcon = gFileInfo.get_icon();
      const icon = gIcon ? gIcon.to_string() : undefined;
      const child = dir.get_child(name);

      /** @type {schema.File} */
      const file = {
        displayName: gFileInfo.get_display_name(),
        fileType: gFileInfo.get_file_type(),
        icon: icon || "text-x-generic",
        iconType: icon ? "GICON" : "ICON_NAME",
        mode: Number(mode).toString(8).slice(-4),
        modificationTime: gFileInfo.get_modification_time().tv_sec,
        mountUri: "",
        name: name,
        size: gFileInfo.get_size(),
        uri: child ? child.get_uri() : dir.get_uri(),
      };

      return file;
    }
  }

  /**
   * Creates a directory.
   * @param {string} uri
   */
  async mkdir(uri) {
    const file = this.Gio.File.new_for_uri(uri);
    await GioAsync(
      (ready) => file.make_directory_async(PRIORITY_DEFAULT, null, ready),
      (result) => file.make_directory_finish(result),
    );
  }

  /**
   * Returns information about file.
   * @param {Gio.File} file
   */
  queryInfo(file) {
    return /** @type {Promise<Gio.FileInfo>} */ (
      GioAsync(
        (ready) =>
          file.query_info_async(
            this.fileAttributes,
            FileQueryInfoFlags.NONE,
            PRIORITY_DEFAULT,
            null,
            ready,
          ),
        (result) => file.query_info_finish(result),
      )
    );
  }

  /**
   * Spawns a subprocess in a given working directory.
   *
   * @param {{ argv: string[], cwd?: string }} props
   */
  spawn(props) {
    const { argv, cwd } = props;
    const launcher = new this.Gio.SubprocessLauncher();

    if (cwd) {
      launcher.set_cwd(cwd);
    }

    launcher.set_flags(SubprocessFlags.NONE);
    return launcher.spawnv(argv);
  }

  /**
   * Creates a file.
   * @param {string} uri
   */
  async touch(uri) {
    const file = this.Gio.File.new_for_uri(uri);
    await GioAsync(
      (ready) =>
        file.create_async(FileCreateFlags.NONE, PRIORITY_DEFAULT, null, ready),
      (result) => file.create_finish(result),
    );
  }
}
exports.gioService = new GioService();
