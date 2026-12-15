const { FileType } = imports.gi.Gio;
const { observable } = require("mobx");
const { cursorService } = require("../Cursor/CursorService");
const Directory = require("./Directory").default;
const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("../Panel/PanelService");
const { tabService } = require("../Tab/TabService");
const { expect } = require("../Test/Test");

describe("Directory", () => {
  it("prepends arrow to sorting column title", () => {
    const originalSortedBy = tabService.entities[0].sortedBy;
    tabService.entities[0].sortedBy = "ext";

    const instance = new Directory({
      panelId: 0,
      panelService,
      tabService,
    });

    tabService.entities[0].sortedBy = "ext";
    let col = instance.prefixSort({ name: "ext", title: "Ext" });
    expect(col.title).toBe("↑Ext");

    tabService.entities[0].sortedBy = "-date";
    col = instance.prefixSort({ name: "date", title: "Date" });
    expect(col.title).toBe("↓Date");

    tabService.entities[0].sortedBy = "name";
    col = instance.prefixSort({ name: "size", title: "Size" });
    expect(col.title).toBe("Size");

    tabService.entities[0].sortedBy = originalSortedBy;
  });

  it("grabs focus when isActive becomes true", () => {
    const originalActiveId = panelService.activeId;
    panelService.activeId = 0;

    /** @type {any} */
    const treeView = {
      grab_focus: expect.createSpy(),
    };
    const instance = new Directory({ panelId: 0 });
    instance.ref(treeView);

    expect(treeView.grab_focus).toHaveBeenCalled();

    panelService.activeId = originalActiveId;
  });

  it("dispatches actions without crashing", () => {
    const originalOpen = cursorService.open;
    cursorService.open = expect.createSpy();

    const originalCursor = panelService.cursor;
    panelService.cursor = expect.createSpy();

    const instance = new Directory({ panelId: 0 });
    instance.handleActivated(2);

    expect(panelService.cursor).toHaveBeenCalledWith(0, 2);
    expect(cursorService.open).toHaveBeenCalled();

    cursorService.open = originalOpen;
    panelService.cursor = originalCursor;
  });

  it("dispatches file actions without crashing", () => {
    const originalCursor = panelService.cursor;
    const originalSelected = panelService.selected;
    panelService.cursor = expect.createSpy();
    panelService.selected = expect.createSpy();

    const instance = new Directory({ panelId: 0 });
    instance.handleCursor({ index: 1 });
    instance.handleSelected(1);

    expect(panelService.cursor.calls.length).toBe(1);
    expect(panelService.selected.calls.length).toBe(1);

    panelService.cursor = originalCursor;
    panelService.selected = originalSelected;
  });

  it("dispatches tab actions without crashing", () => {
    const originalSorted = tabService.sorted;
    tabService.sorted = expect.createSpy();

    const instance = new Directory({ panelId: 0 });
    instance.handleClicked("ext");

    expect(tabService.sorted.calls.length).toBe(1);

    tabService.sorted = originalSorted;
  });
});
