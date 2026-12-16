const Gdk = imports.gi.Gdk;
const { DragAction } = Gdk;
const { TreeView } = imports.gi.Gtk;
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
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { jobService } = require("../Job/JobService");
const { ListStore } = require("../List/ListStore");
const { directoryService } = require("../Directory/DirectoryService");
const { placeService } = require("../Place/PlaceService");
const { refService } = require("../Ref/RefService");
const DirectoryFiles = require("./DirectoryFiles").default;
const { DirectoryCols } = require("./DirectoryFiles");
const select = require("./select").default;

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
class Directory extends Component {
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

    return DirectoryCols.map(col => {
      const title = titles[col.name];

      return this.prefixSort(assign({}, col, {
        expand: col.name === "filename",
        min_width: widths[col.name],
        on_clicked: title ? () => this.handleClicked(col.name) : undefined,
        on_toggled: col.name === "isSelected" ? this.handleSelected : undefined,
        title,
      }));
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

  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);

    /**
     * @type {{ [key: number]: { ctrl?: () => void, none?: () => void } }}
     */
    this.handlers = {};

    autoBind(this, Directory.prototype, __filename);

    extendObservable(
      this,
      { node: undefined },
      { node: observable.ref },
    );

    /** @type {TreeView}} */
    this.node = (/** @type {any} */ (undefined));

    this.unsubscribeUpdate = autorun(this.focusIfActive);
  }

  componentDidMount() {
    this.handlers = {
      [Gdk.KEY_BackSpace]: { none: directoryService.levelUp },
      [Gdk.KEY_F2]: { none: directoryService.refresh },
      [Gdk.KEY_F3]: { none: directoryService.view },
      [Gdk.KEY_F4]: { none: directoryService.edit },
      [Gdk.KEY_F5]: { none: directoryService.cp },
      [Gdk.KEY_F6]: { none: directoryService.mv },
      [Gdk.KEY_F7]: { none: directoryService.mkdir },
      [Gdk.KEY_F8]: { none: directoryService.rm },
      [Gdk.KEY_a]: { ctrl: directoryService.selectAll },
      [Gdk.KEY_b]: { ctrl: directoryService.showHidSys },
      [Gdk.KEY_c]: { ctrl: directoryService.copy },
      [Gdk.KEY_d]: { ctrl: directoryService.deselectAll },
      [Gdk.KEY_e]: { ctrl: directoryService.equal },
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

  /**
   * @param {number} index
   */
  handleActivated(index) {
    directoryService.cursor(this.props.panelId, index);
    directoryService.open();
  }

  /**
   * @param {string} colName
   */
  handleClicked(colName) {
    directoryService.sorted({ by: colName, id: this.props.panelId });
  }

  /**
   * @param {{ index: number, mouseEvent?: any }} ev
   */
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

    jobService.run({
      destUri: location,
      type: selectedAction === DragAction.MOVE ? "mv" : "cp",
      uris,
    }, directoryService.refresh);
  }
  // tslint-enable: variable-name

  /**
   * @param {KeyPressEvent} ev
   */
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
      case Gdk.KEY_Menu:
        directoryService.menu({
          keyEvent: ev.nativeEvent,
          rect: ev.rect,
          win: ev.win,
        });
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

      default:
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

    return false;
  }

  /**
   * @param {TreeView} node
   */
  handleLayout(node) {
    refService.set("panel" + this.props.panelId)(node);
    this.focusIfActive();
  }

  /**
   * @param {number} index
   */
  handleSelected(index) {
    let { selected } = this.tab;
    directoryService.selected(
      this.props.panelId,
      selected.indexOf(index) === -1
        ? selected.concat(index)
        : selected.filter(x => x !== index)
    );
  }

  /**
   * @param {{ name: string, title: string | null }} col
   */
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

  /**
   * @param {TreeView} node
   */
  ref(node) {
    this.node = node;
  }

  render() {
    const { cursor } = this.tab;

    if (directoryService.isGrid) {
      return (
        h("icon-view", {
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
        }, h(DirectoryFiles, { tabId: this.tabId }))
      );
    }

    return (
      h("tree-view", {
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
      }, h(DirectoryFiles, { tabId: this.tabId }))
    );
  }
}

decorate(Directory, {
  // cols: computed, // TODO: What's undefined since MobX 5?
  files: computed,
  ref: action,
});

exports.default = observer(Directory);
