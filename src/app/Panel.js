const Gdk = require("gi://Gdk");
const { BUTTON_SECONDARY } = Gdk;
const { FileType, Icon, ListStore } = require("gi://Gio");
const GObject = require("gi://GObject");
const {
  Box,
  Button,
  CheckButton,
  ColumnView,
  ColumnViewColumn,
  Entry,
  EventSequenceState,
  GestureClick,
  Image,
  Label,
  MenuButton,
  Orientation,
  PolicyType,
  Popover,
  ScrolledWindow,
  Separator,
  SignalListItemFactory,
  SingleSelection,
  Sorter,
  StateFlags,
} = require("gi://Gtk");
const { EllipsizeMode } = require("gi://Pango");
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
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
const { GioIcon } = require("../lib/GioIcon");
const { h } = require("../lib/GtkInferno");
const { KeyListener } = require("../lib/KeyListener");
const { ToggleButton } = require("../lib/ToggleButton");
const { directoryService } = require("./directoryService");
const { formatSize } = require("./formatSize");
const { GioUri } = require("./gioService");
const { placeService } = require("./placeService");
const { refService } = require("./refService");
const { File, Place } = require("./schema");
const { select } = require("./select");

/** @type {any} */
const ClickableColumn = GObject.registerClass(
  { GTypeName: "ClickableColumn" },
  class ClickableColumn extends Sorter {},
);

/**
 * @typedef KeyPressEvent
 * @property {boolean | undefined} altKey
 * @property {boolean | undefined} ctrlKey
 * @property {boolean | undefined} metaKey
 * @property {boolean | undefined} shiftKey
 * @property {number} which
 *
 * @typedef DirectoryProps
 * @property {number} panelId
 *
 * @extends Component<DirectoryProps>
 */
class DirectoryInner extends Component {
  get files() {
    return directoryService.getVisibleTabFiles(this.tabId);
  }

  get tab() {
    return nullthrows(directoryService.tabs[this.tabId]);
  }

  get tabId() {
    return directoryService.getActiveTabId(this.props.panelId);
  }

  /** @param {DirectoryProps} props */
  constructor(props) {
    super(props);

    /** @type {{ [key: number]: { ctrl?: () => void, none?: () => void } }} */
    this.handlers = {};

    autoBind(this, DirectoryInner.prototype, __filename);

    extendObservable(
      this,
      { node: undefined, scroll: undefined, search: undefined },
      { node: observable.ref, scroll: observable.ref, search: observable.ref },
    );

    /** @type {SingleSelection | undefined} */
    this.cursor = undefined;

    this.hasJustSearched = false;

    /** @type {ColumnView | undefined} */
    this.node = undefined;

    this.preventCheckToggledInfiniteLoop = false;

    this.rowHeight = 32;

    /** @type {ScrolledWindow | undefined} */
    this.scroll = undefined;

    /** @type {Entry | undefined} */
    this.search = undefined;

    this.unsubscribeCursor = () => {};

    this.unsubscribeSearch = () => {};

    this.unsubscribeUpdate = autorun(() => {
      // React to manual cursor and selection changes.
      this.tab.cursor;
      this.tab.selected.slice();
      if (
        directoryService.activePanelId === this.props.panelId &&
        this.search
      ) {
        this.search.overwrite_mode = false;
        this.search.grab_focus_without_selecting();
      }
    });

    this.columns = [
      { expand: true, name: "filename", title: "Name" },
      { fixed_width: 50, name: "ext", title: "Ext" },
      { fixed_width: 55, name: "size", title: "Size" },
      { fixed_width: 125, name: "mtime", title: "Date" },
      { fixed_width: 45, name: "mode", title: "Attr" },
    ].map(({ expand, fixed_width, name, title }) => {
      const factory = new SignalListItemFactory();
      factory.connect("setup", (_, /** @type {any} FIXME */ item) => {
        if (name == "filename") {
          const check = new CheckButton();
          check.can_focus = false;
          check.connect("toggled", () => {
            if (this.preventCheckToggledInfiniteLoop) {
              return;
            }
            const store = refService.get("store" + this.props.panelId);
            const [, index] = store.find(item.get_item());
            if (index != -1) {
              let { selected } = this.tab;
              directoryService.selected(
                this.props.panelId,
                +selected.indexOf(index) === -1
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
        } else {
          item.set_child(new Label());
        }
      });
      factory.connect("bind", (_, /** @type {any} FIXME */ item) => {
        const child = item.get_child();
        const unsubscribe = reaction(
          () => {
            const row = item.get_item();
            if (!row) {
              return { file: undefined, selected: [] };
            }
            const [, index] = refService
              .get("store" + this.props.panelId)
              .find(row);
            return {
              file: directoryService.getVisibleTabFiles(this.props.panelId)[
                index
              ],
              isSelected: directoryService
                .getActiveTab(this.props.panelId)
                .selected.includes(index),
            };
          },
          ({ file, isSelected }) => {
            if (file) {
              if (name == "filename") {
                const check = child.get_first_child();
                const icon = check.get_next_sibling();
                const name = icon.get_next_sibling();

                let filename = file.name;
                let ext = "";
                const matches = /^(.+)\.(.*?)$/.exec(file.name);
                if (
                  file.fileType !== FileType.DIRECTORY &&
                  file.name !== ".." &&
                  matches
                ) {
                  filename = nullthrows(matches[1]);
                  ext = nullthrows(matches[2]);
                }
                if (file.fileType === FileType.DIRECTORY) {
                  filename = "[" + file.name + "]";
                }

                check.active = isSelected;
                icon.gicon = Icon.new_for_string(file.icon);
                name.set_text(filename);
                this.rowHeight = Math.max(
                  32,
                  child.get_height() * 2,
                  name.get_height() * 2,
                );
              } else if (name == "mtime") {
                const date = new Date(file.modificationTime * 1000);
                child.set_text(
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
                );
              } else if (name == "size") {
                child.set_text(
                  file.fileType === FileType.DIRECTORY
                    ? "<DIR>"
                    : formatSize(file.size),
                );
              } else {
                child.set_text(/** @type {any} */ (file)[name] || "");
              }
            } else {
              unsubscribe();
            }
          },
          { fireImmediately: true },
        );
      });
      const sorter = new ClickableColumn();
      return { expand, factory, fixed_width, name, sorter, title };
    });
  }

  /** @override */
  componentDidMount() {
    this.handlers = {
      [Gdk.KEY_a]: { ctrl: directoryService.selectAll },
      [Gdk.KEY_b]: { ctrl: directoryService.showHidSys },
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

  /** @override */
  componentWillUnmount() {
    this.unsubscribeCursor();
    this.unsubscribeUpdate();
  }

  /** @param {KeyPressEvent} ev */
  handleKeyPressEvent(ev) {
    const { vadjustment } = nullthrows(this.scroll);
    const { cursor, selected } = this.tab;
    const state = {
      cursor,
      indices: Array.from({ length: this.files.length }).map((_, i) => i),
      limit: Math.ceil(vadjustment.page_size / this.rowHeight),
      selected,
      top: Math.floor(vadjustment.value / this.rowHeight),
    };
    const nextState = select(state, ev);

    if (state !== nextState) {
      directoryService.cursor(this.props.panelId, nextState.cursor);

      if (
        JSON.stringify(state.selected) != JSON.stringify(nextState.selected)
      ) {
        this.preventCheckToggledInfiniteLoop = true;
        directoryService.selected(this.props.panelId, nextState.selected);
        this.preventCheckToggledInfiniteLoop = false;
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

  /** @param {KeyPressEvent} ev */
  handleKeyReleaseEvent(ev) {
    if (ev.which == Gdk.KEY_BackSpace && !this.hasJustSearched) {
      directoryService.levelUp();
      return true;
    } else if (ev.which == Gdk.KEY_Insert) {
      return this.handleKeyPressEvent(ev);
    }
    return false;
  }

  /** @param {ColumnView} node */
  ref(node) {
    if (node) {
      this.node = node;
      node.connect("activate", (_, index) => {
        directoryService.cursor(this.props.panelId, index);
        directoryService.open();
      });
      node.sorter.connect("changed", () => {
        for (const { factory, name } of this.columns) {
          if (
            /** @type {any} FIXME */ (node.sorter).primary_sort_column
              .factory == factory
          ) {
            directoryService.sorted({ by: name, id: this.props.panelId });
          }
        }
      });
      const listener = new KeyListener(node);
      listener.on("key-press-event", this.handleKeyPressEvent);
      listener.on("key-release-event", this.handleKeyReleaseEvent);
      const gesture = new GestureClick();
      gesture.set_button(BUTTON_SECONDARY);
      gesture.connect("pressed", () => {
        gesture.set_state(EventSequenceState.CLAIMED);
        refService.get("jobs").popup();
      });
      node.add_controller(gesture);
    }
  }

  /** @param {SingleSelection} selection */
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
          const { vadjustment } = nullthrows(this.scroll);
          vadjustment.clamp_page(
            this.rowHeight * cursor,
            this.rowHeight * (cursor + 1),
          );
        },
      );
    }
  }

  /** @param {ScrolledWindow} scroll */
  refScroll(scroll) {
    if (scroll) {
      this.scroll = scroll;
    }
  }

  /** @param {Entry} entry */
  refSearch(entry) {
    if (entry) {
      entry.connect("activate", () => {
        directoryService.open();
      });
      entry.connect("changed", () => {
        this.hasJustSearched = true;
        setTimeout(() => {
          this.hasJustSearched = false;
        }, 100);
        directoryService.search(this.props.panelId, entry.text);
        if (!entry.has_focus) {
          entry.grab_focus_without_selecting();
        }
      });
      const listener = new KeyListener(entry);
      listener.on("key-press-event", this.handleKeyPressEvent);
      listener.on("key-release-event", this.handleKeyReleaseEvent);
      this.unsubscribeSearch = reaction(
        () => this.tab.search,
        (search) => {
          if (entry.text != search) {
            entry.text = search;
          }
        },
      );
      this.search = entry;
    }
  }

  /** @override */
  render() {
    const { selected, sortedBy } = this.tab;
    return h(Box, { orientation: Orientation.VERTICAL, vexpand: true }, [
      h(
        ScrolledWindow,
        {
          hscrollbar_policy: PolicyType.NEVER,
          ref: this.refScroll,
          vexpand: true,
        },
        [
          this.cursor
            ? h(
                ColumnView,
                { model: this.cursor, ref: this.ref },
                this.columns.map(
                  ({ expand, factory, fixed_width, name, sorter, title }) =>
                    h(ColumnViewColumn, {
                      expand: !!expand,
                      factory,
                      // GTK wants it to be number, but undefined actually works.
                      fixed_width: /** @type {any} */ (fixed_width),
                      sorter,
                      title:
                        name === sortedBy
                          ? "↑" + title
                          : "-" + name === sortedBy
                            ? "↓" + title
                            : title,
                    }),
                ),
              )
            : null,
        ],
      ),
      h(Entry, {
        // input_interceptor: this.node, // FIXME Uncomment when OpenBSD updates GTK.
        placeholder_text: "Search",
        ref: this.refSearch,
      }),
      h("stub-box", [
        h(
          ListStore,
          { ref: refService.set("store" + this.props.panelId) },
          this.files.map(() => h("stub-box")),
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
 * @typedef PlacePopoverEntryProps
 * @property {number} panelId
 * @property {Place} place
 *
 * @extends Component<PlacePopoverEntryProps>
 */
class PlacePopoverEntryInner extends Component {
  /** @param {PlacePopoverEntryProps} props */
  constructor(props) {
    super(props);
    autoBind(this, PlacePopoverEntryInner.prototype, __filename);

    /** @type {Button | null} */
    this.button = null;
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

    // FIXME GTK4 Drag.
    // FIXME GTK4 Menu.
  }

  /** @override */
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
          }),

          h(Label, { label: place.name }),
        ]),
      ],
    );
  }
}
const PlacePopoverEntry = observer(PlacePopoverEntryInner);

/**
 * @typedef PlaceMenuProps
 * @property {number} panelId
 *
 * @extends Component<PlaceMenuProps>
 */
class PlaceMenuInner extends Component {
  /** @param {PlaceMenuProps} props */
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

  /** @param {Popover| null} menu */
  ref(menu) {
    placeService.menus[this.props.panelId] = menu;
  }

  /** @param {Button | null} item */
  refMount(item) {
    if (item) {
      item.connect("activate", async () => {
        const { uuid } = nullthrows(placeService.selected);
        placeService.mountUuid(nullthrows(uuid));
        directoryService.refresh();
      });
    }
  }

  /** @param {Button | null} item */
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

  /** @param {Button | null} item */
  refUnmount(item) {
    if (item) {
      item.connect("activate", async () => {
        const { rootUri } = nullthrows(placeService.selected);
        placeService.unmount(nullthrows(rootUri));
        await directoryService.refresh();
      });
    }
  }

  /** @override */
  render() {
    const { selected } = nullthrows(placeService);

    return h("stub-box", [
      h(Popover, { ref: this.ref }, [
        h(Button, {
          key: "Open",
          label: "Open",
          ref: this.refOpen,
        }),

        selected && !selected.rootUri && selected.uuid
          ? h(Button, {
              key: "Mount",
              label: "Mount",
              ref: this.refMount,
            })
          : null,

        selected && selected.canUnmount && !this.isActive()
          ? h(Button, {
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
 * @typedef PlacesEntryProps
 * @property {number} panelId
 * @property {Place} place
 *
 * @extends Component<PlacesEntryProps>
 */
class PlacesEntryInner extends Component {
  /** @param {PlacesEntryProps} props */
  constructor(props) {
    super(props);
    autoBind(this, PlacesEntryInner.prototype, __filename);
  }

  handlePressed() {
    directoryService.openPlace(this.props.panelId, this.props.place);
  }

  isActive() {
    return (
      directoryService.getActivePlace(this.props.panelId) === this.props.place
    );
  }

  /** @override */
  render() {
    const { icon, iconType, name } = this.props.place;

    return h(
      ToggleButton,
      {
        active: this.isActive(),
        can_focus: false,
        // FIXME GTK4 Drag-and-drop.
        has_frame: false,
        // FIXME GTK4 Menu.
        pressedCallback: this.handlePressed,
        tooltip_text: placeService.status(this.props.place),
      },
      [
        h(Box, { spacing: 4 }, [
          h(Image, {
            gicon: GioIcon.get({ icon: icon, iconType: iconType }),
          }),
          h(Label, { label: nullthrows(placeService.shortNames[name]) }),
        ]),
      ],
    );
  }
}
const PlacesEntry = observer(PlacesEntryInner);

/**
 * @typedef TabListItemProps
 * @property {boolean} active
 * @property {string} icon
 * @property {number} id
 * @property {number} panelId
 *
 * @extends Component<TabListItemProps>
 */
class TabListItemInner extends Component {
  /** @param {TabListItemProps} props */
  constructor(props) {
    super(props);
    autoBind(this, TabListItemInner.prototype, __filename);
  }

  handleClicked() {
    directoryService.setActiveTab(this.props.id);
  }

  /** @override */
  render() {
    const { active, icon } = this.props;

    const { location } = nullthrows(directoryService.tabs[this.props.id]);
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
 * @typedef PanelProps
 * @property {number} id
 *
 * @extends Component<PanelProps>
 */
class PanelInner extends Component {
  get stats() {
    const tabId = directoryService.getActiveTabId(this.props.id);
    const files = directoryService.getVisibleTabFiles(tabId);
    const { selected } = nullthrows(directoryService.tabs[tabId]);

    return {
      selectedCount: selected.length,
      selectedSize: TotalSize(
        selected.map((index) => nullthrows(files[index])),
      ),
      totalCount: files.length,
      totalSize: TotalSize(files),
    };
  }

  /** @param {PanelProps} props */
  constructor(props) {
    super(props);
    autoBind(this, PanelInner.prototype, __filename);

    extendObservable(this, { box: null }, { box: observable.ref });

    /** @type {Box | null} */
    this.box = null;

    this.unsubscribeSelection = autorun(this.updateSelection);
  }

  /** @override */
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
        const place = nullthrows(
          directoryService.getActivePlace(this.props.id),
        );
        const index = placeService.places.indexOf(place);

        const box = /** @type {Box} */ (popover.get_child());
        let child = box.get_first_child();
        for (let i = 0; child && i < index; i++) {
          child = child.get_next_sibling();
        }
        if (child) {
          child.grab_focus();
        }
      });
    }
  }

  /** @param {MenuButton | null} button */
  refPlaceToggle(button) {
    if (button) {
      placeService.toggles[this.props.id] = button;
      // FIXME GTK4 Drag.
      // FIXME GTK4 Menu.
    }
  }

  /** @param {Button | null} button */
  refRoot(button) {
    if (button) {
      button.connect("clicked", this.handleRoot);
    }
  }

  /** @override */
  render() {
    const panelId = this.props.id;
    const activePlace = nullthrows(directoryService.getActivePlace(panelId));
    const { activeTabId, tabIds } = nullthrows(
      directoryService.panels[panelId],
    );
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
          placeService.popovers[this.props.id]
            ? h(
                MenuButton,
                {
                  can_focus: false,
                  popover: nullthrows(placeService.popovers[this.props.id]),
                  ref: this.refPlaceToggle,
                },
                [
                  h(Box, { spacing: 4 }, [
                    h(Image, {
                      gicon: GioIcon.get(activePlace),
                    }),
                    h(Label, {
                      label: nullthrows(
                        placeService.shortNames[activePlace.name],
                      ),
                    }),
                    h(Image, {
                      icon_name: "pan-down-symbolic",
                    }),
                  ]),
                ],
              )
            : null,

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

        h(Box, { hexpand: true }, [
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
            [h(Label, { label: "/" })],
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
      h(Box, { key: "STATS" }, [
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
