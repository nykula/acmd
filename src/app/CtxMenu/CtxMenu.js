// FIXME: No Menu in GTK4.

const { Menu, SeparatorMenuItem } = imports.gi.Gtk;
const { Component } = require("inferno");
const { h } = require("../Gjs/GtkInferno");
const { observer } = require("inferno-mobx");
const { autoBind } = require("../Gjs/autoBind");
const { directoryService } = require("../Directory/DirectoryService");
const { refService } = require("../Ref/RefService");
const CtxMenuAction = require("./CtxMenuAction").default;
const CtxMenuHandler = require("./CtxMenuHandler").default;

class CtxMenu extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, CtxMenu.prototype, __filename);
  }

  render() {
    const iconSize = 16;
    const uris = directoryService.getUris();

    return (
      h("stub-box", [
        h(Menu, { ref: refService.set("ctxMenu") }, [
          ...directoryService.handlers.map(handler => {
            return h(CtxMenuHandler, { handler, iconSize, uris });
          }),

          h(SeparatorMenuItem),

          h(CtxMenuAction, {
            icon: "edit-cut",
            iconSize,
            id: "cut",
            label: "Cut",
          }),

          h(CtxMenuAction, {
            icon: "edit-copy",
            iconSize,
            id: "copy",
            label: "Copy",
          }),

          h(CtxMenuAction, {
            icon: "edit-paste",
            iconSize,
            id: "paste",
            label: "Paste",
          }),
        ]),
      ])
    );
  }
}

exports.default = observer(CtxMenu);
