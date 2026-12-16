const Gdk = imports.gi.Gdk;
const { DragAction, Gravity } = Gdk;
const { Pixbuf } = imports.gi.GdkPixbuf;
const { FileType, Icon } = imports.gi.Gio;
const GLib = imports.gi.GLib;
const {
  Box,
  Button,
  GestureClick,
  IconSize,
  Image,
  Label,
  Menu,
  MenuItem,
  Orientation,
  PolicyType,
  Popover,
  ScrolledWindow,
  Separator,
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
} = require("mobx");
const nullthrows = require("nullthrows").default;
const { autoBind } = require("../lib/autoBind");
const { Drag } = require("../lib/Drag");
const { GioIcon } = require("../lib/GioIcon");
const { h } = require("../lib/GtkInferno");
const { ListStore } = require("../lib/ListStore");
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

/**
 * @typedef IProps
 * @property {File} file
 * @property {boolean} isSelected
 *
 * @extends Component<IProps>
 */
class DirectoryFileInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, DirectoryFileInner.prototype, __filename);
  }

  mtime() {
    const time = this.props.file.modificationTime;
    const date = new Date(time * 1000);

    const month = ("00" + (date.getMonth() + 1)).slice(-2);
    const day = ("00" + date.getDate()).slice(-2);
    const year = ("0000" + date.getFullYear()).slice(-4);
    const hours = ("00" + date.getHours()).slice(-2);
    const minutes = ("00" + date.getMinutes()).slice(-2);

    return [month, day, year].join("/") + " " + [hours, minutes].join(":");
  }

  name() {
    const file = this.props.file;
    let filename = file.name;
    let ext = "";

    const matches = /^(.+)\.(.*?)$/.exec(file.name);

    if (file.fileType !== FileType.DIRECTORY && file.name !== ".." && matches) {
      filename = matches[1];
      ext = matches[2];
    }

    if (file.fileType === FileType.DIRECTORY) {
      filename = "[" + file.name + "]";
    }
    return [filename, ext];
  }

  render() {
    const { file, isSelected } = this.props;
    const [filename, ext] = this.name();

    return h("stub", {
      ext,
      filename,
      // FIXME: Something different in GTK4 icon handling.
      // icon: file,
      isSelected,
      mode: file.mode,
      mtime: this.mtime(),
      // FIXME: Something different in GTK4 icon handling.
      // pixbuf: isSelected ? DirectoryFile.selected : file,
      shouldSearchSkip: this.shouldSearchSkip,
      size: this.size(),
    });
  }

  /** @param {string} input */
  shouldSearchSkip(input) {
    return !GLib.pattern_match_simple(
      input.toLowerCase() + "*",
      this.props.file.name.toLowerCase(),
    );
  }

  size() {
    const file = this.props.file;
    return file.fileType === FileType.DIRECTORY
      ? "<DIR>"
      : formatSize(file.size);
  }
}
DirectoryFileInner.selected = { icon: "emblem-default", iconType: "GICON" };
const DirectoryFile = observer(DirectoryFileInner);
exports.DirectoryFile = DirectoryFile;

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class DirectoryFilesInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, DirectoryFilesInner.prototype, __filename);
  }

  render() {
    const tabId = this.props.tabId;
    const files = directoryService.getVisibleTabFiles(tabId);
    const selected = directoryService.tabs[tabId].selected;

    return h(
      ListStore,
      { cols: DirectoryCols },
      files.map((file, index) => {
        return h(DirectoryFile, {
          file,
          isSelected: selected.indexOf(index) !== -1,
          key: file.name,
        });
      }),
    );
  }
}
const DirectoryFiles = observer(DirectoryFilesInner);

const DirectoryCols = [
  { name: "isSelected", type: Boolean },
  { name: "icon", type: Icon },
  { name: "pixbuf", type: Pixbuf },
  { name: "filename" },
  { name: "ext" },
  { name: "size" },
  { name: "mtime" },
  { name: "mode" },
];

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
  get cols() {
    const titles = {
      ext: "Ext",
      filename: "Name",
      mode: "Attr",
      mtime: "Date",
      size: "Size",
    };

    const widths = {
      ext: 50,
      mode: 45,
      mtime: 125,
      size: 55,
    };

    return DirectoryCols.map((col) => {
      const title = titles[col.name];

      return this.prefixSort(
        assign({}, col, {
          expand: col.name === "filename",
          min_width: widths[col.name],
          on_clicked: title ? () => this.handleClicked(col.name) : undefined,
          on_toggled:
            col.name === "isSelected" ? this.handleSelected : undefined,
          title,
        }),
      );
    });
  }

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

    /** @type {TreeView}} */
    this.node = /** @type {any} */ (undefined);

    this.unsubscribeUpdate = autorun(this.focusIfActive);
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
      [Gdk.KEY_j]: { ctrl: directoryService.jobs },
      [Gdk.KEY_l]: { ctrl: directoryService.ls },
      [Gdk.KEY_t]: { ctrl: directoryService.createTab },
      [Gdk.KEY_u]: { ctrl: directoryService.swap },
      [Gdk.KEY_v]: { ctrl: directoryService.paste },
      [Gdk.KEY_w]: { ctrl: directoryService.removeTab },
      [Gdk.KEY_x]: { ctrl: directoryService.cut },
    };
  }

  componentWillUnmount() {
    this.unsubscribeUpdate();
  }

  focusIfActive() {
    if (directoryService.activePanelId === this.props.panelId && this.node) {
      this.node.grab_focus();
    }
  }

  /** @param {number} index */
  handleActivated(index) {
    directoryService.cursor(this.props.panelId, index);
    directoryService.open();
  }

  /** @param {string} colName */
  handleClicked(colName) {
    directoryService.sorted({ by: colName, id: this.props.panelId });
  }

  /** @param {{ index: number, mouseEvent?: any }} ev */
  handleCursor(ev) {
    const { index, mouseEvent } = ev;
    directoryService.cursor(this.props.panelId, index);
    if (mouseEvent) {
      directoryService.menu({ mouseEvent });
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
  // tslint-enable: variable-name

  /** @param {KeyPressEvent} ev */
  handleKeyPressEvent(ev) {
    const { cursor, selected } = this.tab;

    const state = {
      cursor: cursor,
      indices: range(0, this.files.length),
      limit: ev.limit,
      selected: selected,
      top: ev.top,
    };

    const nextState = select(state, ev);

    if (state !== nextState) {
      this.handleCursor({ index: nextState.cursor });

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
        directoryService.menu({
          keyEvent: ev.nativeEvent,
          rect: ev.rect,
          win: ev.win,
        });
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

  /** @param {TreeView} node */
  handleLayout(node) {
    refService.set("panel" + this.props.panelId)(node);
    this.focusIfActive();
  }

  /** @param {number} index */
  handleSelected(index) {
    let { selected } = this.tab;
    directoryService.selected(
      this.props.panelId,
      selected.indexOf(index) === -1
        ? selected.concat(index)
        : selected.filter((x) => x !== index),
    );
  }

  /** @param {{ name: string, title: string | null }} col */
  prefixSort(col) {
    const { sortedBy } = this.tab;
    if (col.name === sortedBy) {
      return assign({}, col, { title: "↑" + col.title });
    }
    if ("-" + col.name === sortedBy) {
      return assign({}, col, { title: "↓" + col.title });
    }
    return col;
  }

  /** @param {TreeView} node */
  ref(node) {
    this.node = node;
  }

  render() {
    const { cursor } = this.tab;

    if (directoryService.isGrid) {
      return h(
        "icon-view",
        {
          activatedCallback: this.handleActivated,
          cols: this.cols,
          cursor,
          cursorCallback: this.handleCursor,
          dragAction: DragAction.COPY + DragAction.MOVE,
          item_padding: 0,
          item_width: ListStore.iconSize,
          keyPressEventCallback: this.handleKeyPressEvent,
          layoutCallback: this.handleLayout,
          // FIXME: dom.addEventListener is not a function
          // on_drag_data_get: this.handleDrag,
          // on_drag_data_received: this.handleDrop,
          ref: this.ref,
        },
        h(DirectoryFiles, { tabId: this.tabId }),
      );
    }

    return h(
      "tree-view",
      {
        activatedCallback: this.handleActivated,
        cols: this.cols,
        cursor,
        cursorCallback: this.handleCursor,
        dragAction: DragAction.COPY + DragAction.MOVE,
        keyPressEventCallback: this.handleKeyPressEvent,
        layoutCallback: this.handleLayout,
        // FIXME: dom.addEventListener is not a function
        // on_drag_data_get: this.handleDrag,
        // on_drag_data_received: this.handleDrop,
        ref: this.ref,
      },
      h(DirectoryFiles, { tabId: this.tabId }),
    );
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
      // FIXME: No set_relative_to in GTK4 Popover.
      // popover.set_relative_to(placeService.toggles[this.props.id]);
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
      button.connect("clicked", this.showPlace);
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

      h(Box, { expand: false, key: "PLACE" }, [
        h(Box, [
          h(
            Button,
            {
              can_focus: false,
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

        h(Box, { border_width: 4, expand: true }, [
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

      h(
        ScrolledWindow,
        {
          hscrollbar_policy: PolicyType.NEVER,
          key: "DIRECTORY",
          vexpand: true,
        },
        [h(Directory, { panelId })],
      ),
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
