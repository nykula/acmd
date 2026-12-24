const {
  File,
  FileInfo,
  FileQueryInfoFlags,
  Mount,
  MountMountFlags,
  MountOperation,
  MountOperationResult,
  MountUnmountFlags,
  Volume,
  VolumeMonitor,
} = require("gi://Gio");
const GLib = require("gi://GLib");
const { PRIORITY_DEFAULT } = GLib;
const { MenuButton, Popover } = require("gi://Gtk");
const { action, computed, decorate, observable, runInAction } = require("mobx");
const nullthrows = require("nullthrows").default;

const { autoBind } = require("../lib/autoBind");
const { GioIcon } = require("../lib/GioIcon");
const { formatSize } = require("./formatSize");
const { GioAsync } = require("./gioService");
const { refService } = require("./refService");
const { Place } = require("./schema");

/**
 * Shortens the string as much as possible without making it confusing.
 *
 * @param {string[]} xs
 * @param {string} x
 */
function minLength(xs, x) {
  for (let i = 1; i < x.length; i++) {
    const short = x.slice(0, i);
    const same = xs.filter((other) => other.slice(0, i) === short).length;

    if (same === 1) {
      return short;
    }
  }

  return x;
}
exports.minLength = minLength;

/** Mounts drives and remote locations. */
class PlaceService {
  get places() {
    /** @type {Place[]} */
    const places = [];

    for (const drive of this.drives) {
      if (!drive.rootUri) {
        places.push(drive);
      }
    }

    for (const mount of this.mounts) {
      if (!mount.isShadowed) {
        places.push(mount);
      }
    }

    places.sort((a, b) => a.name.localeCompare(b.name));

    places.unshift(this.root);

    if (this.home) {
      places.push(this.home);
    }

    return places;
  }

  get shortNames() {
    const places = this.places;

    /** @type {{ [name: string]: string }} */
    const shortNames = {};

    for (const { icon, name } of places) {
      const sameIcon = places.filter((x) => x.icon === icon).map((x) => x.name);

      shortNames[name] = minLength(sameIcon, name);
    }

    return shortNames;
  }

  constructor() {
    /** @type {Place[]} */
    this.drives = [];

    this.File = File;

    this.GLib = GLib;

    /** @type {Place | undefined} */
    this.home = undefined;

    /** @type {{ [panelId: number]: Popover | null }} */
    this.menus = Object.defineProperties(
      {},
      {
        0: refService.property("placeService.menus.0"),
        1: refService.property("placeService.menus.1"),
      },
    );

    this.MountOperation = MountOperation;

    /** @type {Place[]} */
    this.mounts = [];

    /** @type {{ [panelId: number]: Popover | null }} */
    this.popovers = Object.defineProperties(
      {},
      {
        0: refService.property("placeService.popovers.0"),
        1: refService.property("placeService.popovers.1"),
      },
    );

    /** @type {Place} */
    this.root = {
      canUnmount: false,
      filesystemFree: 0,
      filesystemSize: 0,
      icon: "computer",
      iconType: "ICON_NAME",
      isShadowed: false,
      name: "/",
      rootUri: "file:///",
      uuid: null,
    };

    /** @type {Place | undefined} */
    this.selected = undefined;

    /** @type {Place[]} */
    this.specials = [];

    /** @type {{ [panelId: number]: MenuButton | null }} */
    this.toggles = Object.defineProperties(
      {},
      {
        0: refService.property("placeService.toggles.0"),
        1: refService.property("placeService.toggles.1"),
      },
    );

    /** @type {Place | undefined} */
    this.trash = undefined;

    this.VolumeMonitor = VolumeMonitor;

    autoBind(this, PlaceService.prototype, __filename);
  }

  /**
   * @private
   * @param {File} file
   */
  async findEnclosingMount(file) {
    let mount;
    try {
      mount = await GioAsync(
        (ready) =>
          file.find_enclosing_mount_async(PRIORITY_DEFAULT, null, ready),
        (result) => file.find_enclosing_mount_finish(result),
      );
    } catch (error) {
      if (String(error).indexOf("Gio.IOErrorEnum") != 0) {
        throw error;
      }
    }
    return mount;
  }

  /**
   * Returns the place a URI belongs to.
   *
   * @param {string} uri
   */
  getActive(uri) {
    const places = this.places.filter((place) => {
      const root = place.rootUri;
      return root && root.length <= uri.length && uri.indexOf(root) === 0;
    });

    if (!places.length) {
      return this.root;
    }

    places.sort((a, b) => {
      const aUri = /** @type {string} */ (a.rootUri);
      const bUri = /** @type {string} */ (b.rootUri);

      return bUri.length - aUri.length;
    });

    return places[0];
  }

  /**
   * @private
   * @param {FileInfo} info
   */
  getFilesystemFree(info) {
    return Number(info.get_attribute_as_string("filesystem::free"));
  }

  /**
   * @private
   * @param {FileInfo} info
   */
  getFilesystemSize(info) {
    return Number(info.get_attribute_as_string("filesystem::size"));
  }

  /**
   * Opens a keyboard-friendly places list.
   *
   * @param {number} panelId
   */
  list(panelId) {
    nullthrows(this.toggles[panelId]).popup();
  }

  /**
   * Mounts a remote place, such as SFTP.
   * @param {string} uriStr
   */
  async mount(uriStr) {
    let uri = GLib.Uri.parse(uriStr, GLib.UriFlags.HAS_PASSWORD);
    const host = uri.get_host();
    const password = uri.get_password();
    const username = uri.get_user();

    const mountOperation = new this.MountOperation();
    if (username) {
      mountOperation.connect("ask-password", () => {
        mountOperation.set_domain(host);
        mountOperation.set_username(username);
        mountOperation.set_password(password);
        mountOperation.reply(MountOperationResult.HANDLED);
      });
    }

    uri = GLib.Uri.build(
      GLib.UriFlags.NONE,
      uri.get_scheme(),
      username,
      host,
      uri.get_port(),
      uri.get_path(),
      uri.get_query(),
      uri.get_fragment(),
    );
    const gFile = this.File.new_for_uri(uri.to_string());
    await GioAsync(
      (ready) =>
        gFile.mount_enclosing_volume(
          MountMountFlags.NONE,
          mountOperation,
          null,
          ready,
        ),
      (result) => gFile.mount_enclosing_volume_finish(result),
    );
    return uri.to_string();
  }

  /**
   * Mounts a local volume.
   * @param {string} uuid
   */
  async mountUuid(uuid) {
    for (const gVolume of this.VolumeMonitor.get().get_volumes()) {
      if (gVolume.get_identifier("uuid") == uuid) {
        await new Promise((resolve) => {
          gVolume.mount(
            MountMountFlags.NONE,
            new this.MountOperation(),
            null,
            resolve,
          );
        });
        break;
      }
    }
  }

  /**
   * @private
   * @param {File} file
   */
  queryFilesystemInfo(file) {
    return GioAsync(
      (ready) =>
        file.query_filesystem_info_async(
          "filesystem::*,mountable::*,standard::icon",
          PRIORITY_DEFAULT,
          null,
          ready,
        ),
      (result) => file.query_filesystem_info_finish(result),
    );
  }

  /**
   * Gets a places list from system.
   */
  async refresh() {
    try {
      await Promise.all([
        this.refreshDrives(),
        this.refreshHome(),
        this.refreshMounts(),
        this.refreshRoot(),
        this.refreshSpecials(),
        this.refreshTrash(),
      ]);
    } catch (error) {
      console.error(error);
    }
  }

  /** @private */
  async refreshDrives() {
    const gVolMon = this.VolumeMonitor.get();
    /** @type {Volume[]} */
    const volumes = [];
    for (const drive of gVolMon.get_connected_drives()) {
      for (const volume of drive.get_volumes()) {
        volumes.push(volume);
      }
    }
    this.drives = await Promise.all(
      volumes.map(async (volume) => {
        const label = volume.get_identifier("label");
        const uuid = volume.get_identifier("uuid");
        const gMount = volume.get_mount();
        /** @type {Place} */
        const place = {
          canUnmount: !!gMount,
          filesystemFree: 0,
          filesystemSize: 0,
          icon: "drive-harddisk",
          iconType: "ICON_NAME",
          isShadowed: !!gMount,
          name: nullthrows(label || uuid),
          rootUri: gMount ? gMount.get_root().get_uri() : null,
          uuid,
        };
        return place;
      }),
    );
  }

  /**
   * @private
   * @param {File} file
   */
  async refreshFile(file) {
    /** @type {[Mount, FileInfo, FileInfo]} */
    const [mount, info, fsInfo] = await Promise.all([
      this.findEnclosingMount(file),
      GioAsync(
        (ready) =>
          file.query_info_async(
            "standard::*",
            FileQueryInfoFlags.NONE,
            PRIORITY_DEFAULT,
            null,
            ready,
          ),
        (result) => file.query_info_finish(result),
      ),
      this.queryFilesystemInfo(file),
    ]);
    const gIcon = info.get_icon();
    const icon = gIcon ? GioIcon.stringify(gIcon) : undefined;
    /** @type {Place} */
    const place = {
      canUnmount: false,
      filesystemFree: this.getFilesystemFree(fsInfo),
      filesystemSize: this.getFilesystemSize(fsInfo),
      icon: icon || "folder",
      iconType: icon ? "GICON" : "ICON_NAME",
      isShadowed: false,
      name: info.get_display_name(),
      rootUri: mount ? mount.get_root().get_uri() : file.get_uri(),
      uuid: mount ? mount.get_uuid() : null,
    };
    return place;
  }

  /** @private */
  async refreshHome() {
    const path = this.GLib.get_home_dir();
    if (path) {
      this.home = await this.refreshFile(File.new_for_path(path));
    }
  }

  async refreshMounts() {
    this.mounts = await Promise.all(
      this.VolumeMonitor.get()
        .get_mounts()
        .map(async (mount) => {
          const root = mount.get_root();
          const info = await this.queryFilesystemInfo(root);
          const gIcon = info.get_icon();
          const icon = gIcon ? GioIcon.stringify(gIcon) : undefined;
          /** @type {Place} */
          const place = {
            canUnmount: info.get_attribute_boolean("mountable::can-unmount"),
            filesystemFree: this.getFilesystemFree(info),
            filesystemSize: this.getFilesystemSize(info),
            icon: icon || "folder",
            iconType: icon ? "GICON" : "ICON_NAME",
            isShadowed: mount.is_shadowed(),
            name: mount.get_name(),
            rootUri: root.get_uri(),
            uuid: mount.get_uuid(),
          };
          return place;
        }),
    );
  }

  /** @private */
  async refreshRoot() {
    const info = await this.queryFilesystemInfo(
      this.File.new_for_uri("file:///"),
    );
    /** @type {Place} */
    const place = {
      canUnmount: false,
      filesystemFree: this.getFilesystemFree(info),
      filesystemSize: this.getFilesystemSize(info),
      icon: "computer",
      iconType: "ICON_NAME",
      isShadowed: false,
      name: "/",
      rootUri: "file:///",
      uuid: null,
    };
    this.root = place;
  }

  /** @private */
  async refreshSpecials() {
    /** @type {File[]} */
    const files = [];
    const count = this.GLib.UserDirectory.N_DIRECTORIES;
    for (let i = 0; i < count; i++) {
      const path = this.GLib.get_user_special_dir(i);
      if (path) {
        files.push(File.new_for_path(path));
      }
    }
    this.specials = (
      await Promise.all(
        files.map(async (file) => {
          let place;
          try {
            place = await this.refreshFile(file);
          } catch (error) {
            if (String(error).indexOf("Gio.IOErrorEnum") != 0) {
              throw error;
            }
            return [];
          }
          return place;
        }),
      )
    ).flat();
  }

  /** @private */
  async refreshTrash() {
    const file = File.new_for_uri("trash://");
    let place;
    try {
      place = await this.refreshFile(file);
    } catch (error) {
      if (String(error).indexOf("Gio.IOErrorEnum") == 0) {
        return;
      }
      throw error;
    }
    this.trash = place;
  }

  /**
   * Selects a given place. For example, context menu will use it.
   *
   * @param {Place} place
   */
  select(place) {
    this.selected = place;
  }

  /**
   * Formats information about a file system for display.
   *
   * @param {Place} place
   */
  status(place) {
    const name = `[${place.name}]`;

    if (!place.filesystemSize) {
      return name;
    }

    const free = formatSize(place.filesystemFree);
    const size = formatSize(place.filesystemSize);

    return `${name} ${free} of ${size} free`;
  }

  /**
   * Unmounts a place.
   * @param {string} uri
   */
  async unmount(uri) {
    await new Promise((resolve) => {
      this.File.new_for_uri(uri)
        .find_enclosing_mount(null)
        .unmount(MountUnmountFlags.NONE, null, resolve);
    });
  }
}
decorate(PlaceService, {
  drives: observable,
  home: observable,
  mounts: observable,
  places: computed,
  root: observable,
  select: action,
  selected: observable,
  shortNames: computed,
  specials: observable,
  trash: observable,
});
exports.placeService = new PlaceService();
