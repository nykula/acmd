const { Box, Label, Orientation, Popover, Separator } = imports.gi.Gtk;
const { Component } = require("inferno");
const { observer } = require("inferno-mobx");
const { autoBind } = require("../Gjs/autoBind");
const { h } = require("../Gjs/GtkInferno");
const { refService } = require("../Ref/RefService");
const Job = require("./Job").default;
const { jobService } = require("./JobService");

class Jobs extends Component {
  /**
   * @param {IProps} props
   */
  constructor(props) {
    super(props);
    autoBind(this, Jobs.prototype, __filename);
  }

  /**
   * @param {Popover} popover
   */
  usePopover(popover) {
    refService.set("jobs")(popover);
  }

  render() {
    const inner = [
      h(Label, {
        key: "tip",
        label: "Cp/mv/rm progress displays here",
      }),
    ];

    const { statefulPids } = jobService;

    if (statefulPids.length) {
      inner.splice(0);

      for (const pid of statefulPids) {
        inner.push(
          h(Job, {
            key: pid,
            pid,
          }),
        );

        if (pid !== statefulPids[statefulPids.length - 1]) {
          inner.push(
            h(Separator, { key: `${pid}+` }),
          );
        }
      }
    }

    return h("stub-box", [
      h(Popover, { ref: this.usePopover }, [
        h(Box, {
          margin: Job.spacing,
          orientation: Orientation.VERTICAL,
          spacing: Job.spacing,
        }, inner),
      ]),
    ]);
  }
}

exports.default = observer(Jobs);
