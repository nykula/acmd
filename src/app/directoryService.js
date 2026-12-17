const { Event, Gravity, Rectangle } = imports.gi.Gdk;
const { AppInfo, File, FileType } = imports.gi.Gio;
const GLib = imports.gi.GLib;
const Gtk = imports.gi.Gtk;
const { Button, MenuButton, Window } = Gtk;
const { noop, orderBy } = require("lodash");
const {
  action,
  decorate,
  extendObservable,
  observable,
  reaction,
  runInAction,
} = require("mobx");
const nullthrows = require("nullthrows").default;
const { uniqBy } = require("lodash");

const { autoBind } = require("../lib/autoBind");
const { Fun } = require("../lib/Fun");
const { clipboardService } = require("./clipboardService");
const { dialogService } = require("./dialogService");
const { gioService, GioUri } = require("./gioService");
const { jobService } = require("./jobService");
const { placeService } = require("./placeService");
const { refService } = require("./refService");
const schema = require("./schema");

/** @type {schema.File[]} */
const sampleFiles = [
  {
    displayName: "..",
    fileType: FileType.DIRECTORY,
    icon: "go-up",
    iconType: "ICON_NAME",
    mode: "1755",
    modificationTime: 0,
    mountUri: "file:///",
    name: "..",
    size: 0,
    uri: "file:///",
  },
];

/**
 * Tabs of directory panels.
 */
class DirectoryService {
  constructor() {
    this.AppInfo = AppInfo;

    this.File = File;

    this.Gtk = Gtk;

    /** @type {number} */
    this.activePanelId = 0;

    this.env = process.env;

    this.fileAttributes = "standard::*,time::*,unix::*";

    /** @type {schema.FileHandler[]} */
    this.handlers = [];

    /** @type {{ [id: string]: schema.Panel }} */
    this.panels = {
      0: {
        activeTabId: 0,
        history: ["file:///"],
        now: 0,
        tabIds: [0],
      },
      1: {
        activeTabId: 1,
        history: ["file:///"],
        now: 0,
        tabIds: [1],
      },
    };

    /** @type {boolean} */
    this.isGrid = false;

    /** @type {{ [ id: number ]: schema.Tab }} */
    this.tabs = {
      0: {
        cursor: 0,
        files: observable.array(sampleFiles, { deep: false }),
        location: "file:///",
        search: "",
        selected: [],
        sortedBy: "ext",
      },
      1: {
        cursor: 0,
        files: observable.array(sampleFiles, { deep: false }),
        location: "file:///",
        search: "",
        selected: [],
        sortedBy: "ext",
      },
    };

    this.shouldShowHidSys = false;

    /** @type {Window | undefined} */
    this.window = undefined;

    autoBind(this, DirectoryService.prototype, __filename);

    reaction(
      () => [
        this.getActiveTabId(),
        this.getActiveTab().search,
        this.getVisibleTabFiles(this.getActiveTabId()),
      ],
      ([tabId, search, visibleFiles]) => {
        if (search) {
          const index = visibleFiles.findIndex(({ name }) =>
            GLib.pattern_match_simple(
              search.toLowerCase() + "*",
              name.toLowerCase(),
            ),
          );
          if (index != -1) {
            this.tabs[tabId].cursor = index;
          }
        }
      },
    );

    reaction(
      () => this.getSelectedUris()[0],
      () => {
        this.getHandlers(this.getSelectedUris()[0], (error, result) => {
          if (!result) {
            dialogService.alert(String(error));
            return;
          }
          const { handlers } = result;
          this.setHandlers(result.handlers);
        });
      },
    );
  }

  /**
   * Opens previous location in active panel history.
   */
  back() {
    const tabId = this.getActiveTabId();
    this.go(tabId, -1);
  }

  /** Stores URIs in clipboard, for another app to copy. */
  copy() {
    clipboardService.copy(this.getSelectedUris());
  }

  cp() {
    const { destUri, uris, urisStr } = this.getOppositeUris();
    if (!uris.length) {
      dialogService.alert("Select a file.");
      return;
    }
    dialogService.prompt(`Copy ${urisStr} to:`, destUri, (finalDestUri) => {
      if (finalDestUri) {
        jobService.run(
          {
            destUri: GioUri.normalize(finalDestUri),
            type: "cp",
            uris,
          },
          this.refresh,
        );
      }
    });
  }

  /**
   * Creates tab in active panel.
   */
  createTab() {
    const tabId = this.getNextTabId();
    const panel = this.panels[this.activePanelId];
    const { cursor, files, location, sortedBy } = this.getActiveTab();

    const tabs = {};
    tabs[tabId] = {
      cursor,
      files: observable.array(files.slice(), { deep: false }),
      location,
      search: "",
      selected: [],
      sortedBy,
    };
    extendObservable(this.tabs, tabs);

    panel.tabIds.push(tabId);
    panel.activeTabId = tabId;
  }

  /**
   * @param {number} panelId
   * @param {number} index
   */
  cursor(panelId, index) {
    this.setActivePanel(panelId);
    this.getActiveTab().cursor = index;
  }

  /** Stores URIs in clipboard, for another app to move. */
  cut() {
    clipboardService.cut(this.getSelectedUris());
  }

  /** Deselects all files. */
  deselectAll() {
    this.tabs[this.getActiveTabId()].selected.splice(0);
  }

  /** Deselects files, prompting for name pattern. */
  deselectGlob() {
    dialogService.prompt("Pattern:", "", (pattern) => {
      if (pattern) {
        const tabId = this.getActiveTabId();
        const tab = this.tabs[tabId];
        const visibleFiles = this.getVisibleTabFiles(tabId);
        tab.selected = tab.selected.filter(
          (i) => !GLib.pattern_match_simple(pattern, visibleFiles[i].name),
        );
      }
    });
  }

  /** Opens file in terminal, with EDITOR environment variable. */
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

    this.terminal(["-e", editor, GioUri.unescape(match[1])]);
  }

  /**
   * In destination, opens location of source.
   */
  equal() {
    const { location } = this.getActiveTab();

    const panelId = this.getOppositeId();
    const tabId = this.getActiveTabId(panelId);

    this.lsTab(tabId, location);
  }

  /**
   * Executes command in directory. If begins with "javascript:", evaluates
   * code instead.
   *
   * @param {string} cmd
   */
  exec(cmd) {
    if (cmd.indexOf("javascript:") === 0) {
      Fun(cmd.slice("javascript:".length))();
      return;
    }

    const location = this.getActiveTab().location;

    if (location.indexOf("file:///") !== 0) {
      dialogService.alert("Operation not supported.");
      return;
    }

    const argv = GLib.shell_parse_argv(cmd)[1];

    if (!argv) {
      this.terminal();
      return;
    }

    gioService.spawn({
      argv,
      cwd: location.replace(/^file:\/\//, ""),
    });
  }

  exit() {
    const window = /** @type {Window} */ (this.window);
    window.destroy();
  }

  /** Joins URIs in a single string, for display in a dialog. */
  formatUris() {
    const uris = this.getSelectedUris().map(GioUri.unescape);

    return uris.length > 1 ? "\n" + uris.join("\n") + "\n" : uris[0] + " ";
  }

  /**
   * Opens next location in active panel history.
   */
  forward() {
    const tabId = this.getActiveTabId();
    this.go(tabId, 1);
  }

  /**
   * Returns place where active tab location belongs.
   *
   * @param {number} panelId
   */
  getActivePlace(panelId) {
    return placeService.getActive(this.getActiveTab(panelId).location);
  }

  /**
   * Returns active tab in panel.
   *
   * @param {number=} panelId
   */
  getActiveTab(panelId) {
    return this.tabs[this.getActiveTabId(panelId)];
  }

  /**
   * Returns id of active tab in panel.
   *
   * @param {number=} panelId
   */
  getActiveTabId(panelId) {
    if (typeof panelId !== "number") {
      panelId = this.activePanelId;
    }

    return this.panels[panelId].activeTabId;
  }

  /**
   * Returns child URI. Expects location obtained before prompt.
   *
   * @private
   * @param {string} location
   * @param {string} name
   */
  getChild(location, name) {
    name = name.replace(/\//g, "_");

    const gFile = File.new_for_uri(location);
    const uri = gFile.get_child(name).get_uri();

    return uri;
  }

  getCursor() {
    const tabId = this.getActiveTabId();
    return this.getVisibleTabFiles(tabId)[this.tabs[tabId].cursor];
  }

  /**
   * Gets content type of a given file, and apps that can open it.
   *
   * @param {string} uri
   * @param {(error?: Error, result?: { contentType: string, handlers: schema.FileHandler[] }) => void} callback
   */
  getHandlers(uri, callback) {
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

      let handlers = apps.map((app) => {
        const icon = app.get_icon();
        return {
          commandline: app.get_commandline(),
          displayName: app.get_display_name(),
          icon: icon ? icon.to_string() : null,
        };
      });

      handlers = uniqBy(handlers, (x) => x.commandline);

      callback(undefined, {
        contentType,
        handlers,
      });
    });
  }

  /**
   * Returns an id not assigned to any existing tab.
   *
   * @private
   */
  getNextTabId() {
    const ids = this.panels[0].tabIds.concat(this.panels[1].tabIds);
    return Math.max.apply(null, ids) + 1;
  }

  /**
   * Returns id of the other panel.
   *
   * @private
   * @param {number=} panelId
   */
  getOppositeId(panelId) {
    if (panelId === undefined) {
      panelId = this.activePanelId;
    }

    return panelId === 0 ? 1 : 0;
  }

  /**
   * Gets source and destination URIs for dialog and worker.
   * For destination URI, includes filename if only one file selected.
   */
  getOppositeUris() {
    const gFile = File.new_for_uri(
      this.getActiveTab(this.activePanelId === 0 ? 1 : 0).location,
    );
    const files = this.getSelected();
    const dest =
      files.length === 1
        ? gFile.get_child(files[0].name).get_uri()
        : gFile.get_uri();

    return {
      destUri: GioUri.unescape(dest),
      uris: this.getSelectedUris(),
      urisStr: this.formatUris(),
    };
  }

  /** Returns selected files in active tab, or cursor file as fallback. */
  getSelected() {
    const activeTabId = this.getActiveTabId();
    const { cursor, selected } = this.tabs[activeTabId];
    let files = this.getVisibleTabFiles(activeTabId);

    if (selected.length) {
      files = selected.map((index) => files[index]);
    } else if (files.length > cursor) {
      files = [files[cursor]];
    }

    files = files.filter((x) => x.name !== "..");

    return files;
  }

  /** Returns URIs of selected files in active tab, or cursor file as fallback. */
  getSelectedUris() {
    return this.getSelected().map((x) => x.uri);
  }

  /** @param {number} tabId */
  getVisibleTabFiles(tabId) {
    const { files } = this.tabs[tabId];
    if (this.shouldShowHidSys) {
      return files.filter((file) => file.name !== ".");
    }
    return files.filter((file) => file.name[0] !== "." || file.name === "..");
  }

  /**
   * In tab, loads a URI from its panel history.
   *
   * @param {number} tabId
   * @param {number} delta
   */
  go(tabId, delta) {
    const panelId = this.tabPanel(tabId);
    const panel = this.panels[panelId];

    if (panel.now + delta >= panel.history.length) {
      return;
    }

    this.lsTab(tabId, panel.history[panel.now + delta], () => {
      panel.now = panel.now + delta;
    });
  }

  /** Deselects selected files, and selects non-selected files. */
  invert() {
    const tabId = this.getActiveTabId();
    const tab = this.tabs[tabId];
    const files = this.getVisibleTabFiles(tabId);
    tab.selected = files
      .map((_, i) => i)
      .filter((i) => files[i].name != "..")
      .filter((i) => tab.selected.indexOf(i) === -1);
  }

  issue() {
    const time = Math.floor(Date.now() / 1000);
    this.Gtk.show_uri(
      null,
      "https://github.com/makepost/acme-commander/issues",
      time,
    );
  }

  /**
   * Opens parent location.
   *
   * @param {number=} panelId
   */
  levelUp(panelId) {
    if (typeof panelId !== "number") {
      panelId = this.activePanelId;
    }

    const tabId = this.getActiveTabId(panelId);
    const { location } = this.tabs[tabId];
    const nextLocation = File.new_for_uri(location).get_parent();

    this.ls(nextLocation ? nextLocation.get_uri() : "file:///", tabId);
  }

  /**
   * @param {string=} uri
   * @param {number=} tabId
   */
  ls(uri, tabId) {
    if (typeof uri !== "string") {
      dialogService.prompt("List files at URI: ", "", (input) => {
        if (!input) {
          return;
        }

        if (input.indexOf("file:///") === 0) {
          this.ls(input);
          return;
        }

        if (input[0] === "/") {
          this.ls("file://" + input);
          return;
        }

        placeService.mount(input, (error, finalUri) => {
          if (error) {
            dialogService.alert(error.message);
          } else {
            this.ls(finalUri);
            placeService.refresh();
          }
        });
      });

      return;
    }

    const ensuredTabId = tabId === undefined ? this.getActiveTabId() : tabId;

    this.lsTab(ensuredTabId, uri, (error) => {
      if (error) {
        alert(error.message, () => {
          if (this.tabs[ensuredTabId].location !== "file:///") {
            this.ls("file:///", tabId);
          }
        });

        return;
      }

      this.pushLocation({ tabId: ensuredTabId, uri });
    });
  }

  /**
   * @param {number} tabId
   * @param {string} uri
   * @param {(error?: Error) => void} callback
   */
  lsTab(tabId, uri, callback = noop) {
    gioService.ls(uri, (error, files) => {
      if (!files) {
        callback(error);
        return;
      }
      runInAction(() => {
        this.setTab({ files, id: tabId, location: uri });
        callback();
      });
    });
  }

  /** Shows file actions and progress of active workers. */
  menu() {
    /** @type {MenuButton} */ (refService.get("toolbarJobs")).popup();
  }

  /**
   * Creates a child directory, prompting for name.
   */
  mkdir() {
    const location = this.getActiveTab().location;

    dialogService.prompt("Name of the new dir:", "", (name) => {
      if (!name) {
        return;
      }

      const uri = this.getChild(location, name);

      gioService.mkdir(uri, (error) => {
        if (error) {
          dialogService.alert(error.message);
          return;
        }

        this.refresh();
      });
    });
  }

  mv() {
    const { destUri, uris, urisStr } = this.getOppositeUris();
    if (!uris.length) {
      dialogService.alert("Select a file.");
      return;
    }
    dialogService.prompt(`Move ${urisStr} to:`, destUri, (finalDestUri) => {
      if (finalDestUri) {
        jobService.run(
          {
            destUri: GioUri.normalize(finalDestUri),
            type: "mv",
            uris,
          },
          this.refresh,
        );
      }
    });
  }

  /**
   * Sets the next tab in panel as active, or the first if the last
   * is active.
   */
  nextTab() {
    const { activeTabId, tabIds } = this.panels[this.activePanelId];

    let index = tabIds.indexOf(activeTabId) + 1;

    if (index >= tabIds.length) {
      index = 0;
    }

    this.setActiveTab(tabIds[index]);
  }

  open() {
    const { fileType, name, uri } = this.getCursor();

    if (name === "..") {
      this.levelUp();
      return;
    }

    if (fileType === FileType.DIRECTORY) {
      this.ls(uri);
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
   * Sets panel location, taking from other panel if same root.
   *
   * @param {number} panelId
   * @param {schema.Place} place
   */
  openPlace(panelId, place) {
    if (!place.rootUri) {
      placeService.mountUuid(nullthrows(place.uuid), () => {
        this.openPlace(panelId, place);
      });

      return;
    }

    const other = this.getOppositeId(panelId);
    const otherTab = this.getActiveTab(other);
    const otherPlace = this.getActivePlace(other);

    this.setActivePanel(panelId);

    this.ls(otherPlace === place ? otherTab.location : place.rootUri, panelId);
  }

  /**
   * Copies or cuts files into directory, depending on how the origin
   * app marked the list written to clipboard.
   */
  paste() {
    clipboardService.paste((_, text) => {
      if (!text) {
        dialogService.alert("No text in clipboard.");
        return;
      }

      const uris = text.split("\n").filter((x) => !!x.length);
      const action = uris.shift();

      if (action !== "copy" && action !== "cut") {
        dialogService.alert("No files have been copied or cut.");
        return;
      }

      const location = this.getActiveTab().location;

      jobService.run(
        {
          destUri: location,
          type: action === "cut" ? "mv" : "cp",
          uris,
        },
        this.refresh,
      );
    });
  }

  /**
   * Sets the previous tab in panel as active, or the last if the first
   * is active.
   */
  prevTab() {
    const { activeTabId, tabIds } = this.panels[this.activePanelId];

    let index = tabIds.indexOf(activeTabId) - 1;

    if (index < 0) {
      index = tabIds.length - 1;
    }

    this.setActiveTab(tabIds[index]);
  }

  /**
   * Adds to a panel history.
   *
   * @param {{ tabId: number, uri: string }} props
   */
  pushLocation(props) {
    const { tabId, uri } = props;
    const panelId = this.tabPanel(tabId);
    const panel = this.panels[panelId];
    panel.history = panel.history.slice(0, panel.now + 1).concat(uri);
    panel.now = panel.now + 1;
  }

  /**
   * Refreshes file lists. If receives error, displays message instead.
   *
   * @param {{ message: string }=} error
   */
  refresh(error) {
    if (error && "message" in error) {
      // The "message" check is needed because this method be called by
      // button signal, passing button as first argument, which should
      // work like passing nothing.
      dialogService.alert(error.message);
      return;
    }

    const panel0TabId = this.panels[0].activeTabId;
    const panel1TabId = this.panels[1].activeTabId;

    this.lsTab(panel0TabId, this.tabs[panel0TabId].location);
    this.lsTab(panel1TabId, this.tabs[panel1TabId].location);
    placeService.refresh();
  }

  /**
   * Removes tab by id, or active tab if not specified.
   *
   * @param {number=} tabId
   */
  removeTab(tabId) {
    if (typeof tabId !== "number") {
      tabId = this.getActiveTabId();
    }

    const panel = this.panels[this.tabPanel(tabId)];
    let { activeTabId, tabIds } = panel;

    if (tabIds.length === 1) {
      return;
    }

    let index = tabIds.indexOf(tabId);
    panel.tabIds = tabIds.filter((x) => x !== tabId);

    if (activeTabId === tabId) {
      tabIds = panel.tabIds;
      index = Math.min(index, tabIds.length - 1);
      panel.activeTabId = tabIds[index];
    }
  }

  /** Removes files, prompting for confirmation. */
  rm() {
    const uris = this.getSelectedUris();

    if (!uris.length) {
      dialogService.alert("Select a file.");
      return;
    }

    const urisStr = this.formatUris();

    dialogService.confirm(
      "Are you sure you want to remove " + urisStr + "?",
      (response) => {
        if (!response) {
          return;
        }

        jobService.run(
          {
            destUri: "",
            type: "rm",
            uris,
          },
          this.refresh,
        );
      },
    );
  }

  /**
   * @param {number} panelId
   */
  root(panelId) {
    const tabId = this.getActiveTabId(panelId);
    const { location } = this.getActiveTab(panelId);
    const { rootUri } = placeService.getActive(location);

    this.ls(/** @type {string} */ (rootUri), tabId);
  }

  /**
   * @param {number} panelId
   * @param {string} input
   */
  search(panelId, input) {
    this.getActiveTab(panelId).search = input;
  }

  /** Selects all files. */
  selectAll() {
    const tabId = this.getActiveTabId();
    const files = this.getVisibleTabFiles(tabId);
    this.tabs[tabId].selected = files
      .map((_, i) => i)
      .filter((i) => files[i].name != "..");
  }

  /**
   * In each panel, selects files not having an equivalent in the
   * opposite panel.
   */
  selectDiff() {
    const id = this.panels[0].activeTabId;
    const id1 = this.panels[1].activeTabId;
    const files = this.getVisibleTabFiles(id);
    const files1 = this.getVisibleTabFiles(id1);
    /** @type {number[]} */
    const selected = [];
    /** @type {number[]} */
    const selected0 = [];
    for (let i = 0; i < files.length; i++) {
      if (hasDiff(files[i], files1)) {
        selected.push(i);
      }
    }
    for (let i = 0; i < files1.length; i++) {
      if (hasDiff(files1[i], files)) {
        selected0.push(i);
      }
    }
    this.tabs[id].selected = selected;
    this.tabs[id1].selected = selected0;
  }

  /**
   * @param {number} panelId
   * @param {number[]} selected
   */
  selected(panelId, selected) {
    this.setActivePanel(panelId);
    this.getActiveTab().selected = selected;
  }

  /** Selects files, prompting for name pattern. */
  selectGlob() {
    dialogService.prompt("Pattern:", "", (pattern) => {
      if (pattern) {
        const tabId = this.getActiveTabId();
        const tab = this.tabs[tabId];
        const files = this.getVisibleTabFiles(tabId);
        tab.selected = files
          .map((file, i) =>
            GLib.pattern_match_simple(pattern, file.name)
              ? i
              : tab.selected.indexOf(i),
          )
          .filter((i) => i !== -1 && files[i].name != "..");
      }
    });
  }

  /**
   * Sets panel as active.
   *
   * @param {number} panelId
   */
  setActivePanel(panelId) {
    this.activePanelId = panelId;
  }

  /**
   * Sets tab as active in its panel.
   *
   * @param {number} tabId
   */
  setActiveTab(tabId) {
    this.panels[this.tabPanel(tabId)].activeTabId = tabId;
  }

  /** @param {schema.FileHandler[]} handlers */
  setHandlers(handlers) {
    this.handlers = handlers;
  }

  /** @param {{ files: any[], id: number, location: string }} props */
  setTab(props) {
    const tab = this.tabs[props.id];
    let visibleFiles = this.getVisibleTabFiles(props.id);

    const cursorUri =
      visibleFiles.length > tab.cursor
        ? visibleFiles[tab.cursor].uri
        : undefined;

    const selectedUris = tab.selected.map((i) => visibleFiles[i].uri);

    tab.files = observable.array(sortFiles(tab.sortedBy, props.files), {
      deep: false,
    });

    tab.location = props.location;

    visibleFiles = this.getVisibleTabFiles(props.id);

    const cursor = visibleFiles.findIndex((file) => file.uri === cursorUri);

    tab.cursor =
      cursor === -1
        ? Math.max(0, Math.min(tab.cursor, visibleFiles.length - 1))
        : cursor;

    const selected = [];

    for (let i = 0; i < visibleFiles.length; i++) {
      if (selectedUris.indexOf(visibleFiles[i].uri) !== -1) {
        selected.push(i);
      }
    }

    tab.selected = selected;

    tab.search = "";
  }

  showHidSys() {
    this.shouldShowHidSys = !this.shouldShowHidSys;
  }

  /** @param {{ by: string, id: number }} props */
  sorted(props) {
    const tabId = this.panels[props.id].activeTabId;
    const tab = this.tabs[tabId];
    const { by } = props;
    tab.sortedBy = tab.sortedBy === by ? `-${by}` : by;
    this.setTab({ files: tab.files, id: tabId, location: tab.location });
  }

  /**
   * Opens source location in destination panel, and vice versa.
   */
  swap() {
    const panel0TabId = this.panels[0].activeTabId;
    const panel1TabId = this.panels[1].activeTabId;

    const { location } = this.tabs[panel0TabId];
    const location1 = this.tabs[panel1TabId].location;

    this.lsTab(panel0TabId, location1);
    this.lsTab(panel1TabId, location);
  }

  /**
   * Returns id of the panel in which a given tab is.
   *
   * @param {number} tabId
   */
  tabPanel(tabId) {
    return this.panels[0].tabIds.indexOf(tabId) > -1 ? 0 : 1;
  }

  /**
   * Runs terminal in directory, with shell if no arguments given.
   *
   * @param {(string[])=} argv
   */
  terminal(argv) {
    const location = this.getActiveTab().location;

    if (location.indexOf("file:///") !== 0) {
      dialogService.alert("Operation not supported.");
      return;
    }

    gioService.spawn({
      argv: ["x-terminal-emulator"].concat(argv || []),
      cwd: location.replace(/^file:\/\//, ""),
    });
  }

  /**
   * Sets the inactive panel as active.
   */
  toggleActive() {
    this.activePanelId = this.activePanelId === 0 ? 1 : 0;
  }

  toggleGrid() {
    this.isGrid = !this.isGrid;
  }

  /**
   * Creates file in directory, prompting for name. If exists, bumps
   * modification time.
   */
  touch() {
    const location = this.getActiveTab().location;

    dialogService.prompt("Name of the new file:", "", (name) => {
      if (!name) {
        return;
      }

      const uri = this.getChild(location, name);

      gioService.touch(uri, (error) => {
        if (error) {
          dialogService.alert(error.message);
          return;
        }

        this.refresh();
      });
    });
  }

  /** Opens file in terminal, with PAGER environment variable. */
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

    this.terminal(["-e", pager, GioUri.unescape(match[1])]);
  }
}

/**
 * @param {schema.File} file
 * @param {schema.File[]} files1
 */
function hasDiff(file, files1) {
  if (file.name === "..") {
    return false;
  }
  for (const file1 of files1) {
    if (file.name !== file1.name) {
      continue;
    }
    if (file.size !== file1.size) {
      continue;
    }
    if (file.modificationTime !== file1.modificationTime) {
      continue;
    }
    return false;
  }
  return true;
}

/**
 * @param {string} by
 * @param {schema.File[]} files
 */
function sortFiles(by, files) {
  switch (by) {
    case "-ext":
      return orderBy(
        files,
        [
          (x) => x.name === "..",
          (x) => x.fileType === FileType.DIRECTORY,
          (x) => {
            const matches = /^(.+)\.(.*?)$/.exec(x.name);
            return matches && x.fileType !== FileType.DIRECTORY
              ? matches[2].toLowerCase()
              : "";
          },
          (x) => x.name.toLowerCase(),
        ],
        ["desc", "desc", "desc", "desc"],
      );

    case "-filename":
      return orderBy(
        files,
        [
          (x) => x.name === "..",
          (x) => x.fileType === FileType.DIRECTORY,
          (x) => x.name.toLowerCase(),
        ],
        ["desc", "desc", "desc"],
      );

    case "-mtime":
      return orderBy(
        files,
        [
          (x) => x.name === "..",
          (x) => x.fileType === FileType.DIRECTORY,
          "modificationTime",
          (x) => x.name.toLowerCase(),
        ],
        ["desc", "desc", "desc", "desc"],
      );

    case "-size":
      return orderBy(
        files,
        [
          (x) => x.name === "..",
          (x) => x.fileType === FileType.DIRECTORY,
          "size",
          (x) => x.name.toLowerCase(),
        ],
        ["desc", "desc", "desc", "desc"],
      );

    case "ext":
      return orderBy(
        files,
        [
          (x) => x.name === "..",
          (x) => x.fileType === FileType.DIRECTORY,
          (x) => {
            const matches = /^(.+)\.(.*?)$/.exec(x.name);
            return matches && x.fileType !== FileType.DIRECTORY
              ? matches[2].toLowerCase()
              : "";
          },
          (x) => x.name.toLowerCase(),
        ],
        ["desc", "desc", "asc", "asc"],
      );

    case "filename":
      return orderBy(
        files,
        [
          (x) => x.name === "..",
          (x) => x.fileType === FileType.DIRECTORY,
          (x) => x.name.toLowerCase(),
        ],
        ["desc", "desc", "asc"],
      );

    case "mtime":
      return orderBy(
        files,
        [
          (x) => x.name === "..",
          (x) => x.fileType === FileType.DIRECTORY,
          "modificationTime",
          (x) => x.name.toLowerCase(),
        ],
        ["desc", "desc", "asc", "asc"],
      );

    case "size":
      return orderBy(
        files,
        [
          (x) => x.name === "..",
          (x) => x.fileType === FileType.DIRECTORY,
          "size",
          (x) => x.name.toLowerCase(),
        ],
        ["desc", "desc", "asc", "asc"],
      );

    default:
      return files;
  }
}
decorate(DirectoryService, {
  activePanelId: observable,
  createTab: action,
  cursor: action,
  deselectAll: action,
  handlers: observable,
  invert: action,
  isGrid: observable,
  nextTab: action,
  panels: observable,
  prevTab: action,
  pushLocation: action,
  removeTab: action,
  search: action,
  selectAll: action,
  selected: action,
  setActivePanel: action,
  setActiveTab: action,
  setHandlers: action,
  setTab: action,
  shouldShowHidSys: observable,
  showHidSys: action,
  sorted: action,
  tabs: observable,
  toggleActive: action,
  toggleGrid: action,
});
exports.directoryService = new DirectoryService();
