const { ResponseType } = imports.gi.Gtk;
const { noop } = require("lodash");
const { dialogService } = require("./DialogService");
const { expect } = require("../Test/Test");

describe("DialogService", () => {
  it("alerts", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    const originalMessageDialog = dialogService.MessageDialog;
    /** @type {any} */
    const MessageDialog = class {
      connect() {
        this.destroy = noop;
        this.show = arguments[arguments.length - 1];
      }
    };
    dialogService.MessageDialog = MessageDialog;

    dialogService.alert("Success.");

    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });

  it("alerts, with callback", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    const originalMessageDialog = dialogService.MessageDialog;
    /** @type {any} */
    const MessageDialog = class {
      connect() {
        this.destroy = noop;
        this.show = arguments[arguments.length - 1];
      }
    };
    dialogService.MessageDialog = MessageDialog;

    const callback = expect.createSpy();
    dialogService.alert("Success.", callback);
    expect(callback).toHaveBeenCalled();

    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });

  it("confirms", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    const originalMessageDialog = dialogService.MessageDialog;
    /** @type {any} */
    const MessageDialog = class {
      connect() {
        const handleResponse = arguments[arguments.length - 1];

        this.destroy = noop;
        this.show = () => handleResponse(this, ResponseType.YES);
      }
    };
    dialogService.MessageDialog = MessageDialog;

    const callback = expect.createSpy();
    dialogService.confirm("Really?", callback);
    expect(callback).toHaveBeenCalledWith(true);

    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });

  it("confirms, false if no", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    const originalMessageDialog = dialogService.MessageDialog;
    /** @type {any} */
    const MessageDialog = class {
      connect() {
        const handleResponse = arguments[arguments.length - 1];

        this.destroy = noop;
        this.show = () => handleResponse(this, ResponseType.NO);
      }
    };
    dialogService.MessageDialog = MessageDialog;

    const callback = expect.createSpy();
    dialogService.confirm("Really?", callback);
    expect(callback).toHaveBeenCalledWith(false);

    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });

  it("confirms, null if closed", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    const originalMessageDialog = dialogService.MessageDialog;
    /** @type {any} */
    const MessageDialog = class {
      connect() {
        const handleResponse = arguments[arguments.length - 1];

        this.destroy = noop;
        this.show = () => handleResponse(this, "Something else");
      }
    };
    dialogService.MessageDialog = MessageDialog;

    const callback = expect.createSpy();
    dialogService.confirm("Really?", callback);
    expect(callback).toHaveBeenCalledWith(null);

    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });

  it("prompts, handling enter key", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    let receivedCallback = noop;

    /** @type {any} */
    const Entry = class {
      connect() {
        this.text = "file:///";
        receivedCallback = arguments[arguments.length - 1];
      }
    };

    /** @type {any} */
    const MessageDialog = class {
      constructor() {
        this.connect = noop;
        this.destroy = noop;
      }

      get_content_area() {
        return { append: noop };
      }

      show() {
        receivedCallback();
      }
    };

    const originalEntry = dialogService.Entry;
    const originalMessageDialog = dialogService.MessageDialog;
    dialogService.Entry = Entry;
    dialogService.MessageDialog = MessageDialog;

    const callback = expect.createSpy();
    dialogService.prompt("Where?", "", callback);
    expect(callback).toHaveBeenCalledWith("file:///");

    dialogService.Entry = originalEntry;
    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });

  it("prompts, handling ok button", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    /** @type {any} */
    const Entry = class {
      connect() {
        this.text = "file:///";
      }
    };

    /** @type {any} */
    const MessageDialog = class {
      connect() {
        const handleResponse = arguments[arguments.length - 1];

        this.destroy = noop;
        this.show = () => handleResponse(undefined, ResponseType.OK);
      }

      get_content_area() {
        return { append: noop };
      }
    };

    const originalEntry = dialogService.Entry;
    const originalMessageDialog = dialogService.MessageDialog;
    dialogService.Entry = Entry;
    dialogService.MessageDialog = MessageDialog;

    const callback = expect.createSpy();
    dialogService.prompt("Where?", "", callback);
    expect(callback).toHaveBeenCalledWith("file:///");

    dialogService.Entry = originalEntry;
    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });

  it("prompts, null if cancelled", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    /** @type {any} */
    const Entry = class {
      connect() {
        this.text = "user input";
      }
    };

    /** @type {any} */
    const MessageDialog = class {
      connect() {
        const handleResponse = arguments[arguments.length - 1];

        this.destroy = noop;
        this.show = () => handleResponse(undefined, ResponseType.CANCEL);
      }

      get_content_area() {
        return { append: noop };
      }
    };

    const originalEntry = dialogService.Entry;
    const originalMessageDialog = dialogService.MessageDialog;
    dialogService.Entry = Entry;
    dialogService.MessageDialog = MessageDialog;

    const callback = expect.createSpy();
    dialogService.prompt("Where?", "", callback);
    expect(callback).toHaveBeenCalledWith(null);

    dialogService.Entry = originalEntry;
    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });

  it("prompts, null if closed", () => {
    const originalWin = dialogService.win;
    dialogService.win = undefined;

    /** @type {any} */
    const Entry = class {
      connect() {
        this.text = "user input";
      }
    };

    /** @type {any} */
    const MessageDialog = class {
      connect() {
        const handleResponse = arguments[arguments.length - 1];

        this.destroy = noop;
        this.show = () => handleResponse(undefined, "something else");
      }

      get_content_area() {
        return { append: noop };
      }
    };

    const originalEntry = dialogService.Entry;
    const originalMessageDialog = dialogService.MessageDialog;
    dialogService.Entry = Entry;
    dialogService.MessageDialog = MessageDialog;

    const callback = expect.createSpy();
    dialogService.prompt("Where?", "", callback);
    expect(callback).toHaveBeenCalledWith(null);

    dialogService.Entry = originalEntry;
    dialogService.MessageDialog = originalMessageDialog;
    dialogService.win = originalWin;
  });
});
