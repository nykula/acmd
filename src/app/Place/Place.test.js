const { panelService } = require("../Panel/PanelService");
const Place = require("./Place").default;
const { expect } = require("../Test/Test");

describe("Place", () => {
  it("dispatches levelUp", () => {
    const originalLevelUp = panelService.levelUp;
    panelService.levelUp = expect.createSpy();
    new Place({ panelId: 0 }).handleLevelUp();
    expect(panelService.levelUp).toHaveBeenCalled();
    panelService.levelUp = originalLevelUp;
  });
});
