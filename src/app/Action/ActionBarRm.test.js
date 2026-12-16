const { noop } = require("lodash");
const ActionBarRm = require("./ActionBarRm").default;
const { jobService } = require("../Job/JobService");
const { directoryService } = require("../Directory/DirectoryService");
const { expect } = require("../Test/Test");

describe("ActionBarRm", () => {
  it("removes dropped files", () => {
    const originalRun = jobService.run;
    jobService.run = expect.createSpy();

    const originalRefresh = directoryService.refresh;
    directoryService.refresh = expect.createSpy();

    new ActionBarRm({ label: "" }).handleDrop({
      uris: ["file:///foo.bar"],
    });

    expect(jobService.run).toHaveBeenCalledWith({
      destUri: "",
      type: "rm",
      uris: ["file:///foo.bar"],
    }, directoryService.refresh);

    jobService.run = originalRun;
    directoryService.refresh = originalRefresh;
  });

  it("removes selected files on click", () => {
    const originalRm = directoryService.rm;
    directoryService.rm = expect.createSpy();
    new ActionBarRm({ label: "" }).handlePressed();
    expect(directoryService.rm).toHaveBeenCalled();
    directoryService.rm = originalRm;
  });
});
