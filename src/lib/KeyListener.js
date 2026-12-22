const Gdk = require("gi://Gdk");
const { EventControllerKey } = require("gi://Gtk");

const { autoBind } = require("./autoBind");

class KeyListener {
  /**
   * @param {any} node
   */
  constructor(node) {
    autoBind(this, KeyListener.prototype, __filename);
    this.controller = new EventControllerKey();
    this.node = node;
    this.onKeyPress = undefined;
    this.onKeyRelease = undefined;
    /** @type {{ [keyval: number]: boolean }} */
    this.pressed = {};
    this.controller.connect("key-pressed", this.handleKeyPress);
    this.controller.connect("key-released", this.handleKeyRelease);
    this.node.add_controller(this.controller);
  }

  /**
   * @param {any} _
   * @param {number} keyval
   */
  handleKeyPress(_, keyval) {
    if (!this.onKeyPress) {
      this.pressed[keyval] = true;
      return false;
    }

    const ev = new Ev(this.pressed, keyval);
    const result = this.onKeyPress(ev);
    this.pressed[keyval] = true;

    return result;
  }

  /**
   * @param {any} _
   * @param {number} keyval
   */
  handleKeyRelease(_, keyval) {
    if (!this.onKeyRelease) {
      this.pressed[keyval] = false;
      return false;
    }

    const ev = new Ev(this.pressed, keyval);
    const result = this.onKeyRelease(ev);
    this.pressed[keyval] = false;

    return result;
  }

  /**
   * @param {string} evName
   * @param {(ev: Ev) => boolean} callback
   */
  on(evName, callback) {
    if (evName === "key-press-event") {
      this.onKeyPress = callback;
    } else {
      this.onKeyRelease = callback;
    }
  }
}
exports.KeyListener = KeyListener;

class Ev {
  /**
   * @param {{ [key: number]: boolean }} pressed
   * @param {number} which
   */
  constructor(pressed, which) {
    this.which = which;
    this.ctrlKey = pressed[Gdk.KEY_Control_L] || pressed[Gdk.KEY_Control_R];
    this.shiftKey = pressed[Gdk.KEY_Shift_L] || pressed[Gdk.KEY_Shift_R];
    this.altKey = pressed[Gdk.KEY_Alt_L] || pressed[Gdk.KEY_Alt_R];
    this.metaKey = pressed[Gdk.KEY_Meta_L] || pressed[Gdk.KEY_Meta_R];
  }
}
