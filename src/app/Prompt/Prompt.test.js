const { h } = require("../Gjs/GtkInferno");
const { directoryService } = require("../Directory/DirectoryService");
const Prompt = require("./Prompt").default;
const { expect } = require("../Test/Test");

describe("Prompt", () => {
  it("dispatches action when user activates field", () => {
    const originalExec = directoryService.exec;
    directoryService.exec = expect.createSpy();

    /** @type {any} */
    const entry = {
      /**
       * @param {"activate"} _
       * @param {(self: any) => void} callback
       */
      connect: (_, callback) => callback(entry),
      text: "x-terminal-emulator -e ranger",
    };
    new Prompt().ref(entry);
    expect(directoryService.exec).toHaveBeenCalledWith("x-terminal-emulator -e ranger");

    directoryService.exec = originalExec;
  });
});
