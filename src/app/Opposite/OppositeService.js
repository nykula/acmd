const { File } = imports.gi.Gio;
const nullthrows = require("nullthrows").default;
const { dialogService } = require("../Dialog/DialogService");
const { autoBind } = require("../Gjs/autoBind");
const { jobService } = require("../Job/JobService");
const { panelService } = require("../Panel/PanelService");
const { selectService } = require("../Select/SelectService");
const { uriService } = require("../Uri/UriService");

/**
 * Copies and moves files between panels.
 */
class OppositeService {
  constructor() {
    autoBind(this, OppositeService.prototype, __filename);
  }

  cp() {
    const { destUri, uris, urisStr } = this.getUris();

    if (!uris.length) {
      dialogService.alert("Select a file.");
      return;
    }

    dialogService.prompt(`Copy ${urisStr} to:`, destUri, finalDestUri => {
      if (!finalDestUri) {
        return;
      }

      jobService.run(
        {
          destUri: uriService.normalize(finalDestUri),
          type: "cp",
          uris,
        },
        panelService.refresh,
      );
    });
  }

  mv() {
    const { destUri, uris, urisStr } = this.getUris();

    if (!uris.length) {
      dialogService.alert("Select a file.");
      return;
    }

    dialogService.prompt(`Move ${urisStr} to:`, destUri, finalDestUri => {
      if (!finalDestUri) {
        return;
      }

      jobService.run(
        {
          destUri: uriService.normalize(finalDestUri),
          type: "mv",
          uris,
        },
        panelService.refresh,
      );
    });
  }

  /**
   * Returns destination URI, including filename if only one file selected.
   *
   * @private
   */
  getDest() {
    const gFile = File.new_for_uri(panelService.getActiveTab(panelService.activeId === 0 ? 1 : 0).location);
    const files = selectService.getFiles();

    return files.length === 1
      ? gFile.get_child(files[0].name).get_uri()
      : gFile.get_uri();
  }

  /**
   * Gets source and destination URIs for dialog and worker.
   *
   * @private
   */
  getUris() {
    const destUri = uriService.unescape(this.getDest());
    const uris = selectService.getUris();
    const urisStr = selectService.formatUris();

    return {
      destUri,
      uris,
      urisStr,
    };
  }
}

exports.oppositeService = new OppositeService();
