const { h } = require("../Gjs/GtkInferno");
const { directoryService } = require("../Directory/DirectoryService");
const TabListItem = require("./TabListItem").default;
const { expect } = require("../Test/Test");

describe("TabListItem", () => {
  it("requests active tab change on click without crashing", () => {
    const originalTabs = directoryService.tabs;
    directoryService.tabs =  {
      "0": { location: "file:///" },
      "1": { location: "sftp:///test@example.com/foo/bar" },
    };

    const originalSetActiveTab = directoryService.setActiveTab;
    directoryService.setActiveTab = expect.createSpy();

    new TabListItem({
      active: false,
      icon: "",
      id: 0,
      panelId: 1,
    })
      .handleClicked();

    expect(directoryService.setActiveTab).toHaveBeenCalledWith(0);

    directoryService.setActiveTab = originalSetActiveTab;
    directoryService.tabs = originalTabs;
  });
});
