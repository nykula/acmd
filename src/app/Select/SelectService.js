const { Event, Gravity, Rectangle } = imports.gi.Gdk;
const { action, decorate, observable } = require("mobx");
const nullthrows = require("nullthrows").default;
const { FileHandler } = require("../../domain/File/FileHandler");
const { clipboardService } = require("../Clipboard/ClipboardService");
const { cursorService } = require("../Cursor/CursorService");
const { dialogService } = require("../Dialog/DialogService");
const { autoBind } = require("../Gjs/autoBind");
const { jobService } = require("../Job/JobService");
const { panelService } = require("../Panel/PanelService");
const { refService } = require("../Ref/RefService");
const { tabService } = require("../Tab/TabService");
const { uriService } = require("../Uri/UriService");

/**
 * Selected files in active tab, or the cursor file as fallback.
 */
class SelectService {
  constructor() {
    /**
     * @type {FileHandler[]}
     */
    this.handlers = [];

    autoBind(this, SelectService.prototype, __filename);
  }

  /**
   * Stores URIs in clipboard, for another app to copy.
   */
  copy() {
    clipboardService.copy(this.getUris());
  }

  /**
   * Stores URIs in clipboard, for another app to move.
   */
  cut() {
    clipboardService.cut(this.getUris());
  }

  /**
   * Deselects all files.
   */
  deselectAll() {
    tabService.deselectAll(panelService.getActiveTabId());
  }

  /**
   * Deselects files, prompting for name pattern.
   */
  deselectGlob() {
    dialogService.prompt("Pattern:", "", pattern => {
      if (pattern) {
        tabService.deselectGlob({
          id: panelService.getActiveTabId(),
          pattern,
        });
      }
    });
  }

  /**
   * Joins URIs in a single string, for display in a dialog.
   */
  formatUris() {
    const uris = this.getUris().map(uriService.unescape);

    return uris.length > 1 ? "\n" + uris.join("\n") + "\n" : uris[0] + " ";
  }

  /**
   * Returns file objects.
   */
  getFiles() {
    const activeTabId = panelService.getActiveTabId();
    const { cursor, selected } = tabService.entities[activeTabId];
    let files = tabService.getVisibleFiles(activeTabId);

    if (selected.length) {
      files = selected.map(index => files[index]);
    } else if (files.length > cursor) {
      files = [files[cursor]];
    }

    files = files.filter(x => x.name !== "..");

    return files;
  }

  /**
   * Returns URIs.
   */
  getUris() {
    return this.getFiles().map(x => x.uri);
  }

  /**
   * Deselects selected files, and selects non-selected files.
   */
  invert() {
    tabService.invert(panelService.getActiveTabId());
  }

  /**
   * @param {{ keyEvent?: Event, mouseEvent?: Event, rect?: Rectangle, win?: Window }} props
   */
  menu(props) {
    const { keyEvent, mouseEvent, rect, win } = props;
    const uri = this.getUris()[0];

    cursorService.getHandlers(uri, (error, result) => {
      if (!result) {
        dialogService.alert(String(error));
        return;
      }

      const { contentType, handlers } = result;

      if (!handlers.length) {
        dialogService.alert("No handlers registered for " + contentType + ".");
        return;
      }

      this.setHandlers(handlers);
      const menu = refService.get("ctxMenu");

      if (mouseEvent) {
        menu.popup_at_pointer(mouseEvent);
      } else {
        const rectAnchor = Gravity.SOUTH_EAST;
        const menuAnchor = Gravity.STATIC;
        menu.popup_at_rect(win, rect, rectAnchor, menuAnchor, keyEvent);
      }
    });
  }

  /**
   * Removes files, prompting for confirmation.
   */
  rm() {
    const uris = this.getUris();

    if (!uris.length) {
      dialogService.alert("Select a file.");
      return;
    }

    const urisStr = this.formatUris();

    dialogService.confirm("Are you sure you want to remove " + urisStr + "?", response => {
      if (!response) {
        return;
      }

      jobService.run(
        {
          destUri: "",
          type: "rm",
          uris,
        },
        panelService.refresh,
      );
    });
  }

  /**
   * Selects all files.
   */
  selectAll() {
    tabService.selectAll(panelService.getActiveTabId());
  }

  /**
   * In each panel, selects files not having an equivalent in the
   * opposite panel.
   */
  selectDiff() {
    tabService.selectDiff(panelService.entities[0].activeTabId, panelService.entities[1].activeTabId);
  }

  /**
   * Selects files, prompting for name pattern.
   */
  selectGlob() {
    dialogService.prompt("Pattern:", "", pattern => {
      if (pattern) {
        tabService.selectGlob({
          id: panelService.getActiveTabId(),
          pattern,
        });
      }
    });
  }

  /**
   * @param {FileHandler[]} handlers
   */
  setHandlers(handlers) {
    this.handlers = handlers;
  }
}

decorate(SelectService, {
  handlers: observable,
  setHandlers: action,
});

exports.selectService = new SelectService();
