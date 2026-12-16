const { StateFlags } = imports.gi.Gtk;
const { noop } = require("lodash");
const Panel = require("./Panel").default;
const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("./PanelService");
const { tabService } = require("../Tab/TabService");
const { expect } = require("../Test/Test");

describe("Panel", () => {
  it("counts total size stats for selected files", () => {
    const originalGetActiveTabId = panelService.getActiveTabId;
    const originalEntities = tabService.entities;
    const originalGetVisibleFiles = tabService.getVisibleFiles;
    const originalShowHidSys = tabService.showHidSys;

    panelService.getActiveTabId = () => 0;
    tabService.entities = {
      "0": { selected: [0, 2] }
    };
    tabService.showHidSys = false;
    tabService.getVisibleFiles = () => [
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

    panelService.getActiveTabId = originalGetActiveTabId;
    tabService.entities = originalEntities;
    tabService.getVisibleFiles = originalGetVisibleFiles;
    tabService.showHidSys = originalShowHidSys;
  });

  it("dispatches levelUp", () => {
    const originalLevelUp = panelService.levelUp;
    panelService.levelUp = expect.createSpy();
    new Panel({ id: 0 }).handleLevelUp();
    expect(panelService.levelUp).toHaveBeenCalled();
    panelService.levelUp = originalLevelUp;
  });

  it("selects location when isActive becomes true", () => {
    const originalActiveId = panelService.activeId;
    panelService.activeId = 1;

    const instance = new Panel({ id: 0 });
    panelService.activeId = 0;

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
    panelService.activeId = originalActiveId;
  });

  it("unselects location when isActive becomes false", () => {
    const originalActiveId = panelService.activeId;
    panelService.activeId = 0;

    const instance = new Panel({ id: 0 });
    panelService.activeId = 1;

    /** @type {any} */
    const box = {
      add_controller: noop,
      unset_state_flags: expect.createSpy(),
    };
    instance.refLocation(box);
    expect(box.unset_state_flags).toHaveBeenCalledWith(StateFlags.SELECTED);

    instance.componentWillUnmount();
    panelService.activeId = originalActiveId;
  });
});

