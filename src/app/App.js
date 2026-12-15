const { Box, Orientation, Separator } = imports.gi.Gtk;
const { h } = require("./Gjs/GtkInferno");
const ActionBarItem = require("../Action/ActionBarItem").default;
const Jobs = require("./Job/Jobs").default;
const Panel = require("./Panel/Panel").default;
const Places = require("./Place/Places").default;
const Prompt = require("./Prompt/Prompt").default;
const Toolbar = require("./Toolbar/Toolbar").default;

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
      h(Toolbar),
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
