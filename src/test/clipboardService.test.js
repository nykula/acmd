const nullthrows = require("nullthrows").default;
const { clipboardService } = require("../app/clipboardService");
const { gioService } = require("../app/gioService");
const { expect, test } = require("../lib/test");

test("copies", () => {
  const originalCommunicate = gioService.communicate;
  const communicate = expect.createSpy();
  gioService.communicate = communicate;

  clipboardService.copy(["file:///foo/bar", "file:///foo/baz"]);
  const argv = nullthrows(communicate.calls[0]).arguments[0];
  expect(/\.py$/.test(argv[0])).toBeTruthy();
  expect(argv[1]).toBe("copy");

  gioService.communicate = originalCommunicate;
});

test("cuts", () => {
  const originalCommunicate = gioService.communicate;
  const communicate = expect.createSpy();
  gioService.communicate = communicate;

  clipboardService.cut(["file:///foo/bar", "file:///foo/baz"]);
  const argv = nullthrows(communicate.calls[0]).arguments[0];
  expect(/\.py$/.test(argv[0])).toBeTruthy();
  expect(argv[1]).toBe("cut");

  gioService.communicate = originalCommunicate;
});

test("pastes", () => {
  const originalCommunicate = gioService.communicate;
  const communicate = expect.createSpy();
  gioService.communicate = communicate;

  const callback = expect.createSpy();
  clipboardService.paste(callback);

  const args = nullthrows(communicate.calls[0]).arguments;
  expect(args[args.length - 1]).toBe(callback);

  const argv = args[0];
  expect(/\.py$/.test(argv[0])).toBeTruthy();
  expect(argv[1]).toBe("paste");

  gioService.communicate = originalCommunicate;
});
