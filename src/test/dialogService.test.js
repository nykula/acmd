const { ResponseType } = require("gi://Gtk");

const { dialogService } = require("../app/dialogService");
const { expect, test } = require("../lib/test");

test("alerts", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

  const originalMessageDialog = dialogService.MessageDialog;
  /** @type {any} */
  const MessageDialog = class {
    connect() {
      this.destroy = () => {};
      this.show = arguments[arguments.length - 1];
    }
  };
  dialogService.MessageDialog = MessageDialog;

  dialogService.alert("Success.");

  dialogService.MessageDialog = originalMessageDialog;
  dialogService.win = originalWin;
});

test("alerts, with callback", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

  const originalMessageDialog = dialogService.MessageDialog;
  /** @type {any} */
  const MessageDialog = class {
    connect() {
      this.destroy = () => {};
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

test("confirms", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

  const originalMessageDialog = dialogService.MessageDialog;
  /** @type {any} */
  const MessageDialog = class {
    connect() {
      const handleResponse = arguments[arguments.length - 1];

      this.destroy = () => {};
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

test("confirms, false if no", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

  const originalMessageDialog = dialogService.MessageDialog;
  /** @type {any} */
  const MessageDialog = class {
    connect() {
      const handleResponse = arguments[arguments.length - 1];

      this.destroy = () => {};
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

test("confirms, null if closed", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

  const originalMessageDialog = dialogService.MessageDialog;
  /** @type {any} */
  const MessageDialog = class {
    connect() {
      const handleResponse = arguments[arguments.length - 1];

      this.destroy = () => {};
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

test("prompts, handling enter key", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

  let receivedCallback = () => {};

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
      this.connect = () => {};
      this.destroy = () => {};
    }

    get_content_area() {
      return { append: () => {} };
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

test("prompts, handling ok button", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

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

      this.destroy = () => {};
      this.show = () => handleResponse(undefined, ResponseType.OK);
    }

    get_content_area() {
      return { append: () => {} };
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

test("prompts, null if cancelled", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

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

      this.destroy = () => {};
      this.show = () => handleResponse(undefined, ResponseType.CANCEL);
    }

    get_content_area() {
      return { append: () => {} };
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

test("prompts, null if closed", () => {
  const originalWin = dialogService.win;
  dialogService.win = /** @type {any}*/ ({});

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

      this.destroy = () => {};
      this.show = () => handleResponse(undefined, "something else");
    }

    get_content_area() {
      return { append: () => {} };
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
