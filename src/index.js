// Runs the application.

const GLib = require("gi://GLib");
const {
  Application,
  ApplicationWindow,
  CssProvider,
  STYLE_PROVIDER_PRIORITY_APPLICATION,
  StyleContext,
} = require("gi://Gtk");
const { Component, render } = require("inferno");
const { h } = require("inferno-hyperscript");

const { dialogService } = require("./app/dialogService");
const { directoryService } = require("./app/directoryService");
const GtkDom = require("./lib/GtkDom");

class View extends Component {
  /** @param {any} props */
  constructor(props) {
    super(props);
    this.state = { render: this.props.render };
  }

  /** @override */
  render() {
    return this.state.render();
  }
}

/** @type {Component} */
View.instance = /** @type {any} */ (undefined);

/** @param {Component} instance */
View.ref = (instance) => {
  View.instance = instance;
};

const title = "Acme Commander";
GLib.set_prgname(title);

const application = new Application();

/** @type {ApplicationWindow} */
let win;

application.connect("startup", () => {
  win = GtkDom.domify(new ApplicationWindow({ application }));

  win.default_width = 800;
  win.default_height = 600;
  win.title = title;

  const css = new CssProvider();
  css.load_from_string(`
    box:selected {
      background: @theme_selected_bg_color;
      color: @theme_selected_fg_color;
    }
  `);
  StyleContext.add_provider_for_display(
    win.display,
    css,
    STYLE_PROVIDER_PRIORITY_APPLICATION,
  );

  dialogService.win = win;
  directoryService.window = win;

  render(
    h(View, {
      ref: View.ref,
      render: require("./app/App").render,
    }),
    /** @type {any} */ (win),
  );

  directoryService.refresh();

  /** @type {any} */ const mod = module;
  if (process.env["NODE_ENV"] === "development" && mod.hot) {
    mod.hot.accept("./app/App", () => {
      View.instance.setState({ render: require("./app/App").render });
    });
  }
});

application.connect("activate", () => {
  win.show();
  win.set_icon_name("media-floppy");
});

application.run(ARGV);
