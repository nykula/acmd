const { FileType } = imports.gi.Gio;
const { dialogService } = require("../Dialog/DialogService");
const { directoryService } = require("../Directory/DirectoryService");
const { cursorService } = require("./CursorService");
const { gioService } = require("../Gio/GioService");
const { panelService } = require("../Panel/PanelService");
const { tabService } = require("../Tab/TabService");
const { expect } = require("../Test/Test");
const { uriService } = require("../Uri/UriService");

describe("CursorService", () => {
  it("edits, rejecting if no env var", () => {
    const originalAlert = dialogService.alert;
    dialogService.alert = expect.createSpy();

    const originalTerminal = directoryService.terminal;
    directoryService.terminal = expect.createSpy();

    cursorService.env = { EDITOR: undefined };
    cursorService.edit();

    expect(dialogService.alert).toHaveBeenCalled();
    expect(directoryService.terminal.calls.length).toBe(0);

    dialogService.alert = originalAlert;
    directoryService.terminal = originalTerminal;
  });

  it("edits, rejecting if file not local", () => {
    const originalAlert = dialogService.alert;
    dialogService.alert = expect.createSpy();

    const originalTerminal = directoryService.terminal;
    directoryService.terminal = expect.createSpy();

    const originalGetCursor = tabService.getCursor;
    tabService.getCursor = () => ({ uri: "sftp://foo@bar/baz" });

    cursorService.env = { EDITOR: "vim" };
    cursorService.edit();

    expect(dialogService.alert).toHaveBeenCalled();
    expect(directoryService.terminal.calls.length).toBe(0);

    dialogService.alert = originalAlert;
    directoryService.terminal = originalTerminal;
    tabService.getCursor = originalGetCursor;
  });

  it("edits", () => {
    const originalAlert = dialogService.alert;
    dialogService.alert = expect.createSpy();

    const originalTerminal = directoryService.terminal;
    directoryService.terminal = expect.createSpy();

    const originalGetCursor = tabService.getCursor;
    tabService.getCursor = () => ({ uri: "file:///foo.bar" });

    cursorService.env = { EDITOR: "vim" };
    cursorService.edit();

    expect(directoryService.terminal).toHaveBeenCalledWith([
      "-e",
      "vim",
      "/foo.bar",
    ]);

    dialogService.alert = originalAlert;
    directoryService.terminal = originalTerminal;
    tabService.getCursor = originalGetCursor;
  });

  it("gets handlers", () => {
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

    gioService.communicate = function() {
      arguments[arguments.length - 1](undefined, "something random");
    };
    gioService.queryInfo = function() {
      arguments[arguments.length - 1](undefined, {
        get_content_type: () => "text/plain",
      });
    };

    const originalAppInfo = cursorService.AppInfo;
    const originalFile = cursorService.File;

    cursorService.AppInfo = AppInfo;
    cursorService.File = File;

    const callback = expect.createSpy();
    cursorService.getHandlers("file:///foo.bar", callback);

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

    cursorService.AppInfo = originalAppInfo;
    cursorService.File = originalFile;

    gioService.communicate = originalCommunicate;
    gioService.queryInfo = originalQueryInfo;
  });

  it("opens dotdot", () => {
    const originalLevelUp = panelService.levelUp;
    panelService.levelUp = expect.createSpy();
    cursorService.open();
    expect(panelService.levelUp).toHaveBeenCalled();
    panelService.levelUp = originalLevelUp;
  });

  it("opens directory", () => {
    const originalLs = panelService.ls;
    panelService.ls = expect.createSpy();
    cursorService.open();
    expect(panelService.ls).toHaveBeenCalledWith("file:///", 0);
    panelService.ls = originalLs;
  });

  it("opens file, alerting if error", () => {
    const originalAlert = dialogService.alert;
    dialogService.alert = expect.createSpy();

    const originalCommunicate = gioService.communicate;
    gioService.communicate = function() {
      arguments[arguments.length - 1]({
        toString: () => "error message",
      });
    };

    const originalGetCursor = tabService.getCursor;
    tabService.getCursor = () => ({ uri: "file:///foo.bin" });

    cursorService.open();
    expect(dialogService.alert).toHaveBeenCalledWith("error message");

    dialogService.alert = originalAlert;
    gioService.communicate = originalCommunicate;
    tabService.getCursor = originalGetCursor;
  });

  it("opens file, alerting if no handlers", () => {
    const originalAppInfo = cursorService.AppInfo;
    const originalFile = cursorService.File;

    /** @type {any} */
    const AppInfo = {
      get_all_for_type: () => [],
      get_default_for_type: () => false,
    };

    const originalAlert = dialogService.alert;
    dialogService.alert = expect.createSpy();

    /** @type {any} */
    const File = {
      new_for_uri: () => ({}),
    };

    const originalCommunicate = gioService.communicate;
    const originalQueryInfo = gioService.queryInfo;

    gioService.File = File;
    gioService.communicate = function() {
      arguments[arguments.length - 1](undefined, "something random");
    };
    gioService.queryInfo = function() {
      arguments[arguments.length - 1](undefined, {
        get_content_type: () => "text/plain",
      });
    };

    const originalGetCursor = tabService.getCursor;
    tabService.getCursor = () => ({ uri: "file:///foo.bin" });

    cursorService.AppInfo = AppInfo;
    cursorService.File = File;

    cursorService.open();
    expect(/text.plain/.test(dialogService.alert.calls[0].arguments[0]))
      .toBeTruthy();

    cursorService.AppInfo = originalAppInfo;
    cursorService.File = originalFile;
    dialogService.alert = originalAlert;
    gioService.communicate = originalCommunicate;
    gioService.queryInfo = originalQueryInfo;
    tabService.getCursor = originalGetCursor;
  });

  it("opens file", () => {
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

    gioService.communicate = function() {
      arguments[arguments.length - 1](undefined, "something random");
    };
    gioService.launch = expect.createSpy();
    gioService.queryInfo = function() {
      arguments[arguments.length - 1](undefined, {
        get_content_type: () => "text/plain",
      });
    };

    const originalGetCursor = tabService.getCursor;
    tabService.getCursor = () => ({ uri: "file:///foo.bar" });

    const originalAppInfo = cursorService.AppInfo;
    cursorService.AppInfo = AppInfo;

    cursorService.open();

    expect(gioService.launch).toHaveBeenCalledWith(
      {
        commandline: "/usr/bin/gedit %U",
        displayName: "Text Editor",
        icon: "gedit",
      },

      ["file:///foo.bar"],
    );

    cursorService.AppInfo = originalAppInfo;
    gioService.communicate = originalCommunicate;
    gioService.launch = originalLaunch;
    gioService.queryInfo = originalQueryInfo;
    tabService.getCursor = originalGetCursor
  });

  it("views, rejecting if no env var", () => {
    const originalAlert = dialogService.alert;
    dialogService.alert = expect.createSpy();

    const originalTerminal = directoryService.terminal;
    directoryService.terminal = expect.createSpy();

    cursorService.env = { PAGER: undefined };
    cursorService.view();

    expect(dialogService.alert).toHaveBeenCalled();
    expect(directoryService.terminal.calls.length).toBe(0);

    dialogService.alert = originalAlert;
    directoryService.terminal = originalTerminal;
  });

  it("views, rejecting if file not local", () => {
    const originalAlert = dialogService.alert;
    dialogService.alert = expect.createSpy();

    const originalTerminal = directoryService.terminal;
    directoryService.terminal = expect.createSpy();

    const originalGetCursor = tabService.getCursor;
    tabService.getCursor = () => ({ uri: "sftp://foo@bar/baz" });

    cursorService.env = { PAGER: "less" };
    cursorService.view();

    expect(dialogService.alert).toHaveBeenCalled();
    expect(directoryService.terminal.calls.length).toBe(0);

    dialogService.alert = originalAlert;
    directoryService.terminal = originalTerminal;
    tabService.getCursor = originalGetCursor;
  });

  it("views", () => {
    const originalAlert = dialogService.alert;
    dialogService.alert = expect.createSpy();

    const originalTerminal = directoryService.terminal;
    directoryService.terminal = expect.createSpy();

    const originalGetCursor = tabService.getCursor;
    tabService.getCursor = () => ({ uri: "file:///foo.bar" });

    cursorService.env = { PAGER: "less" };
    cursorService.view();

    expect(directoryService.terminal).toHaveBeenCalledWith([
      "-e",
      "less",
      "/foo.bar",
    ]);

    dialogService.alert = originalAlert;
    directoryService.terminal = originalTerminal;
    tabService.getCursor = originalGetCursor;
  });
});
