const { ResponseType } = require("gi://Gtk");

const { dialogService } = require("../app/dialogService");
const { expect, test } = require("../lib/test");

test("alerts", async () => {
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

  await dialogService.alert("Success.");

  dialogService.MessageDialog = originalMessageDialog;
  dialogService.win = originalWin;
});

test("confirms", async () => {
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

  expect(await dialogService.confirm("Really?")).toBe(true);

  dialogService.MessageDialog = originalMessageDialog;
  dialogService.win = originalWin;
});

test("confirms, false if no", async () => {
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
  expect(await dialogService.confirm("Really?")).toBe(false);

  dialogService.MessageDialog = originalMessageDialog;
  dialogService.win = originalWin;
});

test("prompts, handling enter key", async () => {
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

  expect(await dialogService.prompt("Where?")).toBe("file:///");

  dialogService.Entry = originalEntry;
  dialogService.MessageDialog = originalMessageDialog;
  dialogService.win = originalWin;
});

test("prompts, handling ok button", async () => {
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

  expect(await dialogService.prompt("Where?")).toBe("file:///");

  dialogService.Entry = originalEntry;
  dialogService.MessageDialog = originalMessageDialog;
  dialogService.win = originalWin;
});

test("prompts, null if cancelled", async () => {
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

  expect(await dialogService.prompt("Where?")).toBe(null);

  dialogService.Entry = originalEntry;
  dialogService.MessageDialog = originalMessageDialog;
  dialogService.win = originalWin;
});

test("prompts, null if closed", async () => {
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

  expect(await dialogService.prompt("Where?")).toBe(null);

  dialogService.Entry = originalEntry;
  dialogService.MessageDialog = originalMessageDialog;
  dialogService.win = originalWin;
});
