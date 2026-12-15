const { noop } = require("lodash");
const { clipboardService } = require("../Clipboard/ClipboardService");
const { cursorService } = require("../Cursor/CursorService");
const { dialogService } = require("../Dialog/DialogService");
const { directoryService } = require("../Directory/DirectoryService");
const { gioService } = require("../Gio/GioService");
const { autoBind } = require("../Gjs/autoBind");
const { jobService } = require("../Job/JobService");
const { oppositeService } = require("../Opposite/OppositeService");
const { panelService } = require("../Panel/PanelService");
const { placeService } = require("../Place/PlaceService");
const { refService } = require("../Ref/RefService");
const { selectService } = require("../Select/SelectService");
const { tabService } = require("../Tab/TabService");
const { uriService } = require("../Uri/UriService");
const { windowService } = require("../Window/WindowService");

class ActionService {
  /**
   * @typedef Action
   * @property {Function} handler
   * @property {string} id
   *
   * @param {{ [key: string]: any }} props
   */
  constructor(props) {
    /**
     * @private
     * @type {Map<string, Action>}
     */
    this.actions = new Map();

    this.print = print;

    /**
     * @private
     */
    this.props = props;

    autoBind(this, ActionService.prototype, __filename);
  }

  /**
   * @param {string} id
   */
  get(id) {
    if (!this.actions.has(id)) {
      const [service, key] = id.split(".");

      const callback =
        this.props[service] && this.props[service][key]
          ? this.props[service][key]
          : noop;

      if (callback === noop) {
        this.print(`Action: Callback ${service}.${key} not found`);
      }

      this.actions.set(id, {
        handler: () => {
          callback();
        },
        id,
      });
    }

    return /** @type {Action} */ (this.actions.get(id));
  }
}

exports.actionService = new ActionService({
  clipboardService,
  cursorService,
  dialogService,
  directoryService,
  gioService,
  jobService,
  oppositeService,
  panelService,
  placeService,
  refService,
  selectService,
  tabService,
  uriService,
  windowService,
});
