const { Box, IconSize, Image, Orientation, Separator } = imports.gi.Gtk;
const { h } = require("./Gjs/GtkInferno");
const ActionBarItem = require("../Action/ActionBarItem").default;
const { actionService } = require("./Action/ActionService");
const Jobs = require("./Job/Jobs").default;
const ToolbarJobs = require("./Job/ToolbarJobs").default;
const Panel = require("./Panel/Panel").default;
const Places = require("./Place/Places").default;
const Prompt = require("./Prompt/Prompt").default;
const { tabService } = require("./Tab/TabService");
const ToggleButton = require("../ToggleButton/ToggleButton").default;

const toolbar = [
  { icon: "view-refresh", id: "windowService.refresh", label: "Refresh" },
  { icon: "format-justify-left", id: "tabService.toggleGrid", label: "Grid" },
  "history",
  { icon: "go-previous", id: "panelService.back", label: "Back" },
  { icon: "go-next", id: "panelService.forward", label: "Forward" },
  "misc",
  { icon: "go-jump", id: "panelService.ls", label: "Go to URI" },
  { icon: "document-new", id: "directoryService.touch", label: "Create file" },
  { icon: "utilities-terminal", id: "directoryService.terminal", label: "Terminal" },
  { icon: "dialog-warning", id: "windowService.showHidSys", label: "Hidden files" },
];

const actions = [
  { id: "cursorService.view", label: "View", shortcut: "F3" },
  { id: "cursorService.edit", label: "Edit", shortcut: "F4" },
  { id: "oppositeService.cp", label: "Copy", shortcut: "F5" },
  { id: "oppositeService.mv", label: "Move", shortcut: "F6" },
  { id: "directoryService.mkdir", label: "NewFolder", shortcut: "F7" },
  { id: "selectService.rm", label: "Delete", shortcut: "F8" },
  { id: "windowService.exit", label: "Exit", shortcut: "Alt+F4" },
];

exports.render = () => {
  return (
    h(Box, { orientation: Orientation.VERTICAL }, [
      // FIXME: MenuBar.
      h(Box, [
        ...toolbar.map(item => {
          if (typeof item === "string") {
            return h(Separator, { key: item, orientation: Orientation.VERTICAL });
          }
          if (item.id === "tabService.toggleGrid") {
            return (
              h(ToggleButton, {
                can_focus: false,
                has_frame: false,
                key: item.id,
                pressedCallback: actionService.get(item.id).handler,
                tooltip_text: tabService.isGrid ? "Table" : "Grid",
              }, [
                h(Image, {
                  icon_name:
                    (tabService.isGrid
                      ? "format-justify-left"
                      : "format-justify-fill") + "-symbolic",
                  icon_size: IconSize.SMALL_TOOLBAR,
                }),
              ])
            );
          }
          return (
            h(ToggleButton, {
              active: item.id === "windowService.showHidSys" && tabService.showHidSys,
              can_focus: false,
              has_frame: false,
              key: item.icon,
              pressedCallback: item.id ? actionService.get(item.id).handler : null,
              tooltip_text: item.label,
            }, [
              h(Image, {
                icon_name: item.icon + "-symbolic",
                icon_size: IconSize.SMALL_TOOLBAR,
              }),
            ])
          );
        }),
        h(Box, { hexpand: true, key: "jobs-" }),
        h(ToolbarJobs, { key: "jobs" }),
      ]),
      h(Separator),
      h(Box, { homogeneous: true, orientation: Orientation.HORIZONTAL }, [
        h(Places, { panelId: 0 }),
        h(Places, { panelId: 1 }),
      ]),
      h(Separator),
      h(Box, { homogeneous: true, orientation: Orientation.HORIZONTAL, spacing: 1 }, [0, 1].map(panelId => h(Panel, {
        id: panelId,
        key: panelId,
      }))),
      h(Prompt),
      h(Box, { expand: false }, actions.reduce((prev, action, i) => prev.concat([
        h(ActionBarItem, {
          action,
          key: action.id,
        }),
        i !== actions.length - 1 && h(Separator, { key: action.id + "+", orientation: Orientation.VERTICAL }),
      ]), /** @type {any[]} */ ([]))),
      // FIXME: CtxMenu.
      h(Jobs),
    ])
  );
};
