const { expect } = require("../Test/Test");
const { uriService } = require("./UriService");

const { normalize, unescape } = uriService;

describe("UriService", () => {
  it("normalizes user input to match what gio outputs", () => {
    const userInput = "mtp://[usb:001,043]/Phone storage";
    expect(normalize(userInput)).toBe("mtp://[usb:001,043]/Phone storage");
  });

  it("normalizes, keeping trailing slash", () => {
    const userInput = "mtp://[usb:001,043]/SDcard/";
    expect(normalize(userInput)).toBe("mtp://[usb:001,043]/SDcard/");
  });

  it("normalizes, adding file:// prefix", () => {
    const gioOutput = "/c/Program Files";
    expect(normalize(gioOutput)).toBe("file:///c/Program%20Files");
  });

  it("unescapes gio output so user can edit", () => {
    const gioOutput = "mtp://%5Busb%3A001,043%5D/";
    expect(unescape(gioOutput)).toBe("mtp://[usb:001,043]/");
  });

  it("unescapes, removing file:// prefix", () => {
    const gioOutput = "file:///c/Program%20Files";
    expect(unescape(gioOutput)).toBe("/c/Program Files");
  });
});
