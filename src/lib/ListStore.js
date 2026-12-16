const { Display } = imports.gi.Gdk;
const { Pixbuf } = imports.gi.GdkPixbuf;
const { Icon } = imports.gi.Gio;
const {
  CellRenderer,
  CellRendererPixbuf,
  CellRendererText,
  CellRendererToggle,
  IconTheme,
  ListStore,
  TreeIter,
} = imports.gi.Gtk;
const { EllipsizeMode } = imports.gi.Pango;
const { Component } = require("inferno");
const { noop } = require("lodash");

const { h } = require("../GtkInferno");
const { autoBind } = require("./autoBind");
const { GioIcon } = require("./GioIcon");
const { Stub } = require("./Stub");

/**
 * GtkListStore with columns as a prop, and rows as children.
 *
 * @typedef IStub
 * @property {Stub[]} children
 * @property {{ model: ListStore }} parentNode
 *
 * @typedef IProps
 * @property {{ name: string, type?: any }[]} cols
 *
 * @extends Component<IProps>
 */
class ListStoreComponent extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);

    /** @type {ListStore & IStub} */
    this.store = /** @type {any} */ (undefined);

    autoBind(this, ListStoreComponent.prototype, __filename);
  }

  /**
   * Renders a column in a ComboBox or TreeView.
   *
   * @param {any} widget
   * @param {{ on_toggled?: (row: number) => void, pack?: string, type?: any }} col
   * @param {number} i
   */
  static bindView(widget, col, i) {
    let attribute;

    /** @type {CellRenderer | undefined} */
    let renderer;

    switch (col.type || undefined) {
      case Icon:
        attribute = "gicon";
        renderer = new CellRendererPixbuf();
        break;

      case Boolean: {
        attribute = "active";
        const toggle = new CellRendererToggle();

        toggle.connect("toggled", (_, value) => {
          (col.on_toggled || noop)(Number(value));
        });

        renderer = toggle;
        break;
      }

      case Pixbuf:
        // IconView only.
        return;

      default:
        attribute = "text";
        renderer = new CellRendererText({
          ellipsize: EllipsizeMode.MIDDLE,
        });
    }

    widget[col.pack || "pack_start"](renderer, false);
    widget.add_attribute(renderer, attribute, i);
  }

  /**
   * Removes all rows before a major change. Unbinds the model from parent,
   * to delay render until all new rows are added.
   */
  clear() {
    this.store.parentNode.model = /** @type {any} */ (null);
    this.store.clear();
    this.store.children.splice(0);
  }

  componentDidMount() {
    /** @type {any} */
    const store = this.store;

    Object.defineProperties(store, {
      textContent: {
        set: () => {
          this.clear();
        },
      },
    });

    store.appendChild = this.insertBefore;
    store.insertBefore = this.insertBefore;
    store.removeChild = this.removeChild;
    store.replaceChild = this.replaceChild;

    for (const row of this.store.children) {
      this.ensureInit(row);
    }

    this.store.parentNode.model = this.store;
  }

  /**
   * Lets parent render new rows again, if model unset by `clear`.
   */
  componentDidUpdate() {
    if (this.store && !this.store.parentNode.model) {
      this.store.parentNode.model = this.store;
    }
  }

  /**
   * Connects a stub row to a store iter.
   *
   * @param {Stub} row
   */
  ensureInit(row) {
    if (row.iter) {
      return;
    }

    Object.defineProperties(row, {
      nextSibling: {
        get: () => this.store.children[this.store.children.indexOf(row) + 1],
      },
    });

    row.iter = this.store.append();

    /** @type {{ [key: string]: any }} */
    const values = row;

    for (const name of Object.keys(row)) {
      this.setValue(row.iter, name, values[name]);
    }

    row.setAttribute = this.setValue.bind(this, row.iter);
  }

  /**
   * @param {Stub} newChild
   * @param {Stub=} existingChild
   */
  insertBefore(newChild, existingChild) {
    this.ensureInit(newChild);
    this.store.move_before(
      /** @type {TreeIter} */ (newChild.iter),
      existingChild ? existingChild.iter : null,
    );

    const index = existingChild
      ? this.store.children.indexOf(existingChild)
      : -1;

    if (index === -1) {
      this.store.children.push(newChild);
    } else {
      this.store.children.splice(index, 0, newChild);
    }

    return newChild;
  }

  /**
   * Saves a reference to the ListStore created by GtkDom.
   *
   * @param {any} store
   */
  ref(store) {
    if (!store) {
      return;
    }

    store.set_column_types(this.props.cols.map((col) => col.type || String));
    this.store = store;
  }

  /**
   * @param {Stub} row
   */
  removeChild(row) {
    this.store.remove(/** @type {TreeIter} */ (row.iter));
    this.store.children.splice(this.store.children.indexOf(row), 1);
    return row;
  }

  render() {
    return h("list-store", { ref: this.ref }, this.props.children);
  }

  /**
   * @param {Stub} newChild
   * @param {Stub} oldChild
   */
  replaceChild(newChild, oldChild) {
    this.insertBefore(newChild, oldChild);
    return this.removeChild(oldChild);
  }

  /**
   * @param {any} iter
   * @param {string} name
   * @param {any} value
   */
  setValue(iter, name, value) {
    const { cols } = this.props;
    const store = this.store;

    if (name == "shouldSearchSkip") {
      // FIXME: Find out why no longer works on Stub directly.
      iter.shouldSearchSkip = value;
    }

    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];

      if (col.name === name) {
        const type = col.type || undefined;

        if (type === Icon) {
          value = value ? GioIcon.get(value) : null;
        } else if (type === Pixbuf && value && value.iconType === "GICON") {
          const theme = IconTheme.get_for_display(Display.get_default());

          const icon = theme.lookup_by_gicon(
            GioIcon.get(value),
            ListStoreComponent.iconSize,
            0,
          );

          value = icon
            ? icon.load_icon()
            : theme.load_icon("text-x-generic", ListStoreComponent.iconSize, 0);
        } else if (type === Pixbuf && value && value.iconType === "ICON_NAME") {
          const theme = IconTheme.get_for_display(Display.get_default());

          value =
            theme.load_icon(value.icon, ListStoreComponent.iconSize, 0) ||
            theme.load_icon("text-x-generic", 64, 0);
        } else if (type === Boolean) {
          value = !!value;
        } else {
          value = value || "";
        }

        store.set_value(iter, i, value);
        break;
      }
    }
  }
}

ListStoreComponent.iconSize = 48;

exports.ListStore = ListStoreComponent;
