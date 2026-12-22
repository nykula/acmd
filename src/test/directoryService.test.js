const { FileType } = require("gi://Gio");
const { toJS } = require("mobx");
const nullthrows = require("nullthrows").default;

const { dialogService } = require("../app/dialogService");
const { directoryService } = require("../app/directoryService");
const { gioService } = require("../app/gioService");
const { placeService } = require("../app/placeService");
const schema = require("../app/schema");
const { expect, test } = require("../lib/test");

test("creates tab, cloning active tab in active panel", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));

  /** @type {any[]} */
  const files = [{ name: "foo" }, { name: "bar" }];

  directoryService.tabs[0] = {
    ...new schema.Tab(),
    cursor: 1,
    files,
    location: "file:///",
    selected: [],
    sortedBy: "-date",
  };

  const originalActivePanelId = directoryService.activePanelId;
  const originalPanels = JSON.parse(JSON.stringify(directoryService.panels));

  directoryService.activePanelId = 0;
  directoryService.panels[0] = {
    activeTabId: 0,
    history: [],
    now: 0,
    tabIds: [0],
  };
  directoryService.createTab();

  const panel = directoryService.panels[0];
  expect(panel.activeTabId).toBe(2);
  expect(panel.tabIds).toEqual([0, 2]);

  const tab = nullthrows(directoryService.tabs[2]);
  expect(tab.cursor).toBe(1);
  expect(tab.files.length).toEqual(files.length);
  expect(tab.files[0]).toEqual(files[0]);
  expect(tab.location).toBe("file:///");
  expect(tab.selected.length).toBe(0);
  expect(tab.sortedBy).toBe("-date");

  directoryService.activePanelId = originalActivePanelId;
  directoryService.panels = originalPanels;
  directoryService.tabs = originalTabs;
});

test("saves cursor", () => {
  const originalActivePanelId = directoryService.activePanelId;
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[1]);
  tab.cursor = 0;
  tab.selected = [];
  directoryService.cursor(1, 2);
  expect(tab.cursor).toEqual(2);
  directoryService.activePanelId = originalActivePanelId;
  directoryService.tabs = originalTabs;
});

test("deselects all", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [
    "config.sub",
    "usb.ids",
    "magic.mgc",
    "pci.ids",
    "node_modules",
    "config.guess",
  ].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  tab.selected = [0, 2, 4];
  directoryService.deselectAll();
  expect(tab.selected.length).toBe(0);
  directoryService.tabs = originalTabs;
});

test("deselects glob", () => {
  const originalPrompt = dialogService.prompt;
  dialogService.prompt = function () {
    arguments[arguments.length - 1]("*.guess");
  };
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [
    "config.sub",
    "usb.ids",
    "magic.mgc",
    "pci.ids",
    "node_modules",
    "config.guess",
  ].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  tab.selected = [0, 2, 4, 5];
  directoryService.deselectGlob();
  expect(tab.selected.slice()).toEqual([0, 2, 4]);
  directoryService.tabs = originalTabs;
  dialogService.prompt = originalPrompt;
});

test("deselects glob, noop if empty pattern", () => {
  const originalPrompt = dialogService.prompt;
  dialogService.prompt = function () {
    arguments[arguments.length - 1]("");
  };
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [
    "config.sub",
    "usb.ids",
    "magic.mgc",
    "pci.ids",
    "node_modules",
    "config.guess",
  ].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  tab.selected = [0, 2, 4];
  expect(tab.selected.slice()).toEqual([0, 2, 4]);
  directoryService.tabs = originalTabs;
  dialogService.prompt = originalPrompt;
});

test("edits, rejecting if no env var", () => {
  const originalAlert = dialogService.alert;
  dialogService.alert = expect.createSpy();

  const originalTerminal = directoryService.terminal;
  directoryService.terminal = expect.createSpy();

  directoryService.env = { EDITOR: undefined };
  directoryService.edit();

  expect(dialogService.alert).toHaveBeenCalled();
  expect(directoryService.terminal).toHaveBeenCalledTimes(0);

  dialogService.alert = originalAlert;
  directoryService.terminal = originalTerminal;
});

test("edits, rejecting if file not local", () => {
  const originalAlert = dialogService.alert;
  dialogService.alert = expect.createSpy();

  const originalTerminal = directoryService.terminal;
  directoryService.terminal = expect.createSpy();

  const originalGetCursor = directoryService.getCursor;
  directoryService.getCursor = () => ({
    ...new schema.File(),
    uri: "sftp://foo@bar/baz",
  });

  directoryService.env = { EDITOR: "vim" };
  directoryService.edit();

  expect(dialogService.alert).toHaveBeenCalled();
  expect(directoryService.terminal).toHaveBeenCalledTimes(0);

  dialogService.alert = originalAlert;
  directoryService.terminal = originalTerminal;
  directoryService.getCursor = originalGetCursor;
});

test("edits", () => {
  const originalAlert = dialogService.alert;
  dialogService.alert = expect.createSpy();

  const originalTerminal = directoryService.terminal;
  directoryService.terminal = expect.createSpy();

  const originalGetCursor = directoryService.getCursor;
  directoryService.getCursor = () => ({
    ...new schema.File(),
    uri: "file:///foo.bar",
  });

  directoryService.env = { EDITOR: "vim" };
  directoryService.edit();

  expect(directoryService.terminal).toHaveBeenCalledWith([
    "-e",
    "vim",
    "/foo.bar",
  ]);

  dialogService.alert = originalAlert;
  directoryService.terminal = originalTerminal;
  directoryService.getCursor = originalGetCursor;
});

test("opens location of source in destination", () => {
  return; // FIXME
  const originalLsTab = directoryService.lsTab;
  const originalTabs = directoryService.tabs;

  directoryService.tabs = {
    0: { ...new schema.Tab(), location: "file:///tmp" },
    1: new schema.Tab(),
  };
  directoryService.lsTab = expect.createSpy();

  directoryService.setActiveTab(0);
  directoryService.equal();

  expect(directoryService.lsTab).toHaveBeenCalledWith(1, "file:///tmp");

  directoryService.tabs = originalTabs;
  directoryService.lsTab = originalLsTab;
});

test("gets handlers", () => {
  return; // FIXME
  /** @type {any} */
  const AppInfo = {
    get_all_for_type: () => [
      {
        get_commandline: () => "/usr/share/code/code --unity-launch %U",
        get_display_name: () => "Visual Studio Code",
        get_icon: () => ({
          to_string: () => "code",
        }),
      },
      {
        get_commandline: () => "/usr/bin/gedit %U",
        get_display_name: () => "Text Editor",
        get_icon: () => ({
          to_string: () => "gedit",
        }),
      },
      {
        get_commandline: () => "/usr/bin/foobar %U",
        get_display_name: () => "Foobar",
        get_icon: () => false,
      },
      {
        get_commandline: () => "/usr/bin/gedit %U",
        get_display_name: () => "Text Editor",
        get_icon: () => ({
          to_string: () => "gedit",
        }),
      },
    ],
    get_default_for_type: () => ({
      get_commandline: () => "/usr/bin/gedit %U",
      get_display_name: () => "Text Editor",
      get_icon: () => ({
        to_string: () => "gedit",
      }),
    }),
  };

  /** @type {any} */
  const File = {
    new_for_uri: () => ({}),
  };

  const originalCommunicate = gioService.communicate;
  const originalQueryInfo = gioService.queryInfo;

  gioService.communicate = function () {
    arguments[arguments.length - 1](undefined, "something random");
  };
  gioService.queryInfo = function () {
    arguments[arguments.length - 1](undefined, {
      get_content_type: () => "text/plain",
    });
  };

  const originalAppInfo = directoryService.AppInfo;
  const originalFile = directoryService.File;

  directoryService.AppInfo = AppInfo;
  directoryService.File = File;

  const callback = expect.createSpy();
  directoryService.getHandlers("file:///foo.bar", callback);

  expect(callback).toHaveBeenCalledWith(undefined, {
    contentType: "text/plain",
    handlers: [
      {
        commandline: "/usr/bin/gedit %U",
        displayName: "Text Editor",
        icon: "gedit",
      },
      {
        commandline: "/usr/share/code/code --unity-launch %U",
        displayName: "Visual Studio Code",
        icon: "code",
      },
      {
        commandline: "/usr/bin/foobar %U",
        displayName: "Foobar",
        icon: null,
      },
    ],
  });

  directoryService.AppInfo = originalAppInfo;
  directoryService.File = originalFile;

  gioService.communicate = originalCommunicate;
  gioService.queryInfo = originalQueryInfo;
});

test("inverts", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [
    "config.sub",
    "usb.ids",
    "magic.mgc",
    "pci.ids",
    "node_modules",
    "config.guess",
  ].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  tab.selected = [1, 3];
  directoryService.invert();
  expect(tab.selected.slice()).toEqual([0, 2, 4, 5]);
  directoryService.tabs = originalTabs;
});

test("inverts, excluding dotdot", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const originalShowHidSys = directoryService.shouldShowHidSys;
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = ["..", ".cache", "config.sub", "usb.ids"].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  tab.selected = [2, 3];
  directoryService.shouldShowHidSys = true;
  directoryService.invert();
  expect(tab.selected.slice()).toEqual([1]);
  directoryService.tabs = originalTabs;
  directoryService.shouldShowHidSys = originalShowHidSys;
});

test("reports issue", () => {
  const originalGtk = directoryService.Gtk;
  const show_uri = expect.createSpy();
  /** @type {any} */ const Gtk = { show_uri };
  directoryService.Gtk = Gtk;

  directoryService.issue();
  expect(
    /github/.test(nullthrows(show_uri.calls[0]).arguments[1]),
  ).toBeTruthy();

  directoryService.Gtk = originalGtk;
});

test("lists files", () => {
  const originalLsTab = directoryService.lsTab;
  directoryService.lsTab = function () {
    arguments[arguments.length - 1]();
  };

  const originalPanels = JSON.parse(JSON.stringify(directoryService.panels));

  directoryService.panels[0] = {
    activeTabId: 0,
    history: ["file:///"],
    now: 0,
    tabIds: [0],
  };
  directoryService.ls("file:///tmp", 0);

  expect(directoryService.panels[0].history.length).toBe(2);
  expect(directoryService.panels[0].now).toBe(1);

  directoryService.panels = originalPanels;
  directoryService.lsTab = originalLsTab;
});

test("lists files in tab", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));

  const dirGFile = {
    enumerate_children_async: function () {
      arguments[arguments.length - 1]();
    },

    enumerate_children_finish: () => ({
      next_files_async: function () {
        arguments[arguments.length - 1]();
      },

      next_files_finish: () => [
        {
          get_attribute_as_string: () => "33204",
          get_display_name: () => "file.txt",
          get_file_type: () => FileType.REGULAR,
          get_icon: () => ({
            to_string: () => "some gio icon",
          }),
          get_modification_time: () => ({
            tv_sec: 0,
          }),
          get_name: () => "?@$/@!#$/*@!)(#</>E",
          get_size: () => 1,
        },
      ],
    }),

    /** @param {string} name */
    get_child: (name) => ({
      get_uri: () => "file:///tmp/" + name,
    }),

    get_parent: () => false,

    get_uri: () => "file:///tmp",

    query_info_async: function () {
      arguments[arguments.length - 1]();
    },

    query_info_finish: () => ({
      get_attribute_as_string: () => "17405",
      get_display_name: () => "/",
      get_file_type: () => FileType.DIRECTORY,
      get_icon: () => ({
        to_string: () => "some gio icon",
      }),
      get_modification_time: () => ({
        tv_sec: 0,
      }),
      get_name: () => "/",
      get_size: () => 1,
    }),
  };

  const originalGio = gioService.Gio;
  /** @type {any} */
  const Gio = {
    File: {
      new_for_uri: () => dirGFile,
    },
  };
  gioService.Gio = Gio;

  directoryService.lsTab(0, "file:///tmp");

  const tab = nullthrows(directoryService.tabs[0]);
  expect(tab.location).toBe("file:///tmp");
  expect(toJS(tab.files)).toEqual([
    {
      displayName: ".",
      fileType: FileType.DIRECTORY,
      icon: "some gio icon",
      iconType: "GICON",
      mode: "1775",
      modificationTime: 0,
      mountUri: "file:///",
      name: ".",
      size: 1,
      uri: "file:///tmp",
    },
    {
      displayName: "file.txt",
      fileType: FileType.REGULAR,
      icon: "some gio icon",
      iconType: "GICON",
      mode: "0664",
      modificationTime: 0,
      mountUri: "",
      name: "?@$/@!#$/*@!)(#</>E",
      size: 1,
      uri: "file:///tmp/?@$/@!#$/*@!)(#</>E",
    },
  ]);

  gioService.Gio = originalGio;
  directoryService.tabs = originalTabs;
});

test("makes child directory", () => {
  const originalPrompt = dialogService.prompt;
  dialogService.prompt = function () {
    arguments[arguments.length - 1]("someDir");
  };

  const originalGio = gioService.Gio;
  /** @type {any} */
  const Gio = {
    File: {
      new_for_uri: () => ({
        make_directory_async: function () {
          arguments[arguments.length - 1]();
        },
        make_directory_finish: () => {},
      }),
    },
  };
  gioService.Gio = Gio;

  const originalRefresh = directoryService.refresh;
  directoryService.refresh = expect.createSpy();

  directoryService.mkdir();
  expect(directoryService.refresh).toHaveBeenCalled();

  dialogService.prompt = originalPrompt;
  gioService.Gio = originalGio;
  directoryService.refresh = originalRefresh;
});

test("makes child directory, alerting on error", () => {
  const originalAlert = dialogService.alert;
  const originalPrompt = dialogService.prompt;
  dialogService.alert = expect.createSpy();
  dialogService.prompt = function () {
    arguments[arguments.length - 1]("someDir");
  };

  const originalGio = gioService.Gio;
  /** @type {any} */
  const Gio = {
    File: {
      new_for_uri: () => ({
        make_directory_async: function () {
          arguments[arguments.length - 1]();
        },
        make_directory_finish: () => {
          throw new Error("Not supported.");
        },
      }),
    },
  };
  gioService.Gio = Gio;

  const originalGetActiveTab = directoryService.getActiveTab;
  const originalRefresh = directoryService.refresh;
  directoryService.getActiveTab = () => ({
    ...new schema.Tab(),
    location: "trash:///",
  });
  directoryService.refresh = () => {};

  directoryService.mkdir();
  expect(dialogService.alert).toHaveBeenCalledWith("Not supported.");

  dialogService.alert = originalAlert;
  dialogService.prompt = originalPrompt;
  gioService.Gio = originalGio;
  directoryService.getActiveTab = originalGetActiveTab;
  directoryService.refresh = originalRefresh;
});

test("opens terminal", () => {
  const originalGio = gioService.Gio;
  /** @type {any} */
  const Gio = {
    SubprocessLauncher: function () {
      this.set_cwd = () => {};
      this.set_flags = () => {};
      this.spawnv = () => {};
    },
  };
  gioService.Gio = Gio;

  directoryService.terminal();

  gioService.Gio = originalGio;
});

test("switches panel to next tab", () => {
  const originalActivePanelId = directoryService.activePanelId;
  const originalPanels = JSON.parse(JSON.stringify(directoryService.panels));
  directoryService.activePanelId = 0;
  directoryService.panels[0] = {
    ...new schema.Panel(),
    activeTabId: 0,
    history: [],
    tabIds: [0, 2, 8],
  };

  directoryService.nextTab();
  expect(directoryService.panels[0].activeTabId).toBe(2);

  directoryService.nextTab();
  expect(directoryService.panels[0].activeTabId).toBe(8);

  directoryService.nextTab();
  expect(directoryService.panels[0].activeTabId).toBe(0);

  directoryService.activePanelId = originalActivePanelId;
  directoryService.panels = originalPanels;
});

test("switches panel to prev tab", () => {
  const originalActivePanelId = directoryService.activePanelId;
  const originalPanels = JSON.parse(JSON.stringify(directoryService.panels));

  directoryService.activePanelId = 0;
  directoryService.panels[0] = {
    ...new schema.Panel(),
    activeTabId: 0,
    history: [],
    tabIds: [0, 2, 8],
  };

  directoryService.prevTab();
  expect(directoryService.panels[0].activeTabId).toBe(8);

  directoryService.prevTab();
  expect(directoryService.panels[0].activeTabId).toBe(2);

  directoryService.prevTab();
  expect(directoryService.panels[0].activeTabId).toBe(0);

  directoryService.activePanelId = originalActivePanelId;
  directoryService.panels = originalPanels;
});

test("opens dotdot", () => {
  const originalLevelUp = directoryService.levelUp;
  directoryService.levelUp = expect.createSpy();
  directoryService.open();
  expect(directoryService.levelUp).toHaveBeenCalled();
  directoryService.levelUp = originalLevelUp;
});

test("opens directory", () => {
  const originalLs = directoryService.ls;
  directoryService.ls = expect.createSpy();
  directoryService.open();
  expect(directoryService.ls).toHaveBeenCalledWith("file:///", 0);
  directoryService.ls = originalLs;
});

test("opens file, alerting if error", () => {
  const originalAlert = dialogService.alert;
  dialogService.alert = expect.createSpy();

  const originalQueryInfo = gioService.queryInfo;
  gioService.queryInfo = function () {
    arguments[arguments.length - 1]({
      toString: () => "error message",
    });
  };

  const originalGetCursor = directoryService.getCursor;
  directoryService.getCursor = () => ({
    ...new schema.File(),
    uri: "file:///foo.bin",
  });

  directoryService.open();
  expect(dialogService.alert).toHaveBeenCalledWith("error message");

  dialogService.alert = originalAlert;
  gioService.queryInfo = originalQueryInfo;
  directoryService.getCursor = originalGetCursor;
});

test("opens file, alerting if no handlers", () => {
  const originalAppInfo = directoryService.AppInfo;
  const originalFile = directoryService.File;

  /** @type {any} */
  const AppInfo = {
    get_all_for_type: () => [],
    get_default_for_type: () => false,
  };

  const originalAlert = dialogService.alert;
  const alert = expect.createSpy();
  dialogService.alert = alert;

  /** @type {any} */
  const File = {
    new_for_uri: () => ({}),
  };

  const originalCommunicate = gioService.communicate;
  const originalQueryInfo = gioService.queryInfo;

  gioService.communicate = function () {
    arguments[arguments.length - 1](undefined, "something random");
  };
  gioService.queryInfo = function () {
    arguments[arguments.length - 1](undefined, {
      get_content_type: () => "text/plain",
    });
  };

  const originalGetCursor = directoryService.getCursor;
  directoryService.getCursor = () => ({
    ...new schema.File(),
    uri: "file:///foo.bin",
  });

  directoryService.AppInfo = AppInfo;
  directoryService.File = File;

  directoryService.open();
  expect(
    /text.plain/.test(nullthrows(alert.calls[0]).arguments[0]),
  ).toBeTruthy();

  directoryService.AppInfo = originalAppInfo;
  directoryService.File = originalFile;
  dialogService.alert = originalAlert;
  gioService.communicate = originalCommunicate;
  gioService.queryInfo = originalQueryInfo;
  directoryService.getCursor = originalGetCursor;
});

test("opens file", () => {
  /** @type {any} */
  const AppInfo = {
    get_all_for_type: () => [],

    get_default_for_type: () => ({
      get_commandline: () => "/usr/bin/gedit %U",
      get_display_name: () => "Text Editor",
      get_icon: () => ({
        to_string: () => "gedit",
      }),
    }),
  };

  const originalCommunicate = gioService.communicate;
  const originalLaunch = gioService.launch;
  const originalQueryInfo = gioService.queryInfo;

  gioService.communicate = function () {
    arguments[arguments.length - 1](undefined, "something random");
  };
  gioService.launch = expect.createSpy();
  gioService.queryInfo = function () {
    arguments[arguments.length - 1](undefined, {
      get_content_type: () => "text/plain",
    });
  };

  const originalGetCursor = directoryService.getCursor;
  directoryService.getCursor = () => ({
    ...new schema.File(),
    uri: "file:///foo.bar",
  });

  const originalAppInfo = directoryService.AppInfo;
  directoryService.AppInfo = AppInfo;

  directoryService.open();

  expect(gioService.launch).toHaveBeenCalledWith(
    {
      commandline: "/usr/bin/gedit %U",
      displayName: "Text Editor",
      icon: "gedit",
    },

    ["file:///foo.bar"],
  );

  directoryService.AppInfo = originalAppInfo;
  gioService.communicate = originalCommunicate;
  gioService.launch = originalLaunch;
  gioService.queryInfo = originalQueryInfo;
  directoryService.getCursor = originalGetCursor;
});

test("opens place, mounting if no root", () => {
  /** @type {schema.Place} */
  const place = {
    canUnmount: false,
    filesystemFree: 0,
    filesystemSize: 0,
    icon: ". GThemedIcon drive-harddisk-usb drive-harddisk drive",
    iconType: "GICON",
    isShadowed: false,
    name: "System",
    rootUri: null,
    uuid: "random-uuid",
  };

  const handleUuid = expect.createSpy();

  const originalGetActive = placeService.getActive;
  const originalMountUuid = placeService.mountUuid;

  placeService.getActive = () => undefined;
  /**
   * @param {string} uuid
   * @param {() => void} callback
   */
  placeService.mountUuid = (uuid, callback) => {
    handleUuid(uuid);
    place.rootUri = "file:///media/System";
    callback();
  };

  const handleLocation = expect.createSpy();

  const originalTabs = directoryService.tabs;
  const originalLsTab = directoryService.lsTab;

  directoryService.tabs = {
    0: new schema.Tab(),
    1: new schema.Tab(),
  };
  /**
   * @param {number} _
   * @param {string} uri
   * @param {() => void} callback
   */
  directoryService.lsTab = (_, uri, callback) => {
    handleLocation(uri);
    callback();
  };

  directoryService.openPlace(0, place);

  expect(handleUuid).toHaveBeenCalledWith("random-uuid");
  expect(handleLocation).toHaveBeenCalledWith("file:///media/System");

  placeService.getActive = originalGetActive;
  placeService.mountUuid = originalMountUuid;

  directoryService.lsTab = originalLsTab;
  directoryService.tabs = originalTabs;
});

test("opens place, taking location from other panel if same root", () => {
  /** @type {schema.Place} */
  const otherPlace = {
    canUnmount: false,
    filesystemFree: 0,
    filesystemSize: 0,
    icon: "computer",
    iconType: "ICON_NAME",
    isShadowed: false,
    name: "/",
    rootUri: "file:///",
    uuid: null,
  };

  const originalGetActive = placeService.getActive;
  placeService.getActive = () => otherPlace;

  const handleLocation = expect.createSpy();

  const originalLsTab = directoryService.lsTab;
  const originalTabs = directoryService.tabs;

  directoryService.tabs = {
    0: new schema.Tab(),
    1: { ...new schema.Tab(), location: "file:///usr/share" },
  };
  /**
   * @param {number} _
   * @param {string} uri
   * @param {() => void} callback
   */
  directoryService.lsTab = (_, uri, callback) => {
    handleLocation(uri);
    callback();
  };

  directoryService.openPlace(0, otherPlace);
  expect(handleLocation).toHaveBeenCalledWith("file:///usr/share");

  placeService.getActive = originalGetActive;
  directoryService.lsTab = originalLsTab;
  directoryService.tabs = originalTabs;
});

test("opens place", () => {
  const originalActivePanelId = directoryService.activePanelId;

  const originalGetActive = placeService.getActive;
  placeService.getActive = () => undefined;

  const handleLocation = expect.createSpy();

  const originalLsTab = directoryService.lsTab;
  const originalTabs = directoryService.tabs;

  directoryService.tabs = {
    0: new schema.Tab(),
    1: new schema.Tab(),
  };

  /**
   * @param {number} _
   * @param {string} uri
   * @param {() => void} callback
   */
  directoryService.lsTab = (_, uri, callback) => {
    handleLocation(uri);
    callback();
  };

  /** @type {schema.Place} */
  const place = {
    canUnmount: false,
    filesystemFree: 0,
    filesystemSize: 0,
    icon: "computer",
    iconType: "ICON_NAME",
    isShadowed: false,
    name: "/",
    rootUri: "file:///tmp",
    uuid: null,
  };

  directoryService.openPlace(1, place);

  expect(directoryService.activePanelId).toBe(1);
  expect(handleLocation).toHaveBeenCalledWith("file:///tmp");

  directoryService.activePanelId = originalActivePanelId;
  directoryService.lsTab = originalLsTab;
  directoryService.tabs = originalTabs;
  placeService.getActive = originalGetActive;
});

test("removes tab, active if no id", () => {
  const originalActivePanelId = directoryService.activePanelId;
  const originalPanels = JSON.parse(JSON.stringify(directoryService.panels));

  directoryService.activePanelId = 1;
  directoryService.panels[1] = {
    ...new schema.Panel(),
    activeTabId: 1,
    tabIds: [1, 2],
  };

  directoryService.removeTab();

  expect(directoryService.panels[1].activeTabId).toBe(2);
  expect(toJS(directoryService.panels[1].tabIds)).toEqual([2]);

  directoryService.activePanelId = originalActivePanelId;
  directoryService.panels = originalPanels;
});

test("removes tab", () => {
  const originalActivePanelId = directoryService.activePanelId;
  const originalPanels = JSON.parse(JSON.stringify(directoryService.panels));

  directoryService.activePanelId = 1;
  directoryService.panels[1] = {
    ...new schema.Panel(),
    activeTabId: 1,
    tabIds: [1, 2],
  };

  directoryService.removeTab(1);

  expect(directoryService.panels[1].activeTabId).toBe(2);
  expect(toJS(directoryService.panels[1].tabIds)).toEqual([2]);

  directoryService.activePanelId = originalActivePanelId;
  directoryService.panels = originalPanels;
});

test("saves selected", () => {
  const originalActivePanelId = directoryService.activePanelId;
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[1]);
  tab.cursor = 0;
  tab.selected = [];
  directoryService.selected(1, [3, 4, 5]);
  expect(tab.selected.slice()).toEqual([3, 4, 5]);
  directoryService.activePanelId = originalActivePanelId;
  directoryService.tabs = originalTabs;
});

test("selects all", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [
    "config.sub",
    "usb.ids",
    "magic.mgc",
    "pci.ids",
    "node_modules",
    "config.guess",
  ].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  directoryService.selectAll();
  expect(tab.selected.slice()).toEqual([0, 1, 2, 3, 4, 5]);
  directoryService.tabs = originalTabs;
});

test("selects all, excluding dotdot", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = ["..", ".config", "config.sub", "usb.ids"].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  directoryService.shouldShowHidSys = true;
  directoryService.selectAll();
  expect(tab.selected.slice()).toEqual([1, 2, 3]);
  directoryService.tabs = originalTabs;
});

test("selects diff, empty selected if all equal", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [new schema.File()];
  const tab1 = nullthrows(directoryService.tabs[1]);
  tab1.files = [new schema.File()];
  directoryService.selectDiff();
  expect(tab.selected.length).toBe(0);
  expect(tab1.selected.length).toBe(0);
  directoryService.tabs = originalTabs;
});

test("selects diff, comparing name", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [{ ...new schema.File(), name: "style.css" }];
  const tab1 = nullthrows(directoryService.tabs[1]);
  tab1.files = [{ ...new schema.File(), name: "main.js" }];
  directoryService.selectDiff();
  expect(tab.selected.slice()).toEqual([0]);
  expect(tab1.selected.slice()).toEqual([0]);
  directoryService.tabs = originalTabs;
});

test("selects diff, comparing mtime", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [{ ...new schema.File(), modificationTime: 0 }];
  const tab1 = nullthrows(directoryService.tabs[1]);
  tab1.files = [{ ...new schema.File(), modificationTime: 1 }];
  directoryService.selectDiff();
  expect(tab.selected.slice()).toEqual([0]);
  expect(tab1.selected.slice()).toEqual([0]);
  directoryService.tabs = originalTabs;
});

test("selects diff, comparing size", () => {
  const originalTabs = directoryService.tabs;
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [{ ...new schema.File(), size: 0 }];
  const tab1 = nullthrows(directoryService.tabs[1]);
  tab1.files = [{ ...new schema.File(), size: 1 }];
  directoryService.selectDiff();
  expect(tab.selected.slice()).toEqual([0]);
  expect(tab1.selected.slice()).toEqual([0]);
  directoryService.tabs = originalTabs;
});

test("selects diff, skipping dotdot", () => {
  const originalTabs = directoryService.tabs;
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [{ ...new schema.File(), name: "..", size: 0 }];
  const tab1 = nullthrows(directoryService.tabs[1]);
  tab1.files = [{ ...new schema.File(), name: "..", size: 1 }];
  directoryService.selectDiff();
  expect(tab.selected.length).toBe(0);
  expect(tab1.selected.length).toBe(0);
  directoryService.tabs = originalTabs;
});

test("selects glob", () => {
  const originalPrompt = dialogService.prompt;
  dialogService.prompt = function () {
    arguments[arguments.length - 1]("*.ids");
  };
  const originalTabs = directoryService.tabs;
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [
    "config.sub",
    "usb.ids",
    "magic.mgc",
    "pci.ids",
    "node_modules",
    "config.guess",
  ].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  tab.selected = [];
  directoryService.selectGlob();
  expect(tab.selected.slice()).toEqual([1, 3]);
  dialogService.prompt = originalPrompt;
  directoryService.tabs = originalTabs;
});

test("selects glob, noop if empty pattern", () => {
  const originalPrompt = dialogService.prompt;
  dialogService.prompt = function () {
    arguments[arguments.length - 1]("");
  };
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = [
    "config.sub",
    "usb.ids",
    "magic.mgc",
    "pci.ids",
    "node_modules",
    "config.guess",
  ].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  tab.selected = [1, 3];
  directoryService.selectGlob();
  expect(tab.selected.slice()).toEqual([1, 3]);
  dialogService.prompt = originalPrompt;
  directoryService.tabs = originalTabs;
});

test("selects glob, excluding dotdot", () => {
  const originalPrompt = dialogService.prompt;
  dialogService.prompt = function () {
    arguments[arguments.length - 1]("*");
  };
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.files = ["..", ".config", "pci.ids"].map((name) => {
    const file = new schema.File();
    file.name = name;
    return file;
  });
  tab.selected = [];
  directoryService.shouldShowHidSys = true;
  directoryService.selectGlob();
  expect(tab.selected.slice()).toEqual([1, 2]);
  dialogService.prompt = originalPrompt;
  directoryService.tabs = originalTabs;
});

test("sets active tab", () => {
  const originalPanels = JSON.parse(JSON.stringify(directoryService.panels));
  directoryService.panels[0] = {
    ...new schema.Panel(),
    activeTabId: -1,
    tabIds: [0],
  };
  directoryService.setActiveTab(0);
  expect(directoryService.panels[0].activeTabId).toBe(0);
  directoryService.panels = originalPanels;
});

test("sets files, adjusting selected and cursor if fewer", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  directoryService.tabs[0] = {
    ...new schema.Tab(),
    cursor: 2,
    files: [0, 1, 2].map((i) => ({
      displayName: `${i}`,
      fileType: FileType.REGULAR,
      icon: "computer",
      iconType: "ICON_NAME",
      mode: "0755",
      modificationTime: Date.now(),
      mountUri: `file:///`,
      name: `${i}`,
      size: 0,
      uri: `file:///${i}`,
    })),
    location: "file:///",
    selected: [0, 1, 2],
    sortedBy: "ext",
  };
  directoryService.setTab({
    files: [0, 1].map((i) => ({
      displayName: `${i}`,
      fileType: FileType.REGULAR,
      icon: "computer",
      iconType: "ICON_NAME",
      mode: "0755",
      modificationTime: Date.now(),
      mountUri: `file:///`,
      name: `${i}`,
      size: 0,
      uri: `file:///${i}`,
    })),
    id: 0,
    location: "file:///",
  });
  expect(directoryService.tabs[0].cursor).toBe(1);
  expect(directoryService.tabs[0].selected.slice()).toEqual([0, 1]);
  directoryService.tabs = originalTabs;
});

test("sets files, not crashing if handling zero", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  directoryService.tabs[0] = {
    ...new schema.Tab(),
    cursor: 2,
    files: [0, 1, 2].map((i) => ({
      displayName: `${i}`,
      fileType: FileType.REGULAR,
      icon: "computer",
      iconType: "ICON_NAME",
      mode: "0755",
      modificationTime: Date.now(),
      mountUri: `file:///`,
      name: `${i}`,
      size: 0,
      uri: `file:///${i}`,
    })),
    location: "file:///",
    selected: [0, 1, 2],
    sortedBy: "ext",
  };
  directoryService.setTab({ files: [], id: 0, location: "trash:///" });
  expect(directoryService.tabs[0].cursor).toBe(0);
  expect(directoryService.tabs[0].selected.length).toBe(0);
  directoryService.tabs = originalTabs;
});

test("toggles hidden file visibility", () => {
  const originalShowHidSys = directoryService.shouldShowHidSys;
  directoryService.shouldShowHidSys = false;

  directoryService.showHidSys();
  expect(directoryService.shouldShowHidSys).toBe(true);

  directoryService.showHidSys();
  expect(directoryService.shouldShowHidSys).toBe(false);

  directoryService.shouldShowHidSys = originalShowHidSys;
});

test("sorts files in tab", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.cursor = 0;
  tab.files = [
    ["..", 9, 1029],
    ["config.sub", 2, 4324],
    ["usb.ids", 1, 12],
    ["magic.mgc", 0, 98740],
    ["pci.ids", 4, 99],
    ["node_modules", 5, 709],
    ["config.guess", 3, 555],
  ].map((props) => {
    const [name, modificationTime, size] = props;
    /** @type {any} */
    const file = new schema.File();
    file.fileType =
      name === "node_modules" ? FileType.DIRECTORY : FileType.REGULAR;
    file.modificationTime = modificationTime;
    file.name = name;
    file.size = size;
    return file;
  });
  tab.selected = [];
  tab.sortedBy = "";

  directoryService.sorted({ by: "filename", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "..",
    "node_modules",
    "config.guess",
    "config.sub",
    "magic.mgc",
    "pci.ids",
    "usb.ids",
  ]);

  directoryService.sorted({ by: "filename", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "..",
    "node_modules",
    "usb.ids",
    "pci.ids",
    "magic.mgc",
    "config.sub",
    "config.guess",
  ]);

  directoryService.sorted({ by: "ext", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "..",
    "node_modules",
    "config.guess",
    "pci.ids",
    "usb.ids",
    "magic.mgc",
    "config.sub",
  ]);

  directoryService.sorted({ by: "ext", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "..",
    "node_modules",
    "config.sub",
    "magic.mgc",
    "usb.ids",
    "pci.ids",
    "config.guess",
  ]);

  directoryService.sorted({ by: "size", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "..",
    "node_modules",
    "usb.ids",
    "pci.ids",
    "config.guess",
    "config.sub",
    "magic.mgc",
  ]);

  directoryService.sorted({ by: "size", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "..",
    "node_modules",
    "magic.mgc",
    "config.sub",
    "config.guess",
    "pci.ids",
    "usb.ids",
  ]);

  directoryService.sorted({ by: "mtime", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "..",
    "node_modules",
    "magic.mgc",
    "usb.ids",
    "config.sub",
    "config.guess",
    "pci.ids",
  ]);

  directoryService.sorted({ by: "mtime", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "..",
    "node_modules",
    "pci.ids",
    "config.guess",
    "config.sub",
    "usb.ids",
    "magic.mgc",
  ]);

  directoryService.tabs = originalTabs;
});

test("ignores dots in dir names when sorting by ext", () => {
  const originalTabs = JSON.parse(JSON.stringify(directoryService.tabs));
  const tab = nullthrows(directoryService.tabs[0]);
  tab.cursor = 0;
  tab.files = ["n.w.a", "run-d.m.c", "b.g knocc out & dresta"].map((name) => {
    const file = new schema.File();
    file.fileType = FileType.DIRECTORY;
    file.modificationTime = 0;
    file.name = name;
    return file;
  });
  tab.selected = [];
  tab.sortedBy = "";

  directoryService.sorted({ by: "ext", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "b.g knocc out & dresta",
    "n.w.a",
    "run-d.m.c",
  ]);

  directoryService.sorted({ by: "ext", id: 0 });
  expect(tab.files.map((x) => x.name)).toEqual([
    "run-d.m.c",
    "n.w.a",
    "b.g knocc out & dresta",
  ]);

  directoryService.tabs = originalTabs;
});

test("swaps", () => {
  const originalLsTab = directoryService.lsTab;
  const originalTabs = directoryService.tabs;

  directoryService.tabs = {
    0: { ...new schema.Tab(), location: "file:///" },
    1: { ...new schema.Tab(), location: "file:///tmp" },
  };
  directoryService.lsTab = expect.createSpy();

  directoryService.swap();

  expect(directoryService.lsTab).toHaveBeenCalledWith(0, "file:///tmp");
  expect(directoryService.lsTab).toHaveBeenCalledWith(1, "file:///");

  directoryService.lsTab = originalLsTab;
  directoryService.tabs = originalTabs;
});

test("toggles active panel", () => {
  const originalActivePanelId = directoryService.activePanelId;

  directoryService.activePanelId = 0;

  directoryService.toggleActive();
  expect(directoryService.activePanelId).toBe(1);

  directoryService.toggleActive();
  expect(directoryService.activePanelId).toBe(0);

  directoryService.activePanelId = originalActivePanelId;
});

test("views, rejecting if no env var", () => {
  const originalAlert = dialogService.alert;
  dialogService.alert = expect.createSpy();

  const originalTerminal = directoryService.terminal;
  directoryService.terminal = expect.createSpy();

  directoryService.env = { PAGER: undefined };
  directoryService.view();

  expect(dialogService.alert).toHaveBeenCalled();
  expect(directoryService.terminal).toHaveBeenCalledTimes(0);

  dialogService.alert = originalAlert;
  directoryService.terminal = originalTerminal;
});

test("views, rejecting if file not local", () => {
  const originalAlert = dialogService.alert;
  dialogService.alert = expect.createSpy();

  const originalTerminal = directoryService.terminal;
  directoryService.terminal = expect.createSpy();

  const originalGetCursor = directoryService.getCursor;
  directoryService.getCursor = () => ({
    ...new schema.File(),
    uri: "sftp://foo@bar/baz",
  });

  directoryService.env = { PAGER: "less" };
  directoryService.view();

  expect(dialogService.alert).toHaveBeenCalled();
  expect(directoryService.terminal).toHaveBeenCalledTimes(0);

  dialogService.alert = originalAlert;
  directoryService.terminal = originalTerminal;
  directoryService.getCursor = originalGetCursor;
});

test("views", () => {
  const originalAlert = dialogService.alert;
  dialogService.alert = expect.createSpy();

  const originalTerminal = directoryService.terminal;
  directoryService.terminal = expect.createSpy();

  const originalGetCursor = directoryService.getCursor;
  directoryService.getCursor = () => ({
    ...new schema.File(),
    uri: "file:///foo.bar",
  });

  directoryService.env = { PAGER: "less" };
  directoryService.view();

  expect(directoryService.terminal).toHaveBeenCalledWith([
    "-e",
    "less",
    "/foo.bar",
  ]);

  dialogService.alert = originalAlert;
  directoryService.terminal = originalTerminal;
  directoryService.getCursor = originalGetCursor;
});
