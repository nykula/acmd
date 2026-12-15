const { clipboardService } = require("./ClipboardService");
const { gioService } = require("../Gio/GioService");
const { expect } = require("../Test/Test");

describe("ClipboardService", () => {
  it("copies", () => {
    const originalCommunicate = gioService.communicate;
    const communicate = expect.createSpy();
    gioService.communicate = communicate;

    clipboardService.copy(["file:///foo/bar", "file:///foo/baz"]);
    const argv = gioService.communicate.calls[0].arguments[0];
    expect(/\.py$/.test(argv[0])).toBeTruthy();
    expect(argv[1]).toBe("copy");

    gioService.communicate = originalCommunicate;
  });

  it("cuts", () => {
    const originalCommunicate = gioService.communicate;
    const communicate = expect.createSpy();
    gioService.communicate = communicate;

    clipboardService.cut(["file:///foo/bar", "file:///foo/baz"]);
    const argv = gioService.communicate.calls[0].arguments[0];
    expect(/\.py$/.test(argv[0])).toBeTruthy();
    expect(argv[1]).toBe("cut");

    gioService.communicate = originalCommunicate;
  });

  it("pastes", () => {
    const originalCommunicate = gioService.communicate;
    const communicate = expect.createSpy();
    gioService.communicate = communicate;

    const callback = expect.createSpy();
    clipboardService.paste(callback);

    const args = gioService.communicate.calls[0].arguments;
    expect(args[args.length - 1]).toBe(callback);

    const argv = args[0];
    expect(/\.py$/.test(argv[0])).toBeTruthy();
    expect(argv[1]).toBe("paste");

    gioService.communicate = originalCommunicate;
  });
});
