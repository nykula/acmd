const { Box } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { directoryService } = require("../Directory/DirectoryService");
const TabListItem = require("./TabListItem").default;

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class TabList extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, TabList.prototype, __filename);
  }

  render() {
    const { activeTabId, tabIds } = directoryService.panels[this.props.panelId];

    return tabIds.length === 1 ? h(Box) : (
      h(Box, tabIds.map(id => (
        h(TabListItem, {
          active: activeTabId === id,
          id: id,
          key: id,
          panelId: this.props.panelId,
        })),
      ))
    );
  }
}

exports.default = observer(TabList);
