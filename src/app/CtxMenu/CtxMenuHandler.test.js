const CtxMenuHandler = require("./CtxMenuHandler").default;
const { gioService } = require("../Gio/GioService");
const { expect } = require("../Test/Test");

describe("CtxMenuHandler", () => {
  it("handles activate", () => {
    const originalLaunch = gioService.launch;
    gioService.launch = expect.createSpy();

    const handler = {
      commandline: "/usr/share/code/code --unity-launch %U",
      displayName: "Visual Studio Code",
      icon: "code",
    };

    const uris = ["file:///foo.bar"];

    /** @type {any} */
    const menuItem = {
      /**
       * @param {"activate"} _
       * @param {() => void} callback
       */
      connect: (_, callback) => callback(),
    };

    new CtxMenuHandler({
      handler,
      iconSize: 16,
      uris,
    }).ref(menuItem);

    expect(gioService.launch).toHaveBeenCalledWith(handler, uris);
    gioService.launch = originalLaunch;
  });
});
