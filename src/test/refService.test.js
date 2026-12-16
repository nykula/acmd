const { refService } = require("../app/refService");
const { expect, test } = require("../lib/test");

test("stores reference", () => {
  const node = {};
  refService.set("panel0DirTree")(node);
  expect(refService.get("panel0DirTree")).toBe(node);
});

test("returns same setter for same key", () => {
  const setter = refService.set("panel1DirTree");
  expect(refService.set("panel1DirTree")).toBe(setter);
  expect(refService.set("panel0DirTree")).toNotBe(setter);
});
