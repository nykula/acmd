const { Gravity } = imports.gi.Gdk;
const {
  Box,
  Button,
  GestureClick,
  IconSize,
  Image,
  Label,
  Orientation,
  PolicyType,
  Popover,
  ScrolledWindow,
  Separator,
  StateFlags
} = imports.gi.Gtk;
const { EllipsizeMode } = imports.gi.Pango;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const {
  action,
  autorun,
  computed,
  decorate,
  extendObservable,
  observable
} = require("mobx");
const nullthrows = require("nullthrows").default;
const Directory = require("../Directory/Directory").default;
const { directoryService } = require("../Directory/DirectoryService");
const { Drag } = require("../Drag/Drag");
const { GioIcon } = require("../Gio/GioIcon");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { MouseEvent } = require("../Mouse/MouseEvent");
const PlaceEntry = require("../Place/PlaceEntry").default;
const PlaceMenu = require("../Place/PlaceMenu").default;
const { placeService } = require("../Place/PlaceService");
const formatSize = require("../Size/formatSize").default;
const TabList = require("../Tab/TabList").default;
const { uriService } = require("../Uri/UriService");

/**
 * @typedef IProps
 * @property {number} panelId
 *
 * @extends Component<IProps>
 */
class Panel extends Component {
  get stats() {
    const tabId = directoryService.getActiveTabId(this.props.id);
    const files = directoryService.getVisibleTabFiles(tabId);
    const { selected } = directoryService.tabs[tabId];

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
    autoBind(this, Panel.prototype, __filename);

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

  handleLevelUp() {
    directoryService.levelUp(this.props.id);
  }

  handleRoot() {
    directoryService.root(this.props.id);
  }

  /** @param {Button | null} button */
  refLevelUp(button) {
    if (button) {
      button.connect("clicked", this.handleLevelUp);
    }
  }

  /** @param {Box | null} box */
  refLocation(box) {
    this.box = box;
    if (box) {
      const gesture = new GestureClick();
      gesture.connect("pressed", () => {
        directoryService.setActivePanel(this.props.id);
      });
      box.add_controller(gesture);
    }
  }

  /** @param {Popover | null} popover */
  refPlacePopover(popover) {
    if (popover) {
      // FIXME: No set_relative_to in GTK4 Popover.
      // popover.set_relative_to(placeService.toggles[this.props.id]);
      placeService.popovers[this.props.id] = popover;

      popover.connect("show", () => {
        const place = directoryService.getActivePlace(this.props.id);
        const index = placeService.places.indexOf(place);

        const box = /** @type {Box} */ (popover.get_children()[0]);
        box.get_children()[index].grab_focus();
      });
    }
  }

  /** @param {Button | null} button */
  refPlaceToggle(button) {
    if (button) {
      placeService.toggles[this.props.id] = button;
      button.connect("clicked", this.showPlace);
      new Drag(button).onEnter(this.showPlace);

      MouseEvent.connectMenu(button, () => {
        placeService.select(directoryService.getActivePlace(this.props.id));
        nullthrows(placeService.menus[this.props.id]).popup_at_widget(
          button,
          Gravity.CENTER,
          Gravity.STATIC,
          null,
        );
      });
    }
  }

  /** @param {Button | null} button */
  refRoot(button) {
    if (button) {
      button.connect("clicked", this.handleRoot);
    }
  }

  showPlace() {
    nullthrows(placeService.popovers[this.props.id]).show();
  }

  updateSelection() {
    if (this.box) {
      if (directoryService.activePanelId === this.props.id) {
        this.box.set_state_flags(StateFlags.SELECTED, false);
      } else {
        this.box.unset_state_flags(StateFlags.SELECTED);
      }
    }
  }

  render() {
    const activePlace = directoryService.getActivePlace(this.props.id);
    const { selectedCount, selectedSize, totalCount, totalSize } = this.stats;
    const panelId = this.props.id;

    let placePopoverChildren = placeService.places.map(place =>
      h(PlaceEntry, { panelId, place }),
    );
    const placePopoverMore = placeService.specials.concat(placeService.trash || []).map(place =>
      h(PlaceEntry, { panelId, place }),
    );
    if (placePopoverMore.length) {
      placePopoverChildren = placePopoverChildren.concat(h(Separator)).concat(placePopoverMore);
    }

    const { location } = directoryService.getActiveTab(this.props.id);
    const label = uriService.unescape(location).replace(/\/?$/, "/*");

    return (
      h(Box, { orientation: Orientation.VERTICAL }, [
        h(Box, { expand: false, key: "PLACE" }, [
          h(Box, [
            h(Button, {
              can_focus: false,
              ref: this.refPlaceToggle,
            }, [
              h(Box, { spacing: 4 }, [
                h(Image, {
                  gicon: GioIcon.get(activePlace),
                  icon_size: IconSize.SMALL_TOOLBAR,
                }),
                h(Label, { label: placeService.shortNames[activePlace.name] }),
                h(Image, {
                  icon_name: "pan-down-symbolic",
                  icon_size: IconSize.SMALL_TOOLBAR,
                }),
              ]),
            ]),

            h("stub-box", [
              h(Popover, { ref: this.refPlacePopover }, [
                h(Box, { orientation: Orientation.VERTICAL }, placePopoverChildren),
              ]),
            ]),
          ]),

          h(Box, { border_width: 4, expand: true }, [
            h(Label, { label: placeService.status(activePlace) }),
          ]),

          h(Separator, { orientation: Orientation.VERTICAL }),

          h(Box, [
            h(Button, {
              can_focus: false,
              has_frame: false,
              ref: this.refRoot,
            }, [
              h(Label, { label: "\\" }),
            ]),
            h(Button, {
              can_focus: false,
              has_frame: false,
              ref: this.refLevelUp,
            }, [
              h(Label, { label: ".." }),
            ]),
          ]),
        ]),

        // FIXME: PlaceMenu: no MenuItem in GTK4.
        h(TabList, {
          key: "TAB_LIST",
          panelId,
        }),
        h(Separator),

        h(Box, { key: "LOCATION", ref: this.refLocation }, [
          h(Label, { ellipsize: EllipsizeMode.MIDDLE, label }),
        ]),
        h(Separator),

        h(ScrolledWindow, {
          hscrollbar_policy: PolicyType.NEVER,
          key: "DIRECTORY",
          vexpand: true,
        }, [
          h(Directory, { panelId }),
        ]),
        h(Box, { border_width: 4, key: "STATS" }, [
          h(Label, {
            label: formatSize(selectedSize) + " / " + formatSize(totalSize) +
            " in " + selectedCount + " / " + totalCount + " file(s)",
          }),
        ])
      ])
    );
  }
}

decorate(Panel, {
  refLocation: action,
  stats: computed,
});

exports.default = observer(Panel);

/** @param {File[]} files */
function TotalSize(files) {
  return files.map(x => x.size).reduce((prev, x) => prev + x, 0);
}
