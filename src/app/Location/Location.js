const { Box, GestureClick, Label, StateFlags } = imports.gi.Gtk;
const { EllipsizeMode } = imports.gi.Pango;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const {
  action,
  autorun,
  decorate,
  extendObservable,
  observable,
} = require("mobx");
const nullthrows = require("nullthrows").default;
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("../Panel/PanelService");
const { uriService } = require("../Uri/UriService");

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class Location extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);

    autoBind(this, Location.prototype, __filename);

    extendObservable(
      this,
      { box: null },
      { box: observable.ref },
    );

    /** @type {Box | null} */
    this.box = null;

    this.unsubscribeSelection = autorun(this.updateSelection);
  }

  componentWillUnmount() {
    this.unsubscribeSelection();
  }

  isActive() {
    return panelService.activeId === this.props.panelId;
  }

  /**
   * @param {Box | null} box
   */
  ref(box) {
    this.box = box;

    if (box) {
      const gesture = new GestureClick();
      gesture.connect("pressed", () => {
        panelService.setActive(this.props.panelId);
      });
      box.add_controller(gesture);
    }
  }

  updateSelection() {
    if (!this.box) {
      return;
    }

    if (this.isActive()) {
      this.box.set_state_flags(StateFlags.SELECTED, false);
    } else {
      this.box.unset_state_flags(StateFlags.SELECTED);
    }
  }

  render() {
    const { location } = panelService.getActiveTab(this.props.panelId);
    const label = uriService.unescape(location).replace(/\/?$/, "/*");

    return h(Box, { ref: this.ref }, [
      h(Box, { border_width: 3 }, [
        h(Box, { border_width: 2 }),
        h(Label, {
          ellipsize: EllipsizeMode.MIDDLE,
          label: label,
        }),
      ]),
    ]);
  }
}

decorate(Location, {
  ref: action,
});

exports.default = observer(Location);
