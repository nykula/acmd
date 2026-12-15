const { Box, Label } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { computed, decorate } = require("mobx");
const { File } = require("../../domain/File/File");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { panelService } = require("../Panel/PanelService");
const formatSize = require("../Size/formatSize").default;
const { tabService } = require("../Tab/TabService");

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class Stats extends Component {
  get data() {
    const { panelId } = this.props;
    const tabId = panelService.getActiveTabId(panelId);
    const files = tabService.getVisibleFiles(tabId);
    const { selected } = tabService.entities[tabId];

    return {
      selectedCount: selected.length,
      selectedSize: TotalSize(selected.map(index => files[index])),
      totalCount: files.length,
      totalSize: TotalSize(files),
    };
  }

  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);

    autoBind(this, Stats.prototype, __filename);
  }

  render() {
    const { selectedCount, selectedSize, totalCount, totalSize } = this.data;

    return (
      h(Box, { border_width: 4 }, [
        h(Label, {
          label: formatSize(selectedSize) + " / " + formatSize(totalSize) +
            " in " + selectedCount + " / " + totalCount + " file(s)",
        }),
      ])
    );
  }
}

decorate(Stats, {
  data: computed,
});

exports.default = observer(Stats);

exports.TotalSize = TotalSize;
/**
 * @param {File[]} files
 */
function TotalSize(files) {
  return files.map(x => x.size).reduce((prev, x) => prev + x, 0);
}
