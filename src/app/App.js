const { Box, Separator, Orientation } = imports.gi.Gtk;
const { ActionBar } = require("./Action/ActionBar");
const { h } = require("./Gjs/GtkInferno");
const Jobs = require("./Job/Jobs").default;
const Panel = require("./Panel/Panel").default;
const Places = require("./Place/Places").default;
const Prompt = require("./Prompt/Prompt").default;
const Toolbar = require("./Toolbar/Toolbar").default;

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
      h(ActionBar),
      // FIXME: CtxMenu.
      h(Jobs),
    ])
  );
};
