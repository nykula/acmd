// FIXME: No MenuBar in GTK4.

const { MenuBar } = imports.gi.Gtk;
const { Component } = require("inferno");
const { h } = require("../Gjs/GtkInferno");
const MenuBarAction = require("./MenuBarAction").default;

const menus = [
  {
    children: [
      { id: "createTab", label: "New tab" },
      { id: "touch", label: "Create file" },
      { id: "terminal", label: "Open terminal" },
      { id: "removeTab", label: "Close tab" },
      { id: "exit", label: "Exit" },
    ],

    label: "File",
  },

  {
    children: [
      { id: "cut", label: "Cut" },
      { id: "copy", label: "Copy" },
      { id: "paste", label: "Paste" },
      { id: "selectAll", label: "Select all" },
      { id: "deselectAll", label: "Deselect all" },
      { id: "invert", label: "Invert selection" },
      { id: "selectGlob", label: "Select glob" },
      { id: "deselectGlob", label: "Deselect glob" },
      { id: "selectDiff", label: "Compare directories" },
    ],

    label: "Edit",
  },

  {
    children: [
      { id: "refresh", label: "Refresh" },
      { id: "showHidSys", label: "Hidden files" },
    ],

    label: "View",
  },

  {
    children: [
      { id: "levelUp", label: "Open parent" },
      { id: "back", label: "Back" },
      { id: "forward", label: "Forward" },
      { id: "ls", label: "Open location..." },
      { id: "equal", label: "Destination = source" },
      { id: "swap", label: "Swap" },
    ],

    label: "Go",
  },

  {
    children: [{ id: "issue", label: "Report issue" }],
    label: "Help",
  },
];

class MenuBarComponent extends Component {
  render() {
    return (
      h(MenuBar, menus.map(menu => (
        h("menu-item-with-submenu", {
          key: menu.label,
          label: menu.label,
        },
          menu.children.map(action => h(MenuBarAction, { action })),
        )
      )))
    );
  }
}

exports.MenuBar = MenuBarComponent;
