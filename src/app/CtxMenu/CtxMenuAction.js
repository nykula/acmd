const { Box, Image, Label, MenuItem } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { directoryService } = require("../Directory/DirectoryService");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");

/**
 * @typedef IProps
 * @property {string} icon
 * @property {number} iconSize
 * @property {string} id
 * @property {string} label
 *
 * @extends Component<IProps>
 */
class CtxMenuAction extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, CtxMenuAction.prototype, __filename);
  }

  /**
   * @param {MenuItem} menuItem
   */
  ref(menuItem) {
    if (menuItem) {
      menuItem.connect("activate", directoryService[this.props.id]);
    }
  }

  render() {
    return h(MenuItem, { ref: this.ref }, [
      h(Box, [
        h(Image, {
          icon_name: this.props.icon + "-symbolic",
          pixel_size: this.props.iconSize,
        }),
        h(Label, { label: this.props.label }),
      ]),
    ]);
  }
}

exports.default = observer(CtxMenuAction);
