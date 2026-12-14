const { Box, Orientation, PolicyType, ScrolledWindow, Separator } = imports.gi.Gtk;
const Directory = require("../Directory/Directory").default;
const { h } = require("../Gjs/GtkInferno");
const Location = require("../Location/Location").default;
const Place = require("../Place/Place").default;
const PlaceMenu = require("../Place/PlaceMenu").default;
const Stats = require("../Stats/Stats").default;
const TabList = require("../Tab/TabList").default;

exports.default = Panel;
/**
 * @param {{ id: number }} props
 */
function Panel(props) {
  const panelId = props.id;

  return (
    h(Box, { orientation: Orientation.VERTICAL }, [
      h(Place, {
        key: "PLACE",
        panelId,
      }),
      // FIXME: PlaceMenu: no MenuItem in GTK4.
      h(TabList, {
        key: "TAB_LIST",
        panelId,
      }),
      h(Separator),
      h(Location, {
        key: "LOCATION",
        panelId,
      }),
      h(Separator),
      h(ScrolledWindow, {
        hscrollbar_policy: PolicyType.NEVER,
        key: "DIRECTORY",
        vexpand: true,
      }, [
        h(Directory, { panelId }),
      ]),
      h(Stats, {
        key: "STATS",
        panelId,
      }),
    ])
  );
}
