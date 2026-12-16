const { PRIORITY_DEFAULT } = imports.gi.GLib;
const { GioAsync, GioUri } = require("../app/gioService");
const { expect, test } = require("../lib/test");

const { normalize, unescape } = GioUri;

test("wraps _async and _finish into node-style callback", () => {
  const { GioFile } = setup();

  const existingDir = new GioFile(true);

  GioAsync(
    (readyCallback) =>
      existingDir.make_directory_async(PRIORITY_DEFAULT, null, readyCallback),

    (result) => existingDir.make_directory_finish(result),

    (error, result) => {
      expect(error.message).toBe("Directory exists.");
      expect(result).toBe(undefined);
    },
  );

  const dir = new GioFile(false);

  GioAsync(
    (readyCallback) =>
      dir.make_directory_async(PRIORITY_DEFAULT, null, readyCallback),

    (result) => dir.make_directory_finish(result),

    (error, result) => {
      expect(error).toNotExist();
      expect(result).toBe(true);
    },
  );
});

function setup() {
  class GioFile {
    /** @param {boolean} exists */
    constructor(exists) {
      this.exists = exists;
      this.make_directory_finish = () => {
        if (this.exists) {
          throw new Error("Directory exists.");
        } else {
          return true;
        }
      };
    }

    make_directory_async() {
      arguments[arguments.length - 1](null, {});
    }
  }

  return { GioFile: GioFile };
}

test("normalizes user input to match what gio outputs", () => {
  const userInput = "mtp://[usb:001,043]/Phone storage";
  expect(normalize(userInput)).toBe("mtp://[usb:001,043]/Phone storage");
});

test("normalizes, keeping trailing slash", () => {
  const userInput = "mtp://[usb:001,043]/SDcard/";
  expect(normalize(userInput)).toBe("mtp://[usb:001,043]/SDcard/");
});

test("normalizes, adding file:// prefix", () => {
  const gioOutput = "/c/Program Files";
  expect(normalize(gioOutput)).toBe("file:///c/Program%20Files");
});

test("unescapes gio output so user can edit", () => {
  const gioOutput = "mtp://%5Busb%3A001,043%5D/";
  expect(unescape(gioOutput)).toBe("mtp://[usb:001,043]/");
});

test("unescapes, removing file:// prefix", () => {
  const gioOutput = "file:///c/Program%20Files";
  expect(unescape(gioOutput)).toBe("/c/Program Files");
});
