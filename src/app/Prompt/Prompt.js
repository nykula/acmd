const { Box, Entry, Label } = imports.gi.Gtk;
const { EllipsizeMode } = imports.gi.Pango;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const nullthrows = require("nullthrows").default;
const { directoryService } = require("../Directory/DirectoryService");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("../Panel/PanelService");
const { uriService } = require("../Uri/UriService");

class Prompt extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, Prompt.prototype, __filename);
  }

  /**
   * @param {{ text: string | null }} entry
   */
  handleActivate(entry) {
    if (entry.text) {
      directoryService.exec(entry.text);
    }
  }

  /**
   * @param {Entry | null} entry
   */
  ref(entry) {
    if (entry) {
      entry.connect("activate", this.handleActivate);
    }
  }

  render() {
    const { location } = panelService.getActiveTab();
    const label = uriService.unescape(location) + "$";

    return h(Box, { expand: false }, [
      h(Box, { border_width: 4 }),
      h(Label, {
        ellipsize: EllipsizeMode.MIDDLE,
        label,
      }),
      h(Box, { border_width: 4 }),
      h(Entry, { hexpand: true, ref: this.ref }),
    ]);
  }
}

exports.default = observer(Prompt);
