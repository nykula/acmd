const Stats = require("./Stats").default;
const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("../Panel/PanelService");
const { tabService } = require("../Tab/TabService");
const { expect } = require("../Test/Test");

describe("Stats", () => {
  it("counts total size of selected files", () => {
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

    expect(new Stats().data).toEqual({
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
});

