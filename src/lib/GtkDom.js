const { ListStore } = imports.gi.Gio;
const GObject = imports.gi.GObject;
const Gtk = imports.gi.Gtk;
const { noop } = require("lodash");
const { autorun, decorate, observable } = require("mobx");

const { autoBind } = require("./autoBind");
const { MenuItemWithSubmenu } = require("./MenuItemWithSubmenu");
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
const FileObservable = GObject.registerClass(
  { GTypeName: "FileObservable" },
  FileObservableInner,
);
exports.FileObservable = FileObservable;

function add(child) {
  if (this.append) {
    this.append(child);
  } else if (this.append_column) {
    this.append_column(child);
  } else if (this.set_child) {
    this.set_child(child);
  } else {
    // FIXME: Where, given GTK4, is this still called?
    this.add(child);
  }
}

function getChildren() {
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

function getFirstChild() {
  const children = getChildren();
  return children.length ? children[0] : null;
}

function getNextSibling() {
  const siblings = getChildren.call(parent);
  return siblings[siblings.indexOf(this) + 1] || null;
}

function GtkDom() {
  autoBind(this, GtkDom.prototype, __filename);

  /** @type {{ [key: string]: any }} */
  this.Gtk = Gtk;

  this.window = window;
}

function remove(child) {
  if (this.remove_column) {
    this.remove_column(child);
  } else if (this.insert) {
    this.remove(this.find(child)[1]);
  } else {
    this.remove(child);
  }
}

function removeAllChildren() {
  const node = this;
  if (node.remove_all) {
    node.remove_all();
    return;
  }
  const children = getChildren.call(node);
  for (let i = children.length - 1; i >= 0; i--) {
    remove.call(node, children[i]);
  }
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
    this[name] = value;
  };

  /**
   * @param {string} name
   */
  node.removeAttribute = function (name) {
    this[name] = null;
  };

  /**
   * @param {any} child
   */
  node.appendChild = function (child) {
    child.parentNode = this;
    add.call(this, child);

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
    remove.call(this, child);
    return child;
  };

  Object.defineProperties(node, {
    firstChild: { configurable: true, get: getFirstChild },
    nextSibling: { configurable: true, get: getNextSibling },
    textContent: { configurable: true, get: noop, set: removeAllChildren },
  });

  /**
   * @param {any} newChild
   * @param {any} existingChild
   */
  node.insertBefore = function (newChild, existingChild) {
    if (newChild.parent) {
      remove.call(newChild.parent, newChild);
    }

    newChild.parentNode = this;

    if (this.insert) {
      this.insert(getChildren.call(this).indexOf(existingChild), newChild);
    } else if (existingChild) {
      const children = getChildren.call(this);
      const position = children.indexOf(existingChild);

      for (const x of children) {
        remove.call(this, x);
      }

      for (let i = 0; i < position; i++) {
        add.call(this, children[i]);
      }

      add.call(this, newChild);

      for (let i = position; i < children.length; i++) {
        add.call(this, children[i]);
      }
    } else {
      add.call(this, newChild);
    }

    return newChild;
  };

  /**
   * @param {any} newChild
   * @param {any} oldChild
   */
  node.replaceChild = function (newChild, oldChild) {
    this.insertBefore(newChild, oldChild);
    return remove.call(this, oldChild);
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
      children = getChildren
        .call(this)
        .map(getValue)
        .filter((/** @type {any} */ x) => x !== ownValue);
    } catch (err) {
      // Is not a container.
    }

    const result = [
      ownValue !== undefined ? ownValue : imports.gi.GObject.type_name(node),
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

  if (tagName === "menu-item-with-submenu") {
    return new MenuItemWithSubmenu(this.domify(new Gtk.MenuItem()));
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

  if (tagName === "icon-view") {
    // TODO: Resolve setTimeout circular dependency.
    const { ListGrid } = require("./ListGrid");

    return new ListGrid(this.domify(new Gtk.IconView()));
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
  Gtk.init(null);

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
