const { noop } = require("lodash");
const { dialogService } = require("../Dialog/DialogService");
const { directoryService } = require("./DirectoryService");
const { gioService } = require("../Gio/GioService");
const { panelService } = require("../Panel/PanelService");
const { expect } = require("../Test/Test");

describe("DirectoryService", () => {
  it("makes child directory", () => {
    const originalPrompt = dialogService.prompt;
    dialogService.prompt = function() {
      arguments[arguments.length - 1]("someDir");
    };

    const originalGio = gioService.Gio;
    /** @type {any} */
    const Gio = {
      File: {
        new_for_uri: () => ({
          make_directory_async: function() {
            arguments[arguments.length - 1]();
          },
          make_directory_finish: noop,
        }),
      },
    };
    gioService.Gio = Gio;

    const originalRefresh = panelService.refresh;
    panelService.refresh = expect.createSpy();

    directoryService.mkdir();
    expect(panelService.refresh).toHaveBeenCalled();

    dialogService.prompt = originalPrompt;
    gioService.Gio = originalGio;
    panelService.refresh = originalRefresh;
  });

  it("makes child directory, alerting on error", () => {
    const originalAlert = dialogService.alert;
    const originalPrompt = dialogService.prompt;
    dialogService.alert = expect.createSpy();
    dialogService.prompt = function() {
      arguments[arguments.length - 1]("someDir");
    };

    const originalGio = gioService.Gio;
    /** @type {any} */
    const Gio = {
      File: {
        new_for_uri: () => ({
          make_directory_async: function() {
            arguments[arguments.length - 1]();
          },
          make_directory_finish: () => {
            throw new Error("Not supported.");
          },
        }),
      },
    };
    gioService.Gio = Gio;

    const originalGetActiveTab = panelService.getActiveTab;
    const originalRefresh = panelService.refresh;
    panelService.getActiveTab = () => ({ location: "trash:///" });
    panelService.refresh = noop;

    directoryService.mkdir();
    expect(dialogService.alert).toHaveBeenCalledWith("Not supported.");

    dialogService.alert = originalAlert;
    dialogService.prompt = originalPrompt;
    gioService.Gio = originalGio;
    panelService.getActiveTab = originalGetActiveTab;
    panelService.refresh = originalRefresh;
  });

  it("opens terminal", () => {
    const originalGio = gioService.Gio;
    /** @type {any} */
    const Gio = {
      SubprocessLauncher: function() {
        this.set_cwd = noop;
        this.set_flags = noop;
        this.spawnv = noop;
      },
    };
    gioService.Gio = Gio;

    directoryService.terminal();

    gioService.Gio = originalGio;
  });
});
