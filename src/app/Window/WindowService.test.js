const { tabService } = require("../Tab/TabService");
const { expect } = require("../Test/Test");
const { windowService } = require("./WindowService");

describe("WindowService", () => {
  it("reports issue", () => {
    const originalGtk = windowService.Gtk;
    /** @type {any} */
    const Gtk = {
      show_uri: expect.createSpy(),
    };
    windowService.Gtk = Gtk;

    windowService.issue();
    expect(/github/.test(Gtk.show_uri.calls[0].arguments[1]))
      .toBeTruthy();

    windowService.Gtk = originalGtk;
  });

  it("toggles hidden file visibility", () => {
    const originalShowHidSys = tabService.showHidSys;
    tabService.showHidSys = undefined;

    windowService.showHidSys();
    expect(tabService.showHidSys).toBe(true);

    windowService.showHidSys();
    expect(tabService.showHidSys).toBe(false);

    tabService.showHidSys = originalShowHidSys;
  });
});
