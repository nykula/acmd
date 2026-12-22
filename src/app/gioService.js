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
const { waterfall } = require("async");
const nullthrows = require("nullthrows").default;

const { autoBind } = require("../lib/autoBind");
const schema = require("./schema");

/**
 * Calls an async method on a Gio object, given a Node-style callback.
 *
 * @param {(readyCallback: (_: any, result: Gio.AsyncResult) => void) => void} start
 * @param {(asyncResult: Gio.AsyncResult) => any} finish
 * @param {(error?: any, result?: any) => void} callback
 */
function GioAsync(start, finish, callback) {
  start((_, asyncResult) => {
    let result;

    try {
      result = finish(asyncResult);
    } catch (error) {
      callback(error);
      return;
    }

    callback(undefined, result);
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
   *
   * @param {string[]} argv
   * @param {(error?: Error, stdout?: string) => void} [callback]
   */
  communicate(argv, callback) {
    const subprocess = new this.Gio.Subprocess({
      argv,
      flags: SubprocessFlags.STDOUT_PIPE,
    });

    subprocess.init(null);

    GioAsync(
      (readyCallback) =>
        subprocess.communicate_utf8_async(null, null, readyCallback),

      (result) => subprocess.communicate_utf8_finish(result),

      (error, result) => {
        if (!result) {
          if (callback) {
            callback(error);
          }
          return;
        }
        if (callback) {
          callback(undefined, /** @type {string} */ (result[1]));
        }
      },
    );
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
   *
   * @param {string} uri
   * @param {(error?: Error, files?: schema.File[]) => void} callback
   */
  ls(uri, callback) {
    /**
     * @type {schema.File[]}
     */
    let files = [];

    const dir = this.Gio.File.new_for_uri(uri);
    const parent = dir.get_parent();

    /**
     * @param {any} _callback
     */
    const handleRequest = (_callback) => {
      this.queryInfo(dir, _callback);
    };

    /**
     * @param {Gio.FileInfo} selfInfo
     * @param {any} _callback
     */
    const handleSelf = (selfInfo, _callback) => {
      const selfFile = mapGFileInfoToFile(selfInfo);
      selfFile.displayName = ".";
      selfFile.mountUri = this.getMountUri(dir);
      selfFile.name = ".";
      selfFile.uri = dir.get_uri();
      files = [selfFile];

      if (!parent) {
        _callback(null, null);
        return;
      }

      this.queryInfo(parent, _callback);
    };

    /**
     * @param {Gio.FileInfo} parentInfo
     * @param {any} _callback
     */
    const handleParent = (parentInfo, _callback) => {
      if (parentInfo) {
        const parentFile = mapGFileInfoToFile(parentInfo);
        parentFile.displayName = "..";
        parentFile.name = "..";
        parentFile.icon = "go-up";
        parentFile.iconType = "ICON_NAME";
        parentFile.uri = /** @type {Gio.File} */ (parent).get_uri();
        files = files.concat(parentFile);
      }

      GioAsync(
        (readyCallback) =>
          dir.enumerate_children_async(
            this.fileAttributes,
            FileQueryInfoFlags.NONE,
            PRIORITY_DEFAULT,
            null,
            readyCallback,
          ),

        (result) => dir.enumerate_children_finish(result),

        _callback,
      );
    };

    /**
     * @param {Gio.FileEnumerator} enumerator
     * @param {any} _callback
     */
    const handleChildren = (enumerator, _callback) => {
      GioAsync(
        (readyCallback) =>
          enumerator.next_files_async(
            MAXINT32,
            PRIORITY_DEFAULT,
            null,
            readyCallback,
          ),

        (result) => enumerator.next_files_finish(result),

        _callback,
      );
    };

    /**
     * @param {Gio.FileInfo[]} list
     * @param {any} _callback
     */
    const handleInfos = (list, _callback) => {
      files = files.concat(list.map(mapGFileInfoToFile));
      _callback(null, files);
    };

    /** @param {Gio.FileInfo} gFileInfo */
    const mapGFileInfoToFile = (gFileInfo) => {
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
    };

    waterfall(
      [handleRequest, handleSelf, handleParent, handleChildren, handleInfos],
      /** @type {any} FIXME */ (callback),
    );
  }

  /**
   * Creates a directory.
   *
   * @param {string} uri
   * @param {(error: Error) => void} callback
   */
  mkdir(uri, callback) {
    const file = this.Gio.File.new_for_uri(uri);

    GioAsync(
      (readyCallback) =>
        file.make_directory_async(PRIORITY_DEFAULT, null, readyCallback),

      (result) => file.make_directory_finish(result),

      callback,
    );
  }

  /**
   * Returns information about file.
   *
   * @param {Gio.File} file
   * @param {(error?: Error, info?: Gio.FileInfo) => void} callback
   */
  queryInfo(file, callback) {
    GioAsync(
      (readyCallback) =>
        file.query_info_async(
          this.fileAttributes,
          FileQueryInfoFlags.NONE,
          PRIORITY_DEFAULT,
          null,
          readyCallback,
        ),

      (result) => file.query_info_finish(result),

      callback,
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
   *
   * @param {string} uri
   * @param {(error: Error) => void} callback
   */
  touch(uri, callback) {
    const file = this.Gio.File.new_for_uri(uri);

    GioAsync(
      (readyCallback) =>
        file.create_async(
          FileCreateFlags.NONE,
          PRIORITY_DEFAULT,
          null,
          readyCallback,
        ),

      (result) => file.create_finish(result),

      callback,
    );
  }
}
exports.gioService = new GioService();
