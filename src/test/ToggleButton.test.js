const { expect, test } = require("../lib/test");
const { ToggleButton } = require("../lib/ToggleButton");

test("resets active on ref store", () => {
  const instance = new ToggleButton({ active: true });
  const { node } = setup();
  instance.ref(node);
  expect(node.active).toBe(true);
});

test("resets active on update", () => {
  const instance = new ToggleButton({ active: false });
  const { node } = setup();
  instance.ref(node);
  instance.componentDidUpdate();
  expect(node.active).toBe(false);
});

test("does not crash on reset attempt with null ref", () => {
  const instance = new ToggleButton({ active: false });
  instance.ref(null);
  instance.resetActive();
});

test("connects pressed", () => {
  const pressedCallback = expect.createSpy();
  const instance = new ToggleButton({ active: false, pressedCallback });
  const { node } = setup();
  instance.ref(node);
  expect(node.connect).toHaveBeenCalledWith("clicked", pressedCallback);
});

function setup() {
  class Node {
    constructor() {
      this.active = null;
      this.connect = expect.createSpy();
      this.set_state_flags = () => {
        this.active = true;
      };
      this.unset_state_flags = () => {
        this.active = false;
      };
    }
  }

  return {
    node: /** @type {any} */ (new Node()),
  };
}
