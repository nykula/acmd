const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("../Panel/PanelService");
const TabListItem = require("./TabListItem").default;
const { tabService } = require("../Tab/TabService");
const { expect } = require("../Test/Test");

describe("TabListItem", () => {
  it("requests active tab change on click without crashing", () => {
    const originalEntities = tabService.entities;
    tabService.entities =  {
      "0": { location: "file:///" },
      "1": { location: "sftp:///test@example.com/foo/bar" },
    };

    const originalSetActiveTab = panelService.setActiveTab;
    panelService.setActiveTab = expect.createSpy();

    new TabListItem({
      active: false,
      icon: "",
      id: 0,
      panelId: 1,
      panelService: panelService,
      tabService: tabService,
    })
      .handleClicked();

    expect(panelService.setActiveTab).toHaveBeenCalledWith(0);

    panelService.setActiveTab = originalSetActiveTab;
    tabService.entities = originalEntities;
  });
});
