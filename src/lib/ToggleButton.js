const { Button, StateFlags } = imports.gi.Gtk;
const { Component } = require("inferno");
const { assign } = require("lodash");

const { autoBind } = require("./autoBind");
const { Drag } = require("./Drag");
const { h } = require("./GtkInferno");
const { MouseEvent } = require("./MouseEvent");

/**
 * @typedef IProps
 * @property {boolean} active
 * @property {any?} [dropCallback]
 * @property {any?} [menuCallback]
 * @property {any?} [pressedCallback]
 *
 * @extends Component<IProps>
 */
class ToggleButton extends Component {
  /**
   * @param {Partial<Button> & IProps} props
   */
  constructor(props) {
    super(props);

    /**
     * @type {Button | undefined}
     */
    this.button = undefined;

    autoBind(this, ToggleButton.prototype, __filename);
  }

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
      new Drag(button).onDrop(this.props.dropCallback);
    }

    if (this.props.menuCallback) {
      MouseEvent.connectMenu(this.button, this.props.menuCallback);
    }

    if (this.props.pressedCallback) {
      this.button.connect("clicked", this.props.pressedCallback);
    }
  }

  render() {
    return h(
      Button,
      assign({}, this.props, {
        ref: this.ref,
      }),
    );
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
