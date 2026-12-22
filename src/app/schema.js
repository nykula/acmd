class File {
  constructor() {
    this.displayName = "";
    this.fileType = 0;
    this.icon = "";
    this.iconType = "";
    this.mode = "";
    this.modificationTime = 0;
    this.mountUri = "";
    this.name = "";
    this.size = 0;
    this.uri = "";
  }
}
exports.File = File;

class FileHandler {
  constructor() {
    /** @type {string | null} */ this.commandline = "";
    this.displayName = "";

    /** @type {string | null} */
    this.icon = null;
  }
}
exports.FileHandler = FileHandler;

class Panel {
  constructor() {
    this.activeTabId = 0;
    this.history = ["file:///"];
    this.now = 0;
    this.tabIds = [0];
  }
}
exports.Panel = Panel;

class Place {
  constructor() {
    this.canUnmount = false;
    this.filesystemFree = 0;
    this.filesystemSize = 0;
    this.icon = "";
    this.iconType = "";
    this.isShadowed = false;
    this.name = "";
    this.rootUri = /** @type {string | null} */ (null);
    this.uuid = /** @type {string | null} */ (null);
  }
}
exports.Place = Place;

class Tab {
  constructor() {
    this.cursor = 0;

    /** @type {File[]} */
    this.files = [];

    this.location = "file:///";

    /** @type {number[]} */
    this.selected = [];

    this.search = "";

    this.sortedBy = "ext";
  }
}
exports.Tab = Tab;

class WorkerError {
  constructor() {
    /** @type {'error'} */
    this.type = "error";

    this.message = "";

    this.stack = "";
  }
}
exports.WorkerError = WorkerError;

class WorkerSuccess {
  constructor() {
    /** @type {'success'} */
    this.type = "success";
  }
}
exports.WorkerSuccess = WorkerSuccess;

class WorkerProps {
  constructor() {
    /** @type {'cp' | 'mv' | 'rm'} */
    this.type = "cp";

    /** @type {string[]} */
    this.uris = [];

    /** @type {string} */
    this.destUri = "";
  }
}
exports.WorkerProps = WorkerProps;

class WorkerProgress {
  constructor() {
    /** @type {'progress'} */
    this.type = "progress";
    this.uri = "";
    this.dest = "";
    this.doneSize = 0;
    this.size = 0;
    this.totalDoneSize = 0;
    this.totalSize = 0;
    this.totalDoneCount = 0;
    this.totalCount = 0;
  }
}
exports.WorkerProgress = WorkerProgress;
