const { MenuItem } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { directoryService } = require("../Directory/DirectoryService");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");

/**
 * @typedef IProps
 * @property {{ id: string, label: string }} action
 *
 * @extends Component<IProps>
 */
class MenuBarAction extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, MenuBarAction.prototype, __filename);
  }

  /**
   * @param {MenuItem | null} menuItem
   */
  ref(menuItem) {
    if (menuItem) {
      menuItem.connect("activate", directoryService[this.props.action.id]);
    }
  }

  render() {
    return (
      h(MenuItem, {
        label: this.props.action.label,
        ref: this.ref,
      })
    );
  }
}

exports.default = observer(MenuBarAction);
