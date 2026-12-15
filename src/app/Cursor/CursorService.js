const { AppInfo, File, FileType } = imports.gi.Gio;
const { concat, map, parallel, waterfall } = require("async");
const { uniqBy } = require("lodash");
const nullthrows = require("nullthrows").default;
const { FileHandler } = require("../../domain/File/FileHandler");
const { dialogService } = require("../Dialog/DialogService");
const { directoryService } = require("../Directory/DirectoryService");
const { gioService } = require("../Gio/GioService");
const { autoBind } = require("../Gjs/autoBind");
const { panelService } = require("../Panel/PanelService");
const { tabService } = require("../Tab/TabService");
const { uriService } = require("../Uri/UriService");

/**
 * File under cursor in active tab.
 */
class CursorService {
  constructor() {
    this.AppInfo = AppInfo;
    this.env = process.env;
    this.File = File;
    this.fileAttributes = "standard::*,time::*,unix::*";

    autoBind(this, CursorService.prototype, __filename);
  }

  /**
   * Opens file in terminal, with EDITOR environment variable.
   */
  edit() {
    const editor = this.env.EDITOR;

    if (!editor) {
      dialogService.alert(`You have to define EDITOR environment variable.`);
      return;
    }

    const file = this.getCursor();
    const match = /^file:\/\/(.+)/.exec(file.uri);

    if (!match) {
      dialogService.alert(`${file.uri} is not local.`);
      return;
    }

    directoryService.terminal(["-e", editor, uriService.unescape(match[1])]);
  }

  /**
   * Gets content type of a given file, and apps that can open it.
   *
   * @param {string} uri
   * @param {(error?: Error, result?: { contentType: string, handlers: FileHandler[] }) => void} callback
   */
  getHandlers(uri, callback) {
    gioService.communicate(["uname"], (error, platform) => {
      if (!platform) {
        callback(error);
        return;
      }

      this.getHandlersNative(uri, callback);
    });
  }

  open() {
    const { fileType, name, uri } = this.getCursor();

    if (name === "..") {
      panelService.levelUp();
      return;
    }

    if (fileType === FileType.DIRECTORY) {
      panelService.ls(uri);
      return;
    }

    this.getHandlers(uri, (error, result) => {
      if (!result) {
        dialogService.alert(String(error));
        return;
      }

      const { contentType, handlers } = result;

      if (!handlers.length) {
        dialogService.alert("No handlers registered for " + contentType + ".");
        return;
      }

      gioService.launch(handlers[0], [uri]);
    });
  }

  /**
   * Opens file in terminal, with PAGER environment variable.
   */
  view() {
    const pager = this.env.PAGER;

    if (!pager) {
      dialogService.alert(`You have to define PAGER environment variable.`);
      return;
    }

    const file = this.getCursor();
    const match = /^file:\/\/(.+)/.exec(file.uri);

    if (!match) {
      dialogService.alert(`${file.uri} is not local.`);
      return;
    }

    directoryService.terminal(["-e", pager, uriService.unescape(match[1])]);
  }

  /**
   * Returns whether macOS app can open file.
   *
   * @private
   * @param {{ contentType: string, info: any, type: string, uri: string }} props
   */
  canHandle(props) {
    const { contentType, info, type, uri } = props;

    const docs = info.CFBundleDocumentTypes || [];

    for (const doc of docs) {
      if (
        doc.LSItemContentTypes &&
        doc.LSItemContentTypes.indexOf(type) !== -1
      ) {
        return true;
      }

      /** @type {string[]} */
      const exts = doc.CFBundleTypeExtensions || [];

      for (const ext of exts) {
        if (uri.slice(-ext.length - 1) === `.${ext}`) {
          return true;
        }
      }
    }

    /** @type {string[]} */
    const mimes = info.CFBundleTypeMIMETypes || [];

    if (mimes.indexOf(contentType) !== -1) {
      return true;
    }

    return false;
  }

  /**
   * @private
   */
  getCursor() {
    return tabService.getCursor(panelService.getActiveTabId());
  }

  /**
   * Returns default handlers set by macOS user.
   *
   * @private
   * @param {(error?: Error, defaults?: { [type: string]: string }) => void} callback
   */
  getDefaults(callback) {
    gioService.communicate(
      [
        "defaults",
        "read",
        "com.apple.LaunchServices/com.apple.launchservices.secure",
        "LSHandlers",
      ],

      (error, stdout) => {
        if (!stdout) {
          callback(error);
          return;
        }

        /**
         * @type {any[]}
         */
        let handlers = [];

        try {
          handlers = parse(stdout);
        } catch (error) {
          callback(error);
          return;
        }

        /** @type {{ [type: string]: string }} */
        const defaults = {};

        for (let i = handlers.length - 1; i >= 0; i--) {
          const handler = handlers[i];

          if (handler.LSHandlerContentType) {
            defaults[handler.LSHandlerContentType] = handler.LSHandlerRoleAll;
          }
        }

        callback(undefined, defaults);
      },
    );
  }

  /**
   * Returns native apps that can open file.
   *
   * @private
   * @param {string} uri
   * @param {(error?: Error, result?: { contentType: string, handlers: FileHandler[] }) => void} callback
   */
  getHandlersNative(uri, callback) {
    const file = this.File.new_for_uri(uri);

    gioService.queryInfo(file, (error, info) => {
      if (!info) {
        callback(error);
        return;
      }

      const contentType = info.get_content_type();

      /** @type {AppInfo[]} */
      const apps = this.AppInfo.get_all_for_type(contentType);

      const def = this.AppInfo.get_default_for_type(contentType, false);
      if (def) {
        apps.unshift(def);
      }

      let handlers = apps.map(app => {
        const icon = app.get_icon();
        return {
          commandline: app.get_commandline(),
          displayName: app.get_display_name(),
          icon: icon ? icon.to_string() : null,
        };
      });

      handlers = uniqBy(handlers, x => x.commandline);

      callback(undefined, {
        contentType,
        handlers,
      });
    });
  }
}

exports.cursorService = new CursorService();
