# Match the native Changes frame and preserve its existing input focus.
BEGIN { print "import { checking } from \"herdr\";" }
/^    this.refresh\(cx\);$/ {
  init++;
  print "    if (checking()) return;";
}
/return v_flex\(\)\.id\("changes"\).*track_focus\(this.handle\)/ {
  frame++;
  sub(/\.rounded\(10\)/, "");
  sub(/\.border_color\(t.border\)/, ".border_color(hasFocus ? t.accent : \"#00000000\")");
  print "    const hasFocus = window()?.active && (this.typing || this.handle.is_focused());";
  print;
  print "      .when(hasFocus, (el) => el.on_window_mouse_up(\"left\", (_event, cx) => cx.notify()))";
  print "      .on_mouse_down(\"left\", (_event, cx) => { this.handle.focus(); cx.notify(); })";
  next;
}
/^    if \(key\(\) !== this.context\?\.key\) this.refresh\(cx\);$/ {
  render++;
  print "    if (!checking() && key() !== this.context?.key) this.refresh(cx);";
  next;
}
/^    else this.refreshIfDue\(cx\);$/ { sub(/else /, "else if (!checking()) ") }
{ print }
END {
  if (init != 1 || frame != 1 || render != 1) {
    print "Installed Herdr Changes source is incompatible with the Firstmate adapter." > "/dev/stderr";
    exit 1;
  }
}
