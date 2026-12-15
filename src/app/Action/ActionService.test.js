const { actionService } = require("./ActionService");
const { windowService } = require("../Window/WindowService");
const { expect } = require("../Test/Test");

describe("ActionService", () => {
  it("stores action", () => {
    const originalExit = windowService.exit;
    windowService.exit = expect.createSpy();
    actionService.get("windowService.exit").handler();
    expect(windowService.exit).toHaveBeenCalledWith();
    windowService.exit = originalExit;
  });

  it("stores action, warning if not found", () => {
    const originalPrint = actionService.print;
    const print = expect.createSpy();
    actionService.print = print;
    actionService.get("something.nonExistent").handler();
    expect(/something.nonExistent/.test(print.calls[0].arguments[0]))
      .toBeTruthy();
    actionService.print = originalPrint;
  });
});
