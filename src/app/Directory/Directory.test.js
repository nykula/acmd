const { FileType } = imports.gi.Gio;
const { observable } = require("mobx");
const Directory = require("./Directory").default;
const { h } = require("../Gjs/GtkInferno");
const { directoryService } = require("../Directory/DirectoryService");
const { expect } = require("../Test/Test");

describe("Directory", () => {
  it("prepends arrow to sorting column title", () => {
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

  it("grabs focus when isActive becomes true", () => {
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

  it("dispatches actions without crashing", () => {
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

  it("dispatches file actions without crashing", () => {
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

  it("dispatches tab actions without crashing", () => {
    const originalSorted = directoryService.sorted;
    directoryService.sorted = expect.createSpy();

    const instance = new Directory({ panelId: 0 });
    instance.handleClicked("ext");

    expect(directoryService.sorted.calls.length).toBe(1);

    directoryService.sorted = originalSorted;
  });
});
