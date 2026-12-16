const { ActionBarItem, CtxMenuHandler, Prompt } = require("../app/App");
const { directoryService } = require("../app/directoryService");
const { gioService } = require("../app/gioService");
const { jobService } = require("../app/jobService");
const { expect, test } = require("../lib/test");

test("removes files dropped on remove button", () => {
  const originalRun = jobService.run;
  jobService.run = expect.createSpy();

  const originalRefresh = directoryService.refresh;
  directoryService.refresh = expect.createSpy();

  new ActionBarItem({ id: "rm", label: "" }).handleRmDrop({
    uris: ["file:///foo.bar"],
  });

  expect(jobService.run).toHaveBeenCalledWith(
    {
      destUri: "",
      type: "rm",
      uris: ["file:///foo.bar"],
    },
    directoryService.refresh,
  );

  jobService.run = originalRun;
  directoryService.refresh = originalRefresh;
});

test("removes selected files on remove button click", () => {
  const originalRm = directoryService.rm;
  directoryService.rm = expect.createSpy();
  new ActionBarItem({ id: "rm", label: "" }).handleRmPressed();
  expect(directoryService.rm).toHaveBeenCalled();
  directoryService.rm = originalRm;
});

test("activates context menu", () => {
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

test("calls command from user prompt", () => {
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
  expect(directoryService.exec).toHaveBeenCalledWith(
    "x-terminal-emulator -e ranger",
  );

  directoryService.exec = originalExec;
});
