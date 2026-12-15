const { Box, Button, Label, Orientation, Separator } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("../Panel/PanelService");
const PlacePopover = require("./PlacePopover").default;
const { placeService } = require("./PlaceService");
const PlaceToggle = require("./PlaceToggle").default;

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class Place extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, Place.prototype, __filename);
  }

  handleLevelUp() {
    panelService.levelUp(this.props.panelId);
  }

  handleRoot() {
    panelService.root(this.props.panelId);
  }

  /**
   * @param {Button | null} button
   */
  refLevelUp(button) {
    if (button) {
      button.connect("clicked", this.handleLevelUp);
    }
  }

  /**
   * @param {Button | null} button
   */
  refRoot(button) {
    if (button) {
      button.connect("clicked", this.handleRoot);
    }
  }

  render() {
    const activePlace = panelService.getActivePlace(this.props.panelId);

    return (
      h(Box, { expand: false }, [
        h(Box, [
          h(PlaceToggle, { panelId: this.props.panelId }),
          h(PlacePopover, { panelId: this.props.panelId }),
        ]),

        h(Box, { border_width: 4, expand: true }, [
          h(Label, { label: placeService.status(activePlace) }),
        ]),

        h(Separator, { orientation: Orientation.VERTICAL }),

        h(Box, [
          h(Button, {
            can_focus: false,
            has_frame: false,
            ref: this.refRoot,
          }, [
              h(Label, { label: "\\" }),
            ]),

          h(Button, {
            can_focus: false,
            has_frame: false,
            ref: this.refLevelUp,
          }, [
              h(Label, { label: ".." }),
            ]),
        ]),
      ])
    );
  }
}

exports.default = observer(Place);
