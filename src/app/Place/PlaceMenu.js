const { Menu, MenuItem } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const nullthrows = require("nullthrows").default;
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { directoryService } = require("../Directory/DirectoryService");
const { placeService } = require("./PlaceService");

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class PlaceMenu extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, PlaceMenu.prototype, __filename);
  }

  isActive() {
    return directoryService.getActivePlace(this.props.panelId) === placeService.selected;
  }

  /**
   * @param {Menu | null} menu
   */
  ref(menu) {
    placeService.menus[this.props.panelId] = menu;
  }

  /**
   * @param {MenuItem | null} item
   */
  refMount(item) {
    if (!item) {
      return;
    }

    item.connect("activate", () => {
      const { uuid } = nullthrows(placeService.selected);
      placeService.mountUuid(nullthrows(uuid), directoryService.refresh);
    });
  }

  /**
   * @param {MenuItem | null} item
   */
  refOpen(item) {
    if (!item) {
      return;
    }

    item.connect("activate", () => {
      directoryService.openPlace(this.props.panelId, nullthrows(placeService.selected));
    });
  }

  /**
   * @param {MenuItem | null} item
   */
  refUnmount(item) {
    if (!item) {
      return;
    }

    item.connect("activate", () => {
      const { rootUri } = nullthrows(placeService.selected);
      placeService.unmount(nullthrows(rootUri), directoryService.refresh);
    });
  }

  render() {
    const { selected } = nullthrows(this.props.placeService);

    return (
      h("stub-box", [
        h(Menu, { ref: this.ref }, [
          h(MenuItem, {
            key: "Open",
            label: "Open",
            ref: this.refOpen,
          }),

          (selected && !selected.rootUri && selected.uuid) ? (
            h(MenuItem, {
              key: "Mount",
              label: "Mount",
              ref: this.refMount,
            })
          ) : null,

          (selected && selected.canUnmount && !this.isActive()) ? (
            h(MenuItem, {
              key: "Unmount",
              label: "Unmount",
              ref: this.refUnmount,
            })
           ) : null,
        ]),
      ])
    );
  }
}

exports.default = observer(PlaceMenu);
