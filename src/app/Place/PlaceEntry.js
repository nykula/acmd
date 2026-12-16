const { DragAction, Gravity } = imports.gi.Gdk;
const {
  Box,
  Button,
  IconSize,
  Image,
  Label,
} = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const nullthrows = require("nullthrows").default;
const { Place } = require("../schema");
const { Drag } = require("../Drag/Drag");
const { GioIcon } = require("../Gio/GioIcon");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { jobService } = require("../Job/JobService");
const { MouseEvent } = require("../Mouse/MouseEvent");
const { directoryService } = require("../Directory/DirectoryService");
const { placeService } = require("../Place/PlaceService");

/**
 * @typedef IProps
 * @property {number} panelId
 * @property {Place} place
 *
 * @extends Component<IProps>
 */
class PlaceEntry extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, PlaceEntry.prototype, __filename);

    /**
     * @type {Button | null}
     */
    this.button = null;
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

  handleMenu() {
    const menu = nullthrows(placeService.menus[this.props.panelId]);
    placeService.select(this.props.place);
    menu.popup_at_widget(
      nullthrows(this.button),
      Gravity.CENTER,
      Gravity.STATIC,
      null,
    );
  }

  /**
   * @param {Button | null} button
   */
  ref(button) {
    if (!button) {
      return;
    }

    this.button = button;

    button.connect("clicked", () => {
      directoryService.openPlace(this.props.panelId, this.props.place);
      nullthrows(placeService.popovers[this.props.panelId]).hide();
    });

    new Drag(button).onDrop(this.handleDrop);

    MouseEvent.connectMenu(button, this.handleMenu);

    // FIXME: No popup-menu in GTK4.
    return;
    button.connect("popup-menu", this.handleMenu);
  }

  render() {
    const { place } = this.props;

    return (
      h(Button, {
        has_frame: false,
        ref: this.ref,
        tooltip_text: placeService.status(place),
      }, [
        h(Box, { spacing: 4 }, [
          h(Image, {
            gicon: GioIcon.get(place),
            icon_size: IconSize.SMALL_TOOLBAR,
          }),

          h(Label, { label: place.name }),
        ]),
      ])
    );
  }
}

exports.default = observer(PlaceEntry);
