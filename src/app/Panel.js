const Gdk = imports.gi.Gdk;
const { BUTTON_SECONDARY, DragAction, Gravity } = Gdk;
const { FileType, Icon } = imports.gi.Gio;
const GLib = imports.gi.GLib;
const GObject = imports.gi.GObject;
const {
  Box,
  Button,
  CheckButton,
  ColumnView,
  ColumnViewColumn,
  Entry,
  EventSequence,
  EventSequenceState,
  GestureClick,
  IconSize,
  Image,
  Label,
  Menu,
  MenuButton,
  MenuItem,
  Orientation,
  PolicyType,
  Popover,
  ScrolledWindow,
  Separator,
  SignalListItemFactory,
  SingleSelection,
  Sorter,
  StateFlags,
  TreeView,
} = imports.gi.Gtk;
const { EllipsizeMode } = imports.gi.Pango;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { assign, isEqual, range } = require("lodash");
const {
  action,
  autorun,
  computed,
  decorate,
  extendObservable,
  observable,
  reaction,
} = require("mobx");
const nullthrows = require("nullthrows").default;
const { autoBind } = require("../lib/autoBind");
const { Drag } = require("../lib/Drag");
const { GioIcon } = require("../lib/GioIcon");
const { FileObservable } = require("../lib/GtkDom");
const { h } = require("../lib/GtkInferno");
const { KeyListener } = require("../lib/KeyListener");
const { MouseEvent } = require("../lib/MouseEvent");
const { ToggleButton } = require("../lib/ToggleButton");
const { directoryService } = require("./directoryService");
const { formatSize } = require("./formatSize");
const { GioUri } = require("./gioService");
const { jobService } = require("./jobService");
const { placeService } = require("./placeService");
const { refService } = require("./refService");
const { File, Place } = require("./schema");
const { select } = require("./select");

const ClickableColumn = GObject.registerClass(
  { GTypeName: "ClickableColumn" },
  class ClickableColumn extends Sorter {},
);

/**
 * @typedef KeyPressEvent
 * @property {boolean} altKey
 * @property {boolean} ctrlKey
 * @property {number} limit
 * @property {any} nativeEvent
 * @property {any} rect
 * @property {boolean} shiftKey
 * @property {number} top
 * @property {any} win
 * @property {any} which
 *
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class DirectoryInner extends Component {
  get files() {
    return directoryService.getVisibleTabFiles(this.tabId);
  }

  get tab() {
    return directoryService.tabs[this.tabId];
  }

  get tabId() {
    return directoryService.getActiveTabId(this.props.panelId);
  }

  /** @param {IProps} props */
  constructor(props) {
    super(props);

    /** @type {{ [key: number]: { ctrl?: () => void, none?: () => void } }} */
    this.handlers = {};

    autoBind(this, DirectoryInner.prototype, __filename);

    extendObservable(this, { node: undefined }, { node: observable.ref });

    /** @type {SingleSelection | undefined} */
    this.cursor = undefined;

    /** @type {ColumnView | undefined} */
    this.node = undefined;

    this.unsubscribeCursor = () => {};

    this.unsubscribeSearch = () => {};

    this.unsubscribeUpdate = autorun(this.focusIfActive);

    this.columns = [
      { expand: true, name: "filename", title: "Name" },
      { fixed_width: 50, name: "ext", title: "Ext" },
      { fixed_width: 55, name: "size", title: "Size" },
      { fixed_width: 125, name: "mtime", title: "Date" },
      { fixed_width: 45, name: "mode", title: "Attr" },
    ].map(({ expand, fixed_width, name, title, type }) => {
      const factory = new SignalListItemFactory();
      factory.connect("setup", (_, item) => {
        if (name == "filename") {
          const check = new CheckButton();
          check.connect("toggled", () => {
            const store = refService.get("store" + this.props.panelId);
            const [, index] = store.find(item.get_item());
            if (index != -1) {
              let { selected } = this.tab;
              directoryService.selected(
                this.props.panelId,
                selected.indexOf(index) === -1
                  ? selected.concat(index)
                  : selected.filter((x) => x !== index),
              );
            }
          });
          const box = new Box();
          box.append(check);
          box.append(new Image());
          const name = new Label();
          name.set_ellipsize(EllipsizeMode.MIDDLE);
          box.append(name);
          item.set_child(box);
        } else if (type == Icon) {
          item.set_child(new Image());
        } else {
          item.set_child(new Label());
        }
      });
      factory.connect("bind", (_, item) => {
        const unsubscribe = autorun(() => {
          if (!item.get_child()) {
            // FIXME memory leak
            return;
          }
          if (name == "filename") {
            const check = item.get_child().get_first_child();
            const icon = check.get_next_sibling();
            const name = icon.get_next_sibling();
            const file = item.get_item();
            check.active = file.isSelected;
            icon.gicon = Icon.new_for_string(file.icon);
            name.set_text(file.filename);
          } else {
            item.get_child().set_text(item.get_item()[name]);
          }
        });
      });
      const sorter = new ClickableColumn();
      return { expand, factory, fixed_width, name, sorter, title };
    });
  }

  componentDidMount() {
    this.handlers = {
      [Gdk.KEY_a]: { ctrl: directoryService.selectAll },
      [Gdk.KEY_b]: { ctrl: directoryService.showHidSys },
      [Gdk.KEY_BackSpace]: { none: directoryService.levelUp },
      [Gdk.KEY_c]: { ctrl: directoryService.copy },
      [Gdk.KEY_d]: { ctrl: directoryService.deselectAll },
      [Gdk.KEY_e]: { ctrl: directoryService.equal },
      [Gdk.KEY_F2]: { none: directoryService.refresh },
      [Gdk.KEY_F3]: { none: directoryService.view },
      [Gdk.KEY_F4]: { none: directoryService.edit },
      [Gdk.KEY_F5]: { none: directoryService.cp },
      [Gdk.KEY_F6]: { none: directoryService.mv },
      [Gdk.KEY_F7]: { none: directoryService.mkdir },
      [Gdk.KEY_F8]: { none: directoryService.rm },
      [Gdk.KEY_I]: { ctrl: directoryService.invert },
      [Gdk.KEY_j]: { ctrl: directoryService.menu },
      [Gdk.KEY_l]: { ctrl: directoryService.ls },
      [Gdk.KEY_t]: { ctrl: directoryService.createTab },
      [Gdk.KEY_u]: { ctrl: directoryService.swap },
      [Gdk.KEY_v]: { ctrl: directoryService.paste },
      [Gdk.KEY_w]: { ctrl: directoryService.removeTab },
      [Gdk.KEY_x]: { ctrl: directoryService.cut },
    };
  }

  componentWillUnmount() {
    this.unsubscribeCursor();
    this.unsubscribeUpdate();
  }

  focusIfActive() {
    if (directoryService.activePanelId === this.props.panelId && this.node) {
      this.node.grab_focus();
    }
  }

  // tslint:disable:variable-name
  /**
   * @param {any} _node
   * @param {any} _dragContext
   * @param {{ set_uris(uris: string[]): void }} selectionData
   */
  handleDrag(_node, _dragContext, selectionData) {
    selectionData.set_uris(directoryService.getUris());
  }

  /**
   * @param {any} _node
   * @param {{ get_selected_action(): number }} dragContext
   * @param {number} _x
   * @param {number} _y
   * @param {{ get_uris(): string[] }} selectionData
   */
  handleDrop(_node, dragContext, _x, _y, selectionData) {
    const selectedAction = dragContext.get_selected_action();
    const uris = selectionData.get_uris();
    const { location } = this.tab;

    jobService.run(
      {
        destUri: location,
        type: selectedAction === DragAction.MOVE ? "mv" : "cp",
        uris,
      },
      directoryService.refresh,
    );
  }

  /** @param {KeyPressEvent} ev */
  handleKeyPressEvent(ev) {
    let win = this.node;
    while (!/window/i.test(win.constructor.name)) {
      win = win.get_parent();
    }

    ev = {
      ...ev,
      limit: 15,
      rect: null, // FIXME node.get_cell_area(TreePath.new_from_string(String(this._cursor)), null),
      top: 0,
      win,
    };

    const { cursor, selected } = this.tab;
    const state = {
      cursor,
      indices: range(0, this.files.length),
      limit: ev.limit,
      selected,
      top: ev.top,
    };
    const nextState = select(state, ev);

    if (state !== nextState) {
      directoryService.cursor(this.props.panelId, nextState.cursor);

      if (!isEqual(state.selected.slice(), nextState.selected.slice())) {
        directoryService.selected(this.props.panelId, nextState.selected);
      }

      return true;
    }

    switch (ev.which) {
      case Gdk.KEY_1:
        if (ev.altKey) {
          placeService.list(0);
          return true;
        }
        break;

      case Gdk.KEY_2:
        if (ev.altKey) {
          placeService.list(1);
          return true;
        }
        break;

      case Gdk.KEY_ISO_Left_Tab:
      case Gdk.KEY_Tab:
        if (ev.ctrlKey && ev.shiftKey) {
          directoryService.prevTab();
        } else if (ev.ctrlKey) {
          directoryService.nextTab();
        } else {
          directoryService.toggleActive();
        }
        return true;

      case Gdk.KEY_Menu:
        directoryService.menu();
        break;

      default: {
        const handler = this.handlers[ev.which];

        if (handler && !ev.ctrlKey && handler.none) {
          handler.none();
          return true;
        }

        if (handler && ev.ctrlKey && handler.ctrl) {
          handler.ctrl();
          return true;
        }
      }
    }

    return false;
  }
  // tslint-enable: variable-name

  /** @param {TreeView} node */
  handleLayout(node) {
    refService.set("panel" + this.props.panelId)(node);
    this.focusIfActive();
  }

  ref(node) {
    if (node) {
      this.node = node;
      node.connect("activate", (_, index) => {
        directoryService.cursor(this.props.panelId, index);
        directoryService.open();
      });
      node.sorter.connect("changed", (a, b, c, d) => {
        for (const { factory, name } of this.columns) {
          if (node.sorter.primary_sort_column.factory == factory) {
            directoryService.sorted({ by: name, id: this.props.panelId });
          }
        }
      });
      new KeyListener(node).on("key-press-event", this.handleKeyPressEvent);
      const gesture = new GestureClick();
      gesture.set_button(BUTTON_SECONDARY);
      gesture.connect("pressed", () => {
        gesture.set_state(EventSequenceState.CLAIMED);
        refService.get("jobs").popup();
      });
      node.add_controller(gesture);
    }
  }

  refCursor(selection) {
    if (selection) {
      this.cursor = selection;
      selection.connect("selection-changed", () => {
        const { selected } = selection;
        directoryService.cursor(this.props.panelId, selected);
      });
      // Why not set this as selected property in render?
      // Tried but there was some race condition.
      this.unsubscribeCursor = reaction(
        () => this.tab.cursor,
        (cursor) => {
          selection.selected = cursor;
        },
      );
    }
  }

  refSearch(entry) {
    if (entry) {
      entry.connect("activate", () => {
        directoryService.open();
      });
      entry.connect("changed", () => {
        directoryService.search(this.props.panelId, entry.text);
        if (!entry.text) {
          this.node.grab_focus();
        } else if (!entry.has_focus) {
          entry.grab_focus_without_selecting();
        }
      });
      new KeyListener(entry).on("key-press-event", this.handleKeyPressEvent);
      this.unsubscribeSearch = reaction(
        () => this.tab.search,
        (search) => {
          if (entry.text != search) {
            entry.text = search;
          }
        },
      );
    }
  }

  render() {
    const { sortedBy } = this.tab;
    return h(Box, { orientation: Orientation.VERTICAL, vexpand: true }, [
      h(
        ScrolledWindow,
        { hscrollbar_policy: PolicyType.NEVER, vexpand: true },
        [
          h(ColumnView, { model: this.cursor, ref: this.ref }, [
            this.columns.map(
              ({ expand, factory, fixed_width, name, sorter, title }) =>
                h(ColumnViewColumn, {
                  expand,
                  factory,
                  fixed_width,
                  sorter,
                  title:
                    name === sortedBy
                      ? "↑" + title
                      : "-" + name === sortedBy
                        ? "↓" + title
                        : title,
                }),
            ),
          ]),
        ],
      ),
      h(Entry, {
        input_interceptor: this.node,
        placeholder_text: "Search",
        ref: this.refSearch,
      }),
      h("stub-box", [
        h(
          "list-store",
          {
            item_type: FileObservable,
            ref: refService.set("store" + this.props.panelId),
          },
          [
            this.files.map((file) => {
              let filename = file.name;
              let ext = "";
              const matches = /^(.+)\.(.*?)$/.exec(file.name);
              if (
                file.fileType !== FileType.DIRECTORY &&
                file.name !== ".." &&
                matches
              ) {
                filename = matches[1];
                ext = matches[2];
              }
              if (file.fileType === FileType.DIRECTORY) {
                filename = "[" + file.name + "]";
              }

              const date = new Date(file.modificationTime * 1000);

              return h("file-observable", {
                ext,
                filename,
                icon: file.icon,
                mode: file.mode,
                mtime:
                  [
                    ("00" + (date.getMonth() + 1)).slice(-2),
                    ("00" + date.getDate()).slice(-2),
                    ("0000" + date.getFullYear()).slice(-4),
                  ].join("/") +
                  " " +
                  [
                    ("00" + date.getHours()).slice(-2),
                    ("00" + date.getMinutes()).slice(-2),
                  ].join(":"),
                size:
                  file.fileType === FileType.DIRECTORY
                    ? "<DIR>"
                    : formatSize(file.size),
              });
            }),
          ],
        ),
        h(SingleSelection, {
          model: refService.get("store" + this.props.panelId),
          ref: this.refCursor,
        }),
      ]),
    ]);
  }
}
decorate(DirectoryInner, {
  // cols: computed, // TODO: What's undefined since MobX 5?
  files: computed,
  ref: action,
});
const Directory = observer(DirectoryInner);
exports.Directory = Directory;

/**
 * @typedef IProps
 * @property {number} panelId
 * @property {Place} place
 *
 * @extends Component<IProps>
 */
class PlacePopoverEntryInner extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, PlacePopoverEntryInner.prototype, __filename);

    /** @type {Button | null} */
    this.button = null;
  }

  /** @param {{ action: number, uris: string[] }} ev */
  handleDrop(ev) {
    jobService.run(
      {
        destUri: nullthrows(this.props.place.rootUri),
        type: ev.action === DragAction.MOVE ? "mv" : "cp",
        uris: ev.uris,
      },
      directoryService.refresh,
    );
  }

  handleMenu() {
    const menu = nullthrows(placeService.menus[this.props.panelId]);
    placeService.select(this.props.place);
    menu.popup_at_widget(
      nullthrows(this.button),
      Gravity.CENTER,
      Gravity.STATIC,
      null,
    );
  }

  /** @param {Button | null} button */
  ref(button) {
    if (!button) {
      return;
    }

    this.button = button;

    button.connect("clicked", () => {
      directoryService.openPlace(this.props.panelId, this.props.place);
      nullthrows(placeService.popovers[this.props.panelId]).hide();
    });

    new Drag(button).onDrop(this.handleDrop);

    MouseEvent.connectMenu(button, this.handleMenu);

    // FIXME: No popup-menu in GTK4.
    return;
    button.connect("popup-menu", this.handleMenu);
  }

  render() {
    const { place } = this.props;

    return h(
      Button,
      {
        has_frame: false,
        ref: this.ref,
        tooltip_text: placeService.status(place),
      },
      [
        h(Box, { spacing: 4 }, [
          h(Image, {
            gicon: GioIcon.get(place),
            icon_size: IconSize.SMALL_TOOLBAR,
          }),

          h(Label, { label: place.name }),
        ]),
      ],
    );
  }
}
const PlacePopoverEntry = observer(PlacePopoverEntryInner);

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class PlaceMenuInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, PlaceMenuInner.prototype, __filename);
  }

  isActive() {
    return (
      directoryService.getActivePlace(this.props.panelId) ===
      placeService.selected
    );
  }

  /** @param {Menu | null} menu */
  ref(menu) {
    placeService.menus[this.props.panelId] = menu;
  }

  /** @param {MenuItem | null} item */
  refMount(item) {
    if (item) {
      item.connect("activate", () => {
        const { uuid } = nullthrows(placeService.selected);
        placeService.mountUuid(nullthrows(uuid), directoryService.refresh);
      });
    }
  }

  /** @param {MenuItem | null} item */
  refOpen(item) {
    if (item) {
      item.connect("activate", () => {
        directoryService.openPlace(
          this.props.panelId,
          nullthrows(placeService.selected),
        );
      });
    }
  }

  /** @param {MenuItem | null} item */
  refUnmount(item) {
    if (item) {
      item.connect("activate", () => {
        const { rootUri } = nullthrows(placeService.selected);
        placeService.unmount(nullthrows(rootUri), directoryService.refresh);
      });
    }
  }

  render() {
    const { selected } = nullthrows(this.props.placeService);

    return h("stub-box", [
      h(Menu, { ref: this.ref }, [
        h(MenuItem, {
          key: "Open",
          label: "Open",
          ref: this.refOpen,
        }),

        selected && !selected.rootUri && selected.uuid
          ? h(MenuItem, {
              key: "Mount",
              label: "Mount",
              ref: this.refMount,
            })
          : null,

        selected && selected.canUnmount && !this.isActive()
          ? h(MenuItem, {
              key: "Unmount",
              label: "Unmount",
              ref: this.refUnmount,
            })
          : null,
      ]),
    ]);
  }
}
const PlaceMenu = observer(PlaceMenuInner);
exports.PlaceMenu = PlaceMenu;

/**
 * @typedef IProps
 * @property {number} panelId
 * @property {Place} place
 *
 * @extends Component<IProps>
 */
class PlacesEntryInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, PlacesEntryInner.prototype, __filename);
  }

  /** @param {{ action: number, uris: string[] }} ev */
  handleDrop(ev) {
    jobService.run(
      {
        destUri: nullthrows(this.props.place.rootUri),
        type: ev.action === DragAction.MOVE ? "mv" : "cp",
        uris: ev.uris,
      },
      directoryService.refresh,
    );
  }

  /** @param {Button} button */
  handleMenu(button) {
    placeService.select(this.props.place);
    nullthrows(placeService.menus[this.props.panelId]).popup_at_widget(
      button,
      Gravity.CENTER,
      Gravity.STATIC,
      null,
    );
  }

  handlePressed() {
    directoryService.openPlace(this.props.panelId, this.props.place);
  }

  isActive() {
    return (
      directoryService.getActivePlace(this.props.panelId) === this.props.place
    );
  }

  render() {
    const { icon, iconType, name } = this.props.place;

    return h(
      ToggleButton,
      {
        active: this.isActive(),
        can_focus: false,
        dropCallback: this.handleDrop,
        has_frame: false,
        menuCallback: this.handleMenu,
        pressedCallback: this.handlePressed,
        tooltip_text: placeService.status(this.props.place),
      },
      [
        h(Box, { spacing: 4 }, [
          h(Image, {
            gicon: GioIcon.get({ icon: icon, iconType: iconType }),
            icon_size: IconSize.SMALL_TOOLBAR,
          }),
          h(Label, { label: placeService.shortNames[name] }),
        ]),
      ],
    );
  }
}
const PlacesEntry = observer(PlacesEntryInner);

/**
 * @typedef IProps
 * @property {boolean} active
 * @property {string} icon
 * @property {number} id
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class TabListItemInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, TabListItemInner.prototype, __filename);
  }

  handleClicked() {
    directoryService.setActiveTab(this.props.id);
  }

  render() {
    const { active, icon } = this.props;

    const { location } = directoryService.tabs[this.props.id];
    let text = location.replace(/^.*\//, "") || "/";

    return h(
      ToggleButton,
      {
        active: active,
        can_focus: false,
        has_frame: false,
        pressedCallback: this.handleClicked,
      },
      [
        h(Box, { spacing: 4 }, [
          icon
            ? h(Image, {
                icon_name: icon + "-symbolic",
                icon_size: IconSize.SMALL_TOOLBAR,
              })
            : null,
          h(Label, { label: text }),
        ]),
      ],
    );
  }
}
const TabListItem = observer(TabListItemInner);
exports.TabListItem = TabListItem;

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class PanelInner extends Component {
  get stats() {
    const tabId = directoryService.getActiveTabId(this.props.id);
    const files = directoryService.getVisibleTabFiles(tabId);
    const { selected } = directoryService.tabs[tabId];

    return {
      selectedCount: selected.length,
      selectedSize: TotalSize(selected.map((index) => files[index])),
      totalCount: files.length,
      totalSize: TotalSize(files),
    };
  }

  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, PanelInner.prototype, __filename);

    extendObservable(this, { box: null }, { box: observable.ref });

    /** @type {Box | null} */
    this.box = null;

    this.unsubscribeSelection = autorun(this.updateSelection);
  }

  componentWillUnmount() {
    this.unsubscribeSelection();
  }

  handleLevelUp() {
    directoryService.levelUp(this.props.id);
  }

  handleRoot() {
    directoryService.root(this.props.id);
  }

  /** @param {Button | null} button */
  refLevelUp(button) {
    if (button) {
      button.connect("clicked", this.handleLevelUp);
    }
  }

  /** @param {Box | null} box */
  refLocation(box) {
    this.box = box;
    if (box) {
      const gesture = new GestureClick();
      gesture.connect("pressed", () => {
        directoryService.setActivePanel(this.props.id);
      });
      box.add_controller(gesture);
    }
  }

  /** @param {Popover | null} popover */
  refPlacePopover(popover) {
    if (popover) {
      placeService.popovers[this.props.id] = popover;
      popover.connect("show", () => {
        const place = directoryService.getActivePlace(this.props.id);
        const index = placeService.places.indexOf(place);

        const box = /** @type {Box} */ (popover.get_children()[0]);
        box.get_children()[index].grab_focus();
      });
    }
  }

  /** @param {Button | null} button */
  refPlaceToggle(button) {
    if (button) {
      placeService.toggles[this.props.id] = button;
      new Drag(button).onEnter(this.showPlace);

      MouseEvent.connectMenu(button, () => {
        placeService.select(directoryService.getActivePlace(this.props.id));
        nullthrows(placeService.menus[this.props.id]).popup_at_widget(
          button,
          Gravity.CENTER,
          Gravity.STATIC,
          null,
        );
      });
    }
  }

  /** @param {Button | null} button */
  refRoot(button) {
    if (button) {
      button.connect("clicked", this.handleRoot);
    }
  }

  render() {
    const panelId = this.props.id;
    const activePlace = directoryService.getActivePlace(panelId);
    const { activeTabId, tabIds } = directoryService.panels[panelId];
    const { selectedCount, selectedSize, totalCount, totalSize } = this.stats;

    let placePopoverChildren = placeService.places.map((place) =>
      h(PlacePopoverEntry, { panelId, place }),
    );
    const placePopoverMore = placeService.specials
      .concat(placeService.trash || [])
      .map((place) => h(PlacePopoverEntry, { panelId, place }));
    if (placePopoverMore.length) {
      placePopoverChildren = placePopoverChildren
        .concat(h(Separator))
        .concat(placePopoverMore);
    }

    const { location } = directoryService.getActiveTab(this.props.id);
    const label = GioUri.unescape(location).replace(/\/?$/, "/*");

    return h(Box, { orientation: Orientation.VERTICAL }, [
      h(
        Box,
        { key: "PLACES" },
        placeService.places.map((place) => h(PlacesEntry, { panelId, place })),
      ),
      h(Separator),

      h(Box, { key: "PLACE" }, [
        h(Box, [
          h(
            MenuButton,
            {
              can_focus: false,
              popover: placeService.popovers[this.props.id],
              ref: this.refPlaceToggle,
            },
            [
              h(Box, { spacing: 4 }, [
                h(Image, {
                  gicon: GioIcon.get(activePlace),
                  icon_size: IconSize.SMALL_TOOLBAR,
                }),
                h(Label, { label: placeService.shortNames[activePlace.name] }),
                h(Image, {
                  icon_name: "pan-down-symbolic",
                  icon_size: IconSize.SMALL_TOOLBAR,
                }),
              ]),
            ],
          ),

          h("stub-box", [
            h(Popover, { ref: this.refPlacePopover }, [
              h(
                Box,
                { orientation: Orientation.VERTICAL },
                placePopoverChildren,
              ),
            ]),
          ]),
        ]),

        h(Box, { border_width: 4, hexpand: true }, [
          h(Label, { label: placeService.status(activePlace) }),
        ]),

        h(Separator, { orientation: Orientation.VERTICAL }),

        h(Box, [
          h(
            Button,
            {
              can_focus: false,
              has_frame: false,
              ref: this.refRoot,
            },
            [h(Label, { label: "\\" })],
          ),
          h(
            Button,
            {
              can_focus: false,
              has_frame: false,
              ref: this.refLevelUp,
            },
            [h(Label, { label: ".." })],
          ),
        ]),
      ]),

      // FIXME: PlaceMenu: no MenuItem in GTK4.

      tabIds.length === 1
        ? h(Box, { key: "TAB_LIST" })
        : h(
            Box,
            { key: "TAB_LIST" },
            tabIds.map((id) =>
              h(TabListItem, {
                active: activeTabId === id,
                id: id,
                key: id,
                panelId,
              }),
            ),
          ),
      h(Separator),

      h(Box, { key: "LOCATION", ref: this.refLocation }, [
        h(Label, { ellipsize: EllipsizeMode.MIDDLE, label }),
      ]),
      h(Separator),

      h(Directory, { key: "DIRECTORY", panelId }),
      h(Box, { border_width: 4, key: "STATS" }, [
        h(Label, {
          label:
            formatSize(selectedSize) +
            " / " +
            formatSize(totalSize) +
            " in " +
            selectedCount +
            " / " +
            totalCount +
            " file(s)",
        }),
      ]),
    ]);
  }

  showPlace() {
    nullthrows(placeService.popovers[this.props.id]).show();
  }

  updateSelection() {
    if (this.box) {
      if (directoryService.activePanelId === this.props.id) {
        this.box.set_state_flags(StateFlags.SELECTED, false);
      } else {
        this.box.unset_state_flags(StateFlags.SELECTED);
      }
    }
  }
}
decorate(PanelInner, {
  refLocation: action,
  stats: computed,
});
exports.Panel = observer(PanelInner);

/** @param {File[]} files */
function TotalSize(files) {
  return files.map((x) => x.size).reduce((prev, x) => prev + x, 0);
}
