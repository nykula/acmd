const {
  ButtonsType,
  Entry,
  MessageDialog,
  ResponseType,
  Window,
} = require("gi://Gtk");

const { autoBind } = require("../lib/autoBind");
const nullthrows = require("nullthrows").default;

class DialogService {
  constructor() {
    autoBind(this, DialogService.prototype, __filename);
    /** @type {Window | undefined} */
    this.win = undefined;
    this.Entry = Entry;
    this.MessageDialog = MessageDialog;
  }

  /**
   * @param {string} text
   * @param {() => void} [callback]
   */
  alert(text, callback) {
    const dialog = new this.MessageDialog({
      buttons: ButtonsType.CLOSE,
      modal: true,
      text: text,
      transient_for: nullthrows(this.win),
    });

    dialog.connect("response", () => {
      dialog.destroy();
      if (callback) {
        callback();
      }
    });

    dialog.show();
  }

  /**
   * @param {string} text
   * @param {(result: boolean | null) => void} callback
   */
  confirm(text, callback) {
    const dialog = new this.MessageDialog({
      buttons: ButtonsType.YES_NO,
      modal: true,
      text: text,
      transient_for: nullthrows(this.win),
    });

    dialog.connect("response", (_, response) => {
      dialog.destroy();

      if (response === ResponseType.YES) {
        callback(true);
        return;
      }

      if (response === ResponseType.NO) {
        callback(false);
        return;
      }

      callback(null);
    });

    dialog.show();
  }

  /**
   * @param {string} text
   * @param {string} initialValue
   * @param {(text: string | null) => void} callback
   */
  prompt(text, initialValue, callback) {
    const dialog = new this.MessageDialog({
      buttons: ButtonsType.OK_CANCEL,
      modal: true,
      text: text,
      transient_for: nullthrows(this.win),
    });

    const entry = new this.Entry();
    entry.text = initialValue;
    dialog.get_content_area().append(entry);
    entry.connect("activate", () => {
      const entryText = entry.text;
      dialog.destroy();
      callback(entryText);
    });

    dialog.connect("response", (_, response) => {
      const entryText = entry.text;
      dialog.destroy();

      if (response === ResponseType.OK) {
        callback(entryText);
        return;
      }

      if (response === ResponseType.CANCEL) {
        callback(null);
        return;
      }

      callback(null);
    });

    dialog.show();
  }
}
exports.dialogService = new DialogService();
