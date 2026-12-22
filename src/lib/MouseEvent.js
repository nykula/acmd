const { BUTTON_SECONDARY } = require("gi://Gdk");
const { Button, EventSequenceState, GestureClick } = require("gi://Gtk");

class MouseEvent {
  /**
   * @param {Button} button
   * @param {() => void} callback
   */
  static connectMenu(button, callback) {
    const gesture = new GestureClick();
    gesture.set_button(BUTTON_SECONDARY);

    gesture.connect("pressed", () => {
      gesture.set_state(EventSequenceState.CLAIMED);
      callback();
    });
    button.add_controller(gesture);
  }
}
exports.MouseEvent = MouseEvent;
