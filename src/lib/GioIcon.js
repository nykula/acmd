const { Icon, ThemedIcon } = require("gi://Gio");

const GioIcon = {
  /**
   * Deserializes a Gio icon reference.
   *
   * @param {{ icon: string, iconType: string }} props
   */
  get(props) {
    return props.iconType === "ICON_NAME"
      ? ThemedIcon.new_from_names([props.icon])
      : Icon.new_for_string(props.icon);
  },

  /** @param {Icon} icon */
  stringify(icon) {
    return icon ? icon.to_string() : null;
  },
};
exports.GioIcon = GioIcon;
