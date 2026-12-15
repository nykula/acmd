const { toJS } = require("mobx");
const { Place } = require("../../domain/Place/Place");
const { placeService } = require("../Place/PlaceService");
const { tabService } = require("../Tab/TabService");
const { expect } = require("../Test/Test");
const { panelService } = require("./PanelService");

describe("PanelService", () => {
  it("creates tab, cloning active tab in active panel", () => {
    const originalEntities = tabService.entities;

    /** @type {any[]} */
    const files = [{ name: "foo" }, { name: "bar" }];

    tabService.entities[0] = {
      cursor: 1,
      files,
      location: "file:///",
      selected: [],
      sortedBy: "-date",
    };

    const originalActiveId = panelService.activeId;
    const originalPanelEntities = panelService.entities;

    panelService.activeId = 0;
    panelService.entities[0] = {
      activeTabId: 0,
      history: [],
      now: 0,
      tabIds: [0],
    };
    panelService.createTab();

    const panel = panelService.entities[0];
    expect(panel.activeTabId).toBe(2);
    expect(panel.tabIds).toEqual([0, 2]);

    const tab = tabService.entities[2];
    expect(tab.cursor).toBe(1);
    expect(tab.files.length).toEqual(files.length);
    expect(tab.files[0]).toEqual(files[0]);
    expect(tab.location).toBe("file:///");
    expect(tab.selected.length).toBe(0);
    expect(tab.sortedBy).toBe("-date");

    tabService.entities = originalEntities;
    panelService.activeId = originalActiveId;
    panelService.entities = originalPanelEntities;
  });

  it("opens location of source in destination", () => {
    const originalEntities = tabService.entities;
    const originalLs = tabService.ls;

    tabService.entities = {
      0: { location: "file:///tmp" },
      1: {},
    };
    tabService.ls = expect.createSpy();

    panelService.setActiveTab(0);
    panelService.equal();

    expect(tabService.ls).toHaveBeenCalledWith(1, "file:///tmp");

    tabService.entities = originalEntities;
    tabService.ls = originalLs;
  });

  it("lists files", () => {
    const originalLs = tabService.ls;
    tabService.ls = function() {
      arguments[arguments.length - 1]();
    };

    const originalEntities = panelService.entities;

    panelService.entities[0] = {
      activeTabId: 0,
      history: ["file:///"],
      now: 0,
      tabIds: [0],
    };
    panelService.ls("file:///tmp", 0);

    expect(panelService.entities[0].history.length).toBe(2);
    expect(panelService.entities[0].now).toBe(1);

    tabService.ls = originalLs;
    panelService.entities = originalEntities;
  });

  it("switches panel to next tab", () => {
    const originalEntities = panelService.entities;
    panelService.entities[0] = {
      activeTabId: 0,
      history: [],
      tabIds: [0, 2, 8],
    };

    panelService.nextTab();
    expect(panelService.entities[0].activeTabId).toBe(2);

    panelService.nextTab();
    expect(panelService.entities[0].activeTabId).toBe(8);

    panelService.nextTab();
    expect(panelService.entities[0].activeTabId).toBe(0);

    panelService.entities = originalEntities;
  });

  it("switches panel to prev tab", () => {
    const originalActiveId = panelService.activeId;
    const originalEntities = panelService.entities;

    panelService.activeId = 0;
    panelService.entities[0] = {
      activeTabId: 0,
      history: [],
      tabIds: [0, 2, 8],
    };

    panelService.prevTab();
    expect(panelService.entities[0].activeTabId).toBe(8);

    panelService.prevTab();
    expect(panelService.entities[0].activeTabId).toBe(2);

    panelService.prevTab();
    expect(panelService.entities[0].activeTabId).toBe(0);

    panelService.activeId = originalActiveId;
    panelService.entities = originalEntities;
  });

  it("opens place, mounting if no root", () => {
    /** @type {Place} */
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

    placeService.getActive = () => false;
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

    const originalEntities = tabService.entities;
    const originalLs = tabService.ls;

    tabService.entities = {
      0: {},
      1: {},
    };
    /**
      * @param {number} _
      * @param {string} uri
      * @param {() => void} callback
      */
    tabService.ls = (_, uri, callback) => {
      handleLocation(uri);
      callback();
    };

    panelService.openPlace(0, place);

    expect(handleUuid).toHaveBeenCalledWith("random-uuid");
    expect(handleLocation).toHaveBeenCalledWith("file:///media/System");

    placeService.getActive = originalGetActive;
    placeService.mountUuid = originalMountUuid;

    tabService.entities = originalEntities;
    tabService.ls = originalLs;
  });

  it("opens place, taking location from other panel if same root", () => {
    /** @type {Place} */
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

    const originalEntities = tabService.entities;
    const originalLs = tabService.ls;

    tabService.entities = {
      0: {},
      1: { location: "file:///usr/share" },
    };
    /**
     * @param {number} _
     * @param {string} uri
     * @param {() => void} callback
     */
    tabService.ls = (_, uri, callback) => {
      handleLocation(uri);
      callback();
    };

    panelService.openPlace(0, otherPlace);
    expect(handleLocation).toHaveBeenCalledWith("file:///usr/share");

    placeService.getActive = originalGetActive;
    tabService.entities = originalEntities;
    tabService.ls = originalLs;
  });

  it("opens place", () => {
    const originalActiveId = panelService.activeId;

    const originalGetActive = placeService.getActive;
    placeService.getActive = () => false;

    const handleLocation = expect.createSpy();

    const originalEntities = tabService.entities;
    const originalLs = tabService.ls;

    tabService.entities = {
      0: {},
      1: {},
    };

    /**
     * @param {number} _
     * @param {string} uri
     * @param {() => void} callback
     */
    tabService.ls = (_, uri, callback) => {
      handleLocation(uri);
      callback();
    };

    /** @type {Place} */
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

    panelService.openPlace(1, place);

    expect(panelService.activeId).toBe(1);
    expect(handleLocation).toHaveBeenCalledWith("file:///tmp");

    panelService.activeId = originalActiveId;
    placeService.getActive = originalGetActive;
    tabService.entities = originalEntities;
    tabService.ls = originalLs;
  });

  it("removes tab, active if no id", () => {
    const originalActiveId = panelService.activeId;
    const originalEntities = panelService.entities;

    panelService.activeId = 1;
    panelService.entities[1] = { activeTabId: 1, tabIds: [1, 2] };

    panelService.removeTab();

    expect(panelService.entities[1].activeTabId).toBe(2);
    expect(toJS(panelService.entities[1].tabIds)).toEqual([2]);

    panelService.activeId = originalActiveId;
    panelService.entities = originalEntities;
  });

  it("removes tab", () => {
    const originalActiveId = panelService.activeId;
    const originalEntities = panelService.entities;

    panelService.activeId = 1;
    panelService.entities[1] = { activeTabId: 1, tabIds: [1, 2] };

    panelService.removeTab(1);

    expect(panelService.entities[1].activeTabId).toBe(2);
    expect(toJS(panelService.entities[1].tabIds)).toEqual([2]);

    panelService.activeId = originalActiveId;
    panelService.entities = originalEntities;
    panelService.entities[1].activeTabId = 1;
  });

  it("sets active tab", () => {
    const originalEntities = panelService.entities;
    panelService.entities[0] = { activeTabId: -1, tabIds: [0] };
    panelService.setActiveTab(0);
    expect(panelService.entities[0].activeTabId).toBe(0);
    panelService.entities = originalEntities;
  });

  it("swaps", () => {
    const originalEntities = tabService.entities;
    const originalLs = tabService.ls;

    tabService.entities = {
      0: { location: "file:///" },
      1: { location: "file:///tmp" },
    };
    tabService.ls = expect.createSpy();

    panelService.swap();

    expect(tabService.ls).toHaveBeenCalledWith(0, "file:///tmp");
    expect(tabService.ls).toHaveBeenCalledWith(1, "file:///");

    tabService.entities = originalEntities;
    tabService.ls = originalLs;
  });

  it("toggles active panel", () => {
    const originalActiveId = panelService.activeId;

    panelService.activeId = 0;

    panelService.toggleActive();
    expect(panelService.activeId).toBe(1);

    panelService.toggleActive();
    expect(panelService.activeId).toBe(0);

    panelService.activeId = originalActiveId;
  });
});
