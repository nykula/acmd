const { Box, Orientation, Popover, Separator } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("../Panel/PanelService");
const PlaceEntry = require("./PlaceEntry").default;
const { placeService } = require("./PlaceService");

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class PlacePopover extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, PlacePopover.prototype, __filename);
  }

  /**
   * @param {Popover | null} popover
   */
  ref(popover) {
    if (!popover) {
      return;
    }

    // FIXME: No set_relative_to in GTK4 Popover.
    // popover.set_relative_to(placeService.toggles[this.props.panelId]);
    placeService.popovers[this.props.panelId] = popover;

    popover.connect("show", () => {
      const place = panelService.getActivePlace(this.props.panelId);
      const index = placeService.places.indexOf(place);

      const box = /** @type {Box} */ (popover.get_children()[0]);
      box.get_children()[index].grab_focus();
    });
  }

  render() {
    let children = placeService.places.map(place =>
      h(PlaceEntry, {
        panelId: this.props.panelId,
        place,
      }),
    );

    const more = placeService.specials.concat(placeService.trash || []).map(place =>
      h(PlaceEntry, {
        panelId: this.props.panelId,
        place,
      }),
    );

    if (more.length) {
      children = children.concat(h(Separator)).concat(more);
    }

    return (
      h("stub-box", [
        h(Popover, { ref: this.ref }, [
          h(Box, { orientation: Orientation.VERTICAL }, children),
        ]),
      ])
    );
  }
}

exports.default = observer(PlacePopover);
