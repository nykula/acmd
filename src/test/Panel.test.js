const { StateFlags } = require("gi://Gtk");

const { directoryService } = require("../app/directoryService");
const { Directory, Panel, TabListItem } = require("../app/Panel");
const schema = require("../app/schema");
const { expect, test } = require("../lib/test");

test("counts total size stats for selected files", () => {
  const originalGetActiveTabId = directoryService.getActiveTabId;
  const originalGetVisibleTabFiles = directoryService.getVisibleTabFiles;
  const originalShouldShowHidSys = directoryService.shouldShowHidSys;
  const originalTabs = directoryService.tabs;

  directoryService.getActiveTabId = () => 0;
  directoryService.tabs = {
    0: { ...new schema.Tab(), selected: [0, 2] },
  };
  directoryService.shouldShowHidSys = false;
  directoryService.getVisibleTabFiles = () => [
    { ...new schema.File(), name: "foo", size: 0 },
    { ...new schema.File(), name: "bar", size: 10 },
    { ...new schema.File(), name: "baz", size: 20 },
    { ...new schema.File(), name: "qux", size: 30 },
  ];

  expect(new Panel({ id: 0 }).stats).toEqual({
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

test("dispatches levelUp", () => {
  const originalLevelUp = directoryService.levelUp;
  directoryService.levelUp = expect.createSpy();
  new Panel({ id: 0 }).handleLevelUp();
  expect(directoryService.levelUp).toHaveBeenCalled();
  directoryService.levelUp = originalLevelUp;
});

test("selects location when isActive becomes true", () => {
  const originalActivePanelId = directoryService.activePanelId;
  directoryService.activePanelId = 1;

  const instance = new Panel({ id: 0 });
  directoryService.activePanelId = 0;

  /** @type {any} */
  const box = {
    add_controller: () => {},
    set_state_flags: expect.createSpy(),
  };
  instance.refLocation(box);
  expect(box.set_state_flags).toHaveBeenCalledWith(StateFlags.SELECTED, false);

  instance.componentWillUnmount();
  directoryService.activePanelId = originalActivePanelId;
});

test("unselects location when isActive becomes false", () => {
  const originalActivePanelId = directoryService.activePanelId;
  directoryService.activePanelId = 0;

  const instance = new Panel({ id: 0 });
  directoryService.activePanelId = 1;

  /** @type {any} */
  const box = {
    add_controller: () => {},
    unset_state_flags: expect.createSpy(),
  };
  instance.refLocation(box);
  expect(box.unset_state_flags).toHaveBeenCalledWith(StateFlags.SELECTED);

  instance.componentWillUnmount();
  directoryService.activePanelId = originalActivePanelId;
});

test("grabs focus when isActive becomes true", () => {
  const originalActivePanelId = directoryService.activePanelId;
  directoryService.activePanelId = 0;

  /** @type {any} */
  const treeView = {
    add_controller() {},
    connect() {},
    grab_focus: expect.createSpy(),
    sorter: { connect() {} },
  };
  const instance = new Directory({ panelId: 0 });
  instance.ref(treeView);

  expect(treeView.grab_focus).toHaveBeenCalled();

  directoryService.activePanelId = originalActivePanelId;
});

test("requests active tab change on click without crashing", () => {
  const originalTabs = directoryService.tabs;
  directoryService.tabs = {
    0: { ...new schema.Tab(), location: "file:///" },
    1: { ...new schema.Tab(), location: "sftp:///test@example.com/foo/bar" },
  };

  const originalSetActiveTab = directoryService.setActiveTab;
  directoryService.setActiveTab = expect.createSpy();

  new TabListItem({
    active: false,
    icon: "",
    id: 0,
    panelId: 1,
  }).handleClicked();

  expect(directoryService.setActiveTab).toHaveBeenCalledWith(0);

  directoryService.setActiveTab = originalSetActiveTab;
  directoryService.tabs = originalTabs;
});
