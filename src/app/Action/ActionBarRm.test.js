const { noop } = require("lodash");
const ActionBarRm = require("./ActionBarRm").default;
const { jobService } = require("../Job/JobService");
const { panelService } = require("../Panel/PanelService");
const { selectService } = require("../Select/SelectService");
const { expect } = require("../Test/Test");

describe("ActionBarRm", () => {
  it("removes dropped files", () => {
    const originalRun = jobService.run;
    jobService.run = expect.createSpy();

    const originalRefresh = panelService.refresh;
    panelService.refresh = expect.createSpy();

    new ActionBarRm({ label: "" }).handleDrop({
      uris: ["file:///foo.bar"],
    });

    expect(jobService.run).toHaveBeenCalledWith({
      destUri: "",
      type: "rm",
      uris: ["file:///foo.bar"],
    }, panelService.refresh);

    jobService.run = originalRun;
    panelService.refresh = originalRefresh;
  });

  it("removes selected files on click", () => {
    const originalRm = selectService.rm;
    selectService.rm = expect.createSpy();
    new ActionBarRm({ label: "" }).handlePressed();
    expect(selectService.rm).toHaveBeenCalled();
    selectService.rm = originalRm;
  });
});
