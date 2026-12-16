const { DragAction, Gravity } = imports.gi.Gdk;
const { Box, Button, IconSize, Image, Label } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const nullthrows = require("nullthrows").default;
const { Place } = require("../schema");
const { GioIcon } = require("../Gio/GioIcon");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { jobService } = require("../Job/JobService");
const { directoryService } = require("../Directory/DirectoryService");
const ToggleButton = require("../ToggleButton/ToggleButton").default;
const { placeService } = require("./PlaceService");

/**
 * @typedef IProps
 * @property {number} panelId
 * @property {Place} place
 *
 * @extends Component<IProps>
 */
class PlacesEntry extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, PlacesEntry.prototype, __filename);
  }

  /**
   * @param {{ action: number, uris: string[] }} ev
   */
  handleDrop(ev) {
    jobService.run({
      destUri: nullthrows(this.props.place.rootUri),
      type: ev.action === DragAction.MOVE ? "mv" : "cp",
      uris: ev.uris,
    }, directoryService.refresh);
  }

  /**
   * @param {Button} button
   */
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
    return directoryService.getActivePlace(this.props.panelId) === this.props.place;
  }

  render() {
    const { icon, iconType, name } = this.props.place;

    return h(ToggleButton, {
      active: this.isActive(),
      can_focus: false,
      dropCallback: this.handleDrop,
      has_frame: false,
      menuCallback: this.handleMenu,
      pressedCallback: this.handlePressed,
      tooltip_text: placeService.status(this.props.place),
    }, [
        h(Box, { spacing: 4 }, [
          h(Image, {
            gicon: GioIcon.get({ icon: icon, iconType: iconType }),
            icon_size: IconSize.SMALL_TOOLBAR,
          }),
          h(Label, { label: placeService.shortNames[name] }),
        ]),
      ]);
  }
}

exports.default = observer(PlacesEntry);
