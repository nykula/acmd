const { DragAction } = imports.gi.Gdk;
const {
  Box,
  Button,
  Entry,
  IconSize,
  Image,
  Label,
  Menu,
  MenuBar,
  MenuButton,
  MenuItem,
  Orientation,
  Popover,
  ProgressBar,
  Separator,
} = imports.gi.Gtk;
const { EllipsizeMode } = imports.gi.Pango;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");

const { autoBind } = require("../lib/autoBind");
const { Drag } = require("../lib/Drag");
const { h } = require("../lib/GtkInferno");
const { ToggleButton } = require("../lib/ToggleButton");
const { directoryService } = require("./directoryService");
const { formatSize } = require("./formatSize");
const { gioService, GioUri } = require("./gioService");
const { jobService } = require("./jobService");
const { Panel } = require("./Panel");
const { refService } = require("./refService");
const { FileHandler } = require("./schema");

const menus = [
  {
    children: [
      { id: "createTab", label: "New tab" },
      { id: "touch", label: "Create file" },
      { id: "terminal", label: "Open terminal" },
      { id: "removeTab", label: "Close tab" },
      { id: "exit", label: "Exit" },
    ],
    label: "File",
  },
  {
    children: [
      { id: "cut", label: "Cut" },
      { id: "copy", label: "Copy" },
      { id: "paste", label: "Paste" },
      { id: "selectAll", label: "Select all" },
      { id: "deselectAll", label: "Deselect all" },
      { id: "invert", label: "Invert selection" },
      { id: "selectGlob", label: "Select glob" },
      { id: "deselectGlob", label: "Deselect glob" },
      { id: "selectDiff", label: "Compare directories" },
    ],
    label: "Edit",
  },
  {
    children: [
      { id: "refresh", label: "Refresh" },
      { id: "showHidSys", label: "Hidden files" },
    ],
    label: "View",
  },
  {
    children: [
      { id: "levelUp", label: "Open parent" },
      { id: "back", label: "Back" },
      { id: "forward", label: "Forward" },
      { id: "ls", label: "Open location..." },
      { id: "equal", label: "Destination = source" },
      { id: "swap", label: "Swap" },
    ],
    label: "Go",
  },
  {
    children: [{ id: "issue", label: "Report issue" }],
    label: "Help",
  },
];

const toolbar = [
  { icon: "view-refresh", id: "refresh", label: "Refresh" },
  { icon: "format-justify-left", id: "toggleGrid", label: "Grid" },
  "history",
  { icon: "go-previous", id: "back", label: "Back" },
  { icon: "go-next", id: "forward", label: "Forward" },
  "misc",
  { icon: "go-jump", id: "ls", label: "Go to URI" },
  { icon: "document-new", id: "touch", label: "Create file" },
  { icon: "utilities-terminal", id: "terminal", label: "Terminal" },
  { icon: "dialog-warning", id: "showHidSys", label: "Hidden files" },
];

const actions = [
  { id: "view", label: "View", shortcut: "F3" },
  { id: "edit", label: "Edit", shortcut: "F4" },
  { id: "cp", label: "Copy", shortcut: "F5" },
  { id: "mv", label: "Move", shortcut: "F6" },
  { id: "mkdir", label: "NewFolder", shortcut: "F7" },
  { id: "rm", label: "Delete", shortcut: "F8" },
  { id: "exit", label: "Exit", shortcut: "Alt+F4" },
];

/**
 * @typedef IProps
 * @property {{ id: string, label: string, shortcut: string }} action
 *
 * @extends Component<IProps>
 */
class ActionBarItemInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, ActionBarItemInner.prototype, __filename);
  }

  /** @param {{ uris: string[] }} ev */
  handleRmDrop(ev) {
    jobService.run(
      { destUri: "", type: "rm", uris: ev.uris },
      directoryService.refresh,
    );
  }

  handleRmPressed() {
    directoryService.rm();
  }

  /** @param {Button | null} button */
  ref(button) {
    if (button) {
      button.connect("clicked", directoryService[this.props.action.id]);
    }
  }

  /** @param {Button | null} node */
  refRm(node) {
    if (node) {
      new Drag(node, { action: DragAction.MOVE }).onDrop(this.handleRmDrop);
      node.connect("clicked", this.handleRmPressed);
    }
  }

  render() {
    const { id, label, shortcut } = this.props.action;

    return h(Button, {
      can_focus: false,
      has_frame: false,
      hexpand: true,
      label: shortcut + " " + label,
      ref: id == "rm" ? this.refRm : this.ref,
    });
  }
}
const ActionBarItem = observer(ActionBarItemInner);
exports.ActionBarItem = ActionBarItem;

/**
 * @typedef IProps
 * @property {string} icon
 * @property {number} iconSize
 * @property {string} id
 * @property {string} label
 *
 * @extends Component<IProps>
 */
class CtxMenuActionInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, CtxMenuActionInner.prototype, __filename);
  }

  /** @param {Button} menuItem */
  ref(menuItem) {
    if (menuItem) {
      menuItem.connect("clicked", () => directoryService[this.props.id]());
    }
  }

  render() {
    return h(Box, [
      h(Button, { has_frame: false, hexpand: true, ref: this.ref }, [
        h(Image, {
          icon_name: this.props.icon + "-symbolic",
          pixel_size: this.props.iconSize,
        }),
        h(Label, { label: this.props.label }),
      ]),
    ]);
  }
}
const CtxMenuAction = observer(CtxMenuActionInner);

/**
 * @typedef IProps
 * @property {FileHandler} handler
 * @property {number} iconSize
 * @property {string[]} uris
 *
 * @extends Component<IProps>
 */
class CtxMenuHandlerInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, CtxMenuHandlerInner.prototype, __filename);
  }

  handleActivate() {
    gioService.launch(this.props.handler, this.props.uris);
  }

  /** @param {Button | null} menuItem */
  ref(menuItem) {
    if (menuItem) {
      menuItem.connect("clicked", this.handleActivate);
    }
  }

  render() {
    const { displayName, icon } = this.props.handler;

    return h(Box, [
      h(Button, { has_frame: false, hexpand: true, ref: this.ref }, [
        h(Image, {
          icon_name: icon || "utilities-terminal",
          pixel_size: this.props.iconSize,
        }),
        h(Label, { label: displayName }),
      ]),
    ]);
  }
}
const CtxMenuHandler = observer(CtxMenuHandlerInner);
exports.CtxMenuHandler = CtxMenuHandler;

// FIXME: No Menu in GTK4.
class CtxMenuInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, CtxMenuInner.prototype, __filename);
  }

  render() {
    const iconSize = 16;
    const uris = directoryService.getSelectedUris();

    return h(Box, [
      h(Box, { orientation: Orientation.VERTICAL }, [
        ...directoryService.handlers.map((handler) => {
          return h(CtxMenuHandler, { handler, iconSize, uris });
        }),
        h(Separator),
        h(CtxMenuAction, {
          icon: "edit-cut",
          iconSize,
          id: "cut",
          label: "Cut",
        }),
        h(CtxMenuAction, {
          icon: "edit-copy",
          iconSize,
          id: "copy",
          label: "Copy",
        }),
        h(CtxMenuAction, {
          icon: "edit-paste",
          iconSize,
          id: "paste",
          label: "Paste",
        }),
      ]),
    ]);
  }
}
const CtxMenu = observer(CtxMenuInner);
exports.CtxMenu = CtxMenu;

/**
 * @typedef IProps
 * @property {number} pid
 *
 * @extends Component<IProps>
 */
class JobInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, JobInner.prototype, __filename);
  }

  cancel() {
    jobService.cancel(this.props.pid);
  }

  render() {
    const job = jobService.jobs[this.props.pid];
    const type = jobService.types[this.props.pid];

    return h(Box, { orientation: Orientation.VERTICAL }, [
      h(Label, { label: `Type: ${type}` }),
      h(Label, { label: `Src: ${job.uri}` }),
      h(Label, { label: `Dest: ${job.dest}` }),

      h(ProgressBar, {
        fraction: job.totalDoneCount / job.totalCount || 0,
        margin_top: Job.spacing,
        show_text: true,
        text: `${job.totalDoneCount} / ${job.totalCount}`,
      }),

      h(ProgressBar, {
        fraction: job.totalDoneSize / job.totalSize || 0,
        margin_bottom: Job.spacing,
        show_text: true,
        text: `${formatSize(job.totalDoneSize)} / ${formatSize(job.totalSize)}`,
      }),

      h(Button, {
        label: "Cancel",
        ref: this.useCancelButton,
      }),
    ]);
  }

  /** @param {Button} cancelButton */
  useCancelButton(cancelButton) {
    if (cancelButton) {
      cancelButton.connect("clicked", this.cancel);
    }
  }
}
JobInner.spacing = 10;
const Job = observer(JobInner);

class JobsInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, JobsInner.prototype, __filename);
  }

  render() {
    const { statefulPids } = jobService;
    return h("stub-box", [
      h(Popover, { primary: true, ref: refService.set("jobs") }, [
        h(
          Box,
          {
            margin: Job.spacing,
            orientation: Orientation.VERTICAL,
            spacing: Job.spacing,
          },
          h(CtxMenu),
          [
            statefulPids.length
              ? statefulPids.flatMap((pid) => [
                  h(Job, { key: pid, pid }),
                  ...(pid === statefulPids[statefulPids.length - 1]
                    ? []
                    : h(Separator, { key: `${pid}+` })),
                ])
              : [
                  h(Label, {
                    key: "tip",
                    label: "Cp/mv/rm progress displays here",
                  }),
                ],
          ],
        ),
      ]),
    ]);
  }
}
const Jobs = observer(JobsInner);

/**
 * @typedef IProps
 * @property {{ id: string, label: string }} action
 *
 * @extends Component<IProps>
 */
class MenuBarActionInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, MenuBarActionInner.prototype, __filename);
  }

  /** @param {MenuItem | null} menuItem */
  ref(menuItem) {
    if (menuItem) {
      menuItem.connect("activate", directoryService[this.props.action.id]);
    }
  }

  render() {
    return h(MenuItem, {
      label: this.props.action.label,
      ref: this.ref,
    });
  }
}
const MenuBarAction = observer(MenuBarActionInner);

// FIXME: No MenuBar in GTK4.
class MenuBarCustom extends Component {
  render() {
    return h(
      MenuBar,
      menus.map((menu) =>
        h(
          "menu-item-with-submenu",
          { key: menu.label, label: menu.label },
          menu.children.map((action) => h(MenuBarAction, { action })),
        ),
      ),
    );
  }
}
exports.MenuBarCustom = MenuBarCustom;

class PromptInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, PromptInner.prototype, __filename);
  }

  /** @param {{ text: string | null }} entry */
  handleActivate(entry) {
    if (entry.text) {
      directoryService.exec(entry.text);
    }
  }

  /** @param {Entry | null} entry */
  ref(entry) {
    if (entry) {
      entry.connect("activate", this.handleActivate);
    }
  }

  render() {
    const { location } = directoryService.getActiveTab();
    const label = GioUri.unescape(location) + "$";

    return h(Box, { expand: false }, [
      h(Box, { border_width: 4 }),
      h(Label, {
        ellipsize: EllipsizeMode.MIDDLE,
        label,
      }),
      h(Box, { border_width: 4 }),
      h(Entry, { hexpand: true, ref: this.ref }),
    ]);
  }
}
const Prompt = observer(PromptInner);
exports.Prompt = Prompt;

class ToolbarJobsInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, ToolbarJobsInner.prototype, __filename);
  }

  render() {
    let jobCount = 0;
    let totalCount = 0;
    let totalDoneCount = 0;
    let totalSize = 0;
    let totalDoneSize = 0;

    for (const pid of jobService.statefulPids) {
      const job = jobService.jobs[pid];

      totalCount += job.totalCount;
      totalDoneCount += job.totalDoneCount;
      totalSize += job.totalSize;
      totalDoneSize += job.totalDoneSize;

      jobCount++;
    }

    const progress = [
      `${totalDoneCount} / ${totalCount}`,
      `${formatSize(totalDoneSize)} / ${formatSize(totalSize)}`,
    ].join("\n");

    const tooltip = jobCount > 0 ? progress : "Cp/mv/rm progress displays here";

    return h(
      MenuButton,
      {
        can_focus: false,
        has_frame: false,
        popover: refService.get("jobs"),
        ref: refService.set("toolbarJobs"),
        tooltip_text: tooltip,
      },
      h(Label, {
        label:
          jobCount > 0
            ? Math.round((totalDoneSize / totalSize) * 100 || 0) + "%"
            : "File",
      }),
    );
  }
}
const ToolbarJobs = observer(ToolbarJobsInner);

class ToolbarInner extends Component {
  /** @param {IProps} props */
  constructor(props) {
    super(props);
    autoBind(this, ToolbarInner.prototype, __filename);
  }

  render() {
    return h(Box, [
      ...toolbar.map((item) => {
        if (typeof item === "string") {
          return h(Separator, { key: item, orientation: Orientation.VERTICAL });
        }
        if (item.id === "toggleGrid") {
          return h(
            ToggleButton,
            {
              can_focus: false,
              has_frame: false,
              key: item.id,
              pressedCallback: directoryService[item.id],
              tooltip_text: directoryService.isGrid ? "Table" : "Grid",
            },
            [
              h(Image, {
                icon_name:
                  (directoryService.isGrid
                    ? "format-justify-left"
                    : "format-justify-fill") + "-symbolic",
                icon_size: IconSize.SMALL_TOOLBAR,
              }),
            ],
          );
        }
        return h(
          ToggleButton,
          {
            active:
              item.id === "showHidSys" && directoryService.shouldShowHidSys,
            can_focus: false,
            has_frame: false,
            key: item.icon,
            pressedCallback: item.id ? directoryService[item.id] : null,
            tooltip_text: item.label,
          },
          [
            h(Image, {
              icon_name: item.icon + "-symbolic",
              icon_size: IconSize.SMALL_TOOLBAR,
            }),
          ],
        );
      }),
      h(Box, { hexpand: true, key: "jobs-" }),
      h(ToolbarJobs, { key: "jobs" }),
    ]);
  }
}
const Toolbar = observer(ToolbarInner);

exports.render = () => {
  return h(Box, { orientation: Orientation.VERTICAL }, [
    // FIXME: MenuBar.
    h(Toolbar),
    h(Separator),
    h(
      Box,
      { homogeneous: true, orientation: Orientation.HORIZONTAL, spacing: 1 },
      [0, 1].map((panelId) => h(Panel, { id: panelId, key: panelId })),
    ),
    h(Prompt),
    h(
      Box,
      { expand: false },
      actions.reduce(
        (prev, action, i) =>
          prev.concat([
            h(ActionBarItem, { action, key: action.id }),
            i !== actions.length - 1 &&
              h(Separator, {
                key: action.id + "+",
                orientation: Orientation.VERTICAL,
              }),
          ]),
        /** @type {any[]} */ ([]),
      ),
    ),
    // FIXME: CtxMenu.
    h(Jobs),
  ]);
};
