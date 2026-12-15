const Gtk = imports.gi.Gtk;
const { Window } = Gtk;
const nullthrows = require("nullthrows");
const { autoBind } = require("../Gjs/autoBind");
const { panelService } = require("../Panel/PanelService");
const { placeService } = require("../Place/PlaceService");
const { tabService } = require("../Tab/TabService");

class WindowService {
  constructor(props) {
    this.Gtk = Gtk;
    /** @type {Window | undefined} */
    this.win = undefined;

    autoBind(this, WindowService.prototype, __filename);
  }

  exit() {
    const window = /** @type {Window} */ (this.win);
    window.destroy();
  }

  issue() {
    const time = Math.floor(Date.now() / 1000);
    this.Gtk.show_uri(
      null,
      "https://github.com/makepost/acme-commander/issues",
      time,
    );
  }

  refresh() {
    panelService.refresh();
    placeService.refresh();
  }

  showHidSys() {
    tabService.showHidSys = !tabService.showHidSys;
  }
}

exports.windowService = new WindowService();
