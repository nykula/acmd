const { StateFlags } = imports.gi.Gtk;
const { noop } = require("lodash");
const Panel = require("./Panel").default;
const { h } = require("../Gjs/GtkInferno");
const { directoryService } = require("../Directory/DirectoryService");
const { expect } = require("../Test/Test");

describe("Panel", () => {
  it("counts total size stats for selected files", () => {
    const originalGetActiveTabId = directoryService.getActiveTabId;
    const originalGetVisibleTabFiles = directoryService.getVisibleTabFiles;
    const originalShouldShowHidSys = directoryService.shouldShowHidSys;
    const originalTabs = directoryService.tabs;

    directoryService.getActiveTabId = () => 0;
    directoryService.tabs = {
      "0": { selected: [0, 2] }
    };
    directoryService.shouldShowHidSys = false;
    directoryService.getVisibleTabFiles = () => [
      { name: "foo", size: 0 },
      { name: "bar", size: 10, },
      { name: "baz", size: 20 },
      { name: "qux", size: 30 },
    ];

    expect(new Panel().stats).toEqual({
      selectedCount: 2,
      selectedSize: 20,
      totalCount: 4,
      totalSize: 60,
    });

    directoryService.getActiveTabId = originalGetActiveTabId;
    directoryService.getVisibleTabFiles = originalGetVisibleTabFiles;
    directoryService.shouldShowHidSys = originalShouldShowHidSys;
    directoryService.tabs = originalTabs;
  });

  it("dispatches levelUp", () => {
    const originalLevelUp = directoryService.levelUp;
    directoryService.levelUp = expect.createSpy();
    new Panel({ id: 0 }).handleLevelUp();
    expect(directoryService.levelUp).toHaveBeenCalled();
    directoryService.levelUp = originalLevelUp;
  });

  it("selects location when isActive becomes true", () => {
    const originalActivePanelId = directoryService.activePanelId;
    directoryService.activePanelId = 1;

    const instance = new Panel({ id: 0 });
    directoryService.activePanelId = 0;

    /** @type {any} */
    const box = {
      add_controller: noop,
      set_state_flags: expect.createSpy(),
    };
    instance.refLocation(box);
    expect(box.set_state_flags).toHaveBeenCalledWith(
      StateFlags.SELECTED,
      false,
    );

    instance.componentWillUnmount();
    directoryService.activePanelId = originalActivePanelId;
  });

  it("unselects location when isActive becomes false", () => {
    const originalActivePanelId = directoryService.activePanelId;
    directoryService.activePanelId = 0;

    const instance = new Panel({ id: 0 });
    directoryService.activePanelId = 1;

    /** @type {any} */
    const box = {
      add_controller: noop,
      unset_state_flags: expect.createSpy(),
    };
    instance.refLocation(box);
    expect(box.unset_state_flags).toHaveBeenCalledWith(StateFlags.SELECTED);

    instance.componentWillUnmount();
    directoryService.activePanelId = originalActivePanelId;
  });
});

