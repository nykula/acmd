const { DragAction } = imports.gi.Gdk;
const { Button } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const nullthrows = require("nullthrows").default;
const { Drag } = require("../Drag/Drag");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { jobService } = require("../Job/JobService");
const { panelService } = require("../Panel/PanelService");
const { selectService } = require("../Select/SelectService");

/**
 * @typedef IProps
 * @property {string} label
 *
 * @extends Component<IProps>
 */
class ActionBarRm extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, ActionBarRm.prototype, __filename);
  }

  /**
   * @param {{ uris: string[] }} ev
   */
  handleDrop(ev) {
    jobService.run({
      destUri: "",
      type: "rm",
      uris: ev.uris,
    }, panelService.refresh);
  }

  handlePressed() {
    selectService.rm();
  }

  /**
   * @param {Button | null} node
   */
  ref(node) {
    if (!node) {
      return;
    }

    new Drag(node, { action: DragAction.MOVE }).onDrop(this.handleDrop);
    node.connect("clicked", this.handlePressed);
  }

  render() {
    return (
      h(Button, {
        can_focus: false,
        hexpand: true,
        has_frame: false,
        label: this.props.label,
        ref: this.ref,
      })
    );
  }
}

exports.default = observer(ActionBarRm);
