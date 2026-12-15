const { Box } = imports.gi.Gtk;
const { observer } = require("inferno-mobx");
const { h } = require("../Gjs/GtkInferno");
const PlacesEntry = require("./PlacesEntry").default;
const { placeService } = require("./PlaceService");

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @param {IProps} props
 */
function Places(props) {
  return (
    h(Box, placeService.places.map(place => (
      h(PlacesEntry, {
        panelId: props.panelId,
        place,
      })
    )))
  );
}

exports.default = observer(Places);
