const { ListStore } = require("gi://Gio");
const GObject = require("gi://GObject");
const Gtk = require("gi://Gtk");
const { decorate, observable } = require("mobx");

const { autoBind } = require("./autoBind");
const { setTimeout } = require("./setTimeout");
const { Stub } = require("./Stub");

class FileObservableInner extends GObject.Object {
  constructor() {
    super();
    this.ext = "";
    this.filename = "";
    this.icon = "";
    this.isSelected = false;
    this.mode = "";
    this.mtime = "";
    this.pixbuf = "";
    this.size = "";
  }
}
decorate(FileObservableInner, {
  ext: observable,
  filename: observable,
  icon: observable,
  isSelected: observable,
  mode: observable,
  mtime: observable,
  pixbuf: observable,
  size: observable,
});
/** @type {any} FIXME */
const FileObservable = GObject.registerClass(
  { GTypeName: "FileObservable" },
  FileObservableInner,
);
exports.FileObservable = FileObservable;

class AbstractNode {
  constructor() {
    /** @type {((child: any) => void) | undefined} */
    this.append = undefined;

    /** @type {((child: any) => void) | undefined} */
    this.append_column = undefined;

    /** @type {(child: any) => [boolean, number]} */
    this.find = () => [true, 0];

    /** @type {() => any} */
    this.get_first_child = () => undefined;

    /** @type {(i: number) => any} */
    this.get_item = () => undefined;

    /** @type {(() => number) | undefined} */
    this.get_n_items = undefined;

    /** @type {((child: any, another: any) => void) | undefined} */
    this.insert = undefined;

    /** @type {(() => void) | undefined} */
    this.remove_all = undefined;

    /** @type {((i: number) => void) | undefined} */
    this.remove_column = undefined;

    /** @type {((child: any) => void) | undefined} */
    this.set_child = undefined;
  }

  /** @param {any} child */
  add(child) {
    if (this.append) {
      this.append(child);
    } else if (this.append_column) {
      this.append_column(child);
    } else if (this.set_child) {
      this.set_child(child);
    }
  }

  getChildren() {
    const children = [];
    if (this.get_n_items) {
      const n = this.get_n_items();
      for (let i = 0; i < n; i++) {
        children.push(this.get_item(i));
      }
      return children;
    }
    let child = this.get_first_child();
    while (child) {
      children.push(child);
      child = child.get_next_sibling();
    }
    return children;
  }

  getFirstChild() {
    const children = AbstractNode.prototype.getChildren.call(this);
    return children.length ? children[0] : null;
  }

  getNextSibling() {
    const siblings = AbstractNode.prototype.getChildren.call(parent);
    return siblings[siblings.indexOf(this) + 1] || null;
  }

  /** @param {any} child */
  remove(child) {
    if (this.remove_column) {
      this.remove_column(child);
    } else if (this.insert) {
      this.remove(this.find(child)[1]);
    } else {
      this.remove(child);
    }
  }

  removeAllChildren() {
    if (this.remove_all) {
      this.remove_all();
      return;
    }
    const children = AbstractNode.prototype.getChildren.call(this);
    for (let i = children.length - 1; i >= 0; i--) {
      AbstractNode.prototype.remove.call(this, children[i]);
    }
  }
}

function GtkDom() {
  autoBind(this, GtkDom.prototype, __filename);
  this.window = window;
}

/**
 * Monkey-patches a GTK+ widget to resemble a DOM node.
 *
 * @param {any} node
 */
GtkDom.prototype.domify = function (node) {
  /**
   * @param {string} name
   * @param {any} value
   */
  node.setAttribute = function (name, value) {
    /** @type {any} */ (this)[name] = value;
  };

  /**
   * @param {string} name
   */
  node.removeAttribute = function (name) {
    /** @type {any} */ (this)[name] = null;
  };

  /**
   * @param {any} child
   */
  node.appendChild = function (child) {
    child.parentNode = this;
    AbstractNode.prototype.add.call(this, child);

    Object.keys(child)
      .filter((x) => /^on_/.test(x))
      .forEach((x) => {
        const signal = x.slice(3);
        child.connect(signal, child[x]);
      });
  };

  /**
   * @param {any} child
   */
  node.removeChild = function (child) {
    child.parentNode = null;
    AbstractNode.prototype.remove.call(this, child);
    return child;
  };

  Object.defineProperties(node, {
    firstChild: {
      configurable: true,
      get: AbstractNode.prototype.getFirstChild,
    },
    nextSibling: {
      configurable: true,
      get: AbstractNode.prototype.getNextSibling,
    },
    textContent: {
      configurable: true,
      get: () => undefined,
      set: AbstractNode.prototype.removeAllChildren,
    },
  });

  /**
   * @param {any} newChild
   * @param {any} existingChild
   */
  node.insertBefore = function (newChild, existingChild) {
    if (newChild.parent) {
      AbstractNode.prototype.remove.call(newChild.parent, newChild);
    }

    newChild.parentNode = this;

    if (this.insert) {
      this.insert(
        AbstractNode.prototype.getChildren.call(this).indexOf(existingChild),
        newChild,
      );
    } else if (existingChild) {
      const children = AbstractNode.prototype.getChildren.call(this);
      const position = children.indexOf(existingChild);

      for (const x of children) {
        AbstractNode.prototype.remove.call(this, x);
      }

      for (let i = 0; i < position; i++) {
        AbstractNode.prototype.add.call(this, children[i]);
      }

      AbstractNode.prototype.add.call(this, newChild);

      for (let i = position; i < children.length; i++) {
        AbstractNode.prototype.add.call(this, children[i]);
      }
    } else {
      AbstractNode.prototype.add.call(this, newChild);
    }

    return newChild;
  };

  /**
   * @param {any} newChild
   * @param {any} oldChild
   */
  node.replaceChild = function (newChild, oldChild) {
    this.insertBefore(newChild, oldChild);
    return AbstractNode.prototype.remove.call(this, oldChild);
  };

  /**
   * Returns a shallow debug representation of the node.
   */
  node.toString = function () {
    let children;

    /**
     * @param {{ [key: string]: any }} x
     */
    const getValue = (x) => {
      /** @type {any} */
      let value;

      const keys = ["icon_name", "label", "tooltip_text"];
      keys.forEach((key) => {
        if (value === undefined && x[key]) {
          value = x[key];
        }
      });

      return value;
    };

    const ownValue = getValue(this);

    try {
      children = AbstractNode.prototype.getChildren
        .call(this)
        .map(getValue)
        .filter((/** @type {any} */ x) => x !== ownValue);
    } catch (err) {
      // Is not a container.
    }

    const result = [
      ownValue !== undefined ? ownValue : GObject.type_name(node),
      children,
    ].filter((x) => x !== undefined);

    return JSON.stringify(result);
  };

  node.ownerDocument = this.window;

  return node;
};

/**
 * Instantiates a GTK+ widget associated with a given tag name. Assigns helpers
 * for it to be compatible with Inferno.
 *
 * @param {string} tagName
 */
GtkDom.prototype.createElement = function (tagName) {
  if (tagName === "file-observable") {
    return this.domify(new FileObservable());
  }

  if (tagName === "stub") {
    return new Stub();
  }

  if (tagName === "stub-box") {
    return new Stub(this.domify(new Gtk.Box()));
  }

  if (tagName === "combo-box") {
    return new Stub(this.domify(new Gtk.ComboBox()));
  }

  if (tagName === "list-store") {
    return this.domify(new ListStore({ item_type: FileObservable }));
  }

  tagName = tagName.replace(/(?:^|-)(.)/g, (_, x) => x.toUpperCase());

  const Class = /** @type {any} */ (Gtk)[tagName];
  return this.domify(new Class());
};

/**
 * Creates a GTK+ label with given text, so Inferno can log error and insert
 * empty placeholder without crashing.
 *
 * @param {string} label
 */
GtkDom.prototype.createTextNode = function (label) {
  return this.domify(new Gtk.Label({ label }));
};

/**
 * Inits GTK. Sets document, global and navigator globals.
 */
GtkDom.prototype.require = function () {
  Gtk.init();

  /** @type {any} */
  const window = this.window;
  window.document = window.global = window;
  window.createElement = this.createElement;
  window.createTextNode = this.createTextNode;
  window.navigator = {};
  window.setTimeout = setTimeout;

  exports.domify = this.domify;
};

exports.GtkDom = GtkDom;
