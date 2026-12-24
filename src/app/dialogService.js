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

  /** @param {string} text */
  async alert(text) {
    const dialog = new this.MessageDialog({
      buttons: ButtonsType.CLOSE,
      modal: true,
      text: text,
      transient_for: nullthrows(this.win),
    });
    await new Promise((resolve) => {
      dialog.connect("response", () => {
        dialog.destroy();
        resolve(undefined);
      });
      dialog.show();
    });
  }

  /** @param {string} text */
  async confirm(text) {
    const dialog = new this.MessageDialog({
      buttons: ButtonsType.YES_NO,
      modal: true,
      text: text,
      transient_for: nullthrows(this.win),
    });
    return new Promise((resolve) => {
      dialog.connect("response", (_, response) => {
        dialog.destroy();
        resolve(response == ResponseType.YES);
      });
      dialog.show();
    });
  }

  /**
   * @param {string} text
   * @param {string} [initialValue]
   */
  async prompt(text, initialValue) {
    const dialog = new this.MessageDialog({
      buttons: ButtonsType.OK_CANCEL,
      modal: true,
      text: text,
      transient_for: nullthrows(this.win),
    });
    return new Promise((resolve) => {
      const entry = new this.Entry();
      if (initialValue) {
        entry.text = initialValue;
      }
      dialog.get_content_area().append(entry);
      entry.connect("activate", () => {
        const entryText = entry.text;
        dialog.destroy();
        resolve(entryText);
      });
      dialog.connect("response", (_, response) => {
        const entryText = entry.text;
        dialog.destroy();
        resolve(response == ResponseType.OK ? entryText : undefined);
      });
      dialog.show();
    });
  }
}
exports.dialogService = new DialogService();
