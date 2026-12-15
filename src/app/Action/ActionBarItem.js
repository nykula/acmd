const { Button } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const ActionBarRm = require("./ActionBarRm").default;
const { actionService } = require("./ActionService");

/**
 * @typedef IProps
 * @property {{ id: string, label: string, shortcut: string }} action
 *
 * @extends Component<IProps>
 */
class ActionBarItem extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, ActionBarItem.prototype, __filename);
  }

  /**
   * @param {Button | null} button
   */
  ref(button) {
    if (button) {
      button.connect("clicked", actionService.get(this.props.action.id).handler);
    }
  }

  render() {
    const { id, label, shortcut } = this.props.action;

    if (id === "selectService.rm") {
      return h(ActionBarRm, { label: shortcut + " " + label });
    }

    return (
      h(Button, {
        can_focus: false,
        has_frame: false,
        hexpand: true,
        label: shortcut + " " + label,
        ref: this.ref,
      })
    );
  }
}

exports.default = observer(ActionBarItem);
