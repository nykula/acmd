const { Gravity } = imports.gi.Gdk;
const { Box, Button, IconSize, Image, Label } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const nullthrows = require("nullthrows").default;
const { Drag } = require("../Drag/Drag");
const { GioIcon } = require("../Gio/GioIcon");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { MouseEvent } = require("../Mouse/MouseEvent");
const { panelService } = require("../Panel/PanelService");
const { placeService } = require("./PlaceService");

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class PlaceToggle extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, PlaceToggle.prototype, __filename);
  }

  show() {
    nullthrows(placeService.popovers[this.props.panelId]).show();
  }

  /**
   * @param {Button | null} button
   */
  ref(button) {
    if (!button) {
      return;
    }

    placeService.toggles[this.props.panelId] = button;
    button.connect("clicked", this.show);
    new Drag(button).onEnter(this.show);

    MouseEvent.connectMenu(button, () => {
      placeService.select(panelService.getActivePlace(this.props.panelId));
      nullthrows(placeService.menus[this.props.panelId]).popup_at_widget(
        button,
        Gravity.CENTER,
        Gravity.STATIC,
        null,
      );
    });
  }

  render() {
    const activePlace = panelService.getActivePlace(this.props.panelId);

    return (
      h(Button, {
        can_focus: false,
        ref: this.ref,
      }, [
          h(Box, { spacing: 4 }, [
            h(Image, {
              gicon: GioIcon.get(activePlace),
              icon_size: IconSize.SMALL_TOOLBAR,
            }),

            h(Label, { label: placeService.shortNames[activePlace.name] }),

            h(Image, {
              icon_name: "pan-down-symbolic",
              icon_size: IconSize.SMALL_TOOLBAR,
            }),
          ]),
        ])
    );
  }
}

exports.default = observer(PlaceToggle);
