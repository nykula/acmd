const { Button, StateFlags } = require("gi://Gtk");
const { Component } = require("inferno");

const { autoBind } = require("./autoBind");
const { h } = require("./GtkInferno");
const { MouseEvent } = require("./MouseEvent");

/**
 * @typedef ToggleButtonProps
 * @property {boolean} active
 * @property {any?} [dropCallback]
 * @property {any?} [menuCallback]
 * @property {any?} [pressedCallback]
 *
 * @extends Component<ToggleButtonProps>
 */
class ToggleButton extends Component {
  /**
   * @param {Partial<Button> & ToggleButtonProps} props
   */
  constructor(props) {
    super(props);

    /**
     * @type {Button | undefined}
     */
    this.button = undefined;

    autoBind(this, ToggleButton.prototype, __filename);
  }

  /** @override */
  componentDidUpdate() {
    this.resetActive();
  }

  /**
   * @param {Button | null} button
   */
  ref(button) {
    if (!button) {
      return;
    }

    this.button = button;
    this.resetActive();

    if (this.props.dropCallback) {
      // FIXME GTK4 Drag-and-drop.
    }

    if (this.props.menuCallback) {
      MouseEvent.connectMenu(this.button, this.props.menuCallback);
    }

    if (this.props.pressedCallback) {
      this.button.connect("clicked", this.props.pressedCallback);
    }
  }

  /** @override */
  render() {
    return h(Button, { ...this.props, ref: this.ref });
  }

  resetActive() {
    if (this.button && this.props.active) {
      this.button.set_state_flags(StateFlags.CHECKED, false);
    } else if (this.button) {
      this.button.unset_state_flags(StateFlags.CHECKED);
    }
  }
}
exports.ToggleButton = ToggleButton;
