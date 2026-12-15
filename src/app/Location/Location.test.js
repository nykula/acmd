const { StateFlags } = imports.gi.Gtk;
const { noop } = require("lodash");
const { observable } = require("mobx");
const { panelService } = require("../Panel/PanelService");
const Location = require("./Location").default;
const { expect } = require("../Test/Test");

describe("Location", () => {
  it("selects when isActive becomes true", () => {
    const originalActiveId = panelService.activeId;
    panelService.activeId = 1;

    const instance = new Location({ panelId: 0 });
    panelService.activeId = 0;

    /** @type {any} */
    const box = {
      add_controller: noop,
      connect: noop,
      set_state_flags: expect.createSpy(),
    };

    instance.ref(box);

    expect(box.set_state_flags).toHaveBeenCalledWith(
      StateFlags.SELECTED,
      false,
    );

    instance.componentWillUnmount();
    panelService.activeId = originalActiveId;
  });

  it("unselects when isActive becomes false", () => {
    const originalActiveId = panelService.activeId;
    panelService.activeId = 0;

    const instance = new Location({ panelId: 0 });
    panelService.activeId = 1;

    /** @type {any} */
    const box = {
      add_controller: noop,
      connect: noop,
      unset_state_flags: expect.createSpy(),
    };

    instance.ref(box);

    expect(box.unset_state_flags).toHaveBeenCalledWith(StateFlags.SELECTED);

    instance.componentWillUnmount();
    panelService.activeId = originalActiveId;
  });
});
