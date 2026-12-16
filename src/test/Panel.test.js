const { FileType } = imports.gi.Gio;
const { StateFlags } = imports.gi.Gtk;
const { noop } = require("lodash");

const { directoryService } = require("../app/directoryService");
const {
  Directory,
  DirectoryFile,
  Panel,
  TabListItem,
} = require("../app/Panel");
const { File } = require("../app/schema");
const { ListTable } = require("../lib/ListTable");
const { expect, test } = require("../lib/test");

test("counts total size stats for selected files", () => {
  const originalGetActiveTabId = directoryService.getActiveTabId;
  const originalGetVisibleTabFiles = directoryService.getVisibleTabFiles;
  const originalShouldShowHidSys = directoryService.shouldShowHidSys;
  const originalTabs = directoryService.tabs;

  directoryService.getActiveTabId = () => 0;
  directoryService.tabs = {
    0: { selected: [0, 2] },
  };
  directoryService.shouldShowHidSys = false;
  directoryService.getVisibleTabFiles = () => [
    { name: "foo", size: 0 },
    { name: "bar", size: 10 },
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
    add_controller: noop,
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
    add_controller: noop,
    unset_state_flags: expect.createSpy(),
  };
  instance.refLocation(box);
  expect(box.unset_state_flags).toHaveBeenCalledWith(StateFlags.SELECTED);

  instance.componentWillUnmount();
  directoryService.activePanelId = originalActivePanelId;
});

test("prepends arrow to sorting column title", () => {
  const originalSortedBy = directoryService.tabs[0].sortedBy;
  directoryService.tabs[0].sortedBy = "ext";

  const instance = new Directory({ panelId: 0 });

  directoryService.tabs[0].sortedBy = "ext";
  let col = instance.prefixSort({ name: "ext", title: "Ext" });
  expect(col.title).toBe("↑Ext");

  directoryService.tabs[0].sortedBy = "-date";
  col = instance.prefixSort({ name: "date", title: "Date" });
  expect(col.title).toBe("↓Date");

  directoryService.tabs[0].sortedBy = "name";
  col = instance.prefixSort({ name: "size", title: "Size" });
  expect(col.title).toBe("Size");

  directoryService.tabs[0].sortedBy = originalSortedBy;
});

test("grabs focus when isActive becomes true", () => {
  const originalActivePanelId = directoryService.activePanelId;
  directoryService.activePanelId = 0;

  /** @type {any} */
  const treeView = {
    grab_focus: expect.createSpy(),
  };
  const instance = new Directory({ panelId: 0 });
  instance.ref(treeView);

  expect(treeView.grab_focus).toHaveBeenCalled();

  directoryService.activePanelId = originalActivePanelId;
});

test("dispatches actions without crashing", () => {
  const originalOpen = directoryService.open;
  directoryService.open = expect.createSpy();

  const originalCursor = directoryService.cursor;
  directoryService.cursor = expect.createSpy();

  const instance = new Directory({ panelId: 0 });
  instance.handleActivated(2);

  expect(directoryService.cursor).toHaveBeenCalledWith(0, 2);
  expect(directoryService.open).toHaveBeenCalled();

  directoryService.open = originalOpen;
  directoryService.cursor = originalCursor;
});

test("dispatches file actions without crashing", () => {
  const originalCursor = directoryService.cursor;
  const originalSelected = directoryService.selected;
  directoryService.cursor = expect.createSpy();
  directoryService.selected = expect.createSpy();

  const instance = new Directory({ panelId: 0 });
  instance.handleCursor({ index: 1 });
  instance.handleSelected(1);

  expect(directoryService.cursor.calls.length).toBe(1);
  expect(directoryService.selected.calls.length).toBe(1);

  directoryService.cursor = originalCursor;
  directoryService.selected = originalSelected;
});

test("dispatches tab actions without crashing", () => {
  const originalSorted = directoryService.sorted;
  directoryService.sorted = expect.createSpy();

  const instance = new Directory({ panelId: 0 });
  instance.handleClicked("ext");

  expect(directoryService.sorted.calls.length).toBe(1);

  directoryService.sorted = originalSorted;
});

test("maps files to table rows", () => {
  /** @type {any} */
  let file;

  /** @type {DirectoryFile} */
  let row;

  file = {
    fileType: FileType.DIRECTORY,
    icon: "go-up",
    iconType: "ICON_NAME",
    modificationTime: 1490397889,
    name: "..",
  };

  row = new DirectoryFile({ file, isSelected: false });
  expect(row.name()).toEqual(["[..]", ""]);
  expect(row.size()).toEqual("<DIR>");

  file = {
    fileType: FileType.DIRECTORY,
    icon: "folder",
    iconType: "ICON_NAME",
    modificationTime: 1490397889,
    name: "Test",
  };

  row = new DirectoryFile({ file, isSelected: false });
  expect(row.name()).toEqual(["[Test]", ""]);
  expect(row.size()).toEqual("<DIR>");

  file = {
    fileType: FileType.REGULAR,
    icon: "some gio icon",
    iconType: "GICON",
    modificationTime: 1490397889,
    name: "foo.bar",
    size: 1000,
  };
  row = new DirectoryFile({ file, isSelected: false });
  expect(row.name()).toEqual(["foo", "bar"]);
  expect(row.size()).toEqual("1 k");
});

test("selects matching file as user types", () => {
  /** @type {any[]} */
  const files = [
    {
      fileType: FileType.DIRECTORY,
      modificationTime: 0,
      name: "system32",
    },
    {
      fileType: FileType.REGULAR,
      modificationTime: 0,
      name: "Some File Name.jpeg",
      size: 1048576,
    },
  ];

  const store = {
    children: files.map((file) => {
      const f = new DirectoryFile({
        file,
        isSelected: false,
      });
      f.iter = f;
      return f;
    }),

    /**
     * @param {string} x
     */
    get_string_from_iter: (x) => x,
  };

  const treeView = {
    _cursor: 1,
    store,
  };

  /**
   * @type {(store: any, _: any, input: string, iter: any) => boolean}
   */
  const shouldSearchSkip = ListTable.prototype.shouldSearchSkip.bind(treeView);

  let skip;

  skip = shouldSearchSkip(store, null, "syst", 0);
  expect(skip).toBe(false);
  skip = shouldSearchSkip(store, null, "systt", 0);
  expect(skip).toBe(true);

  skip = shouldSearchSkip(store, null, "some fi", 1);
  expect(skip).toBe(false);
  skip = shouldSearchSkip(store, null, "some fir", 1);
  expect(skip).toBe(false); // Because cursor.
});

test("selects matching file as user types, with glob support", () => {
  const file = new File();
  file.name = "foo.bar";

  const dirFile = new DirectoryFile({
    file,
    isSelected: false,
  });

  expect(dirFile.shouldSearchSkip("*.bar")).toBe(false);
  expect(dirFile.shouldSearchSkip("*.js")).toBe(true);
});

test("requests active tab change on click without crashing", () => {
  const originalTabs = directoryService.tabs;
  directoryService.tabs = {
    0: { location: "file:///" },
    1: { location: "sftp:///test@example.com/foo/bar" },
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
