# Adapt the installed Herdr Files source. Fail if an upstream change moves an anchor.
BEGIN {
  print "import { checking } from \"herdr\";";
  print "import { FileScope } from \"./scope.js\";";
}
/^const key = / { keys++; next }
/^  init\(_props, cx\) \{/ {
  init++;
  print;
  print "    this.scope = new FileScope();";
  print "    this.handle = cx.focus_handle();";
  next;
}
/^    this.refresh\(cx\);$/ {
  start++;
  print "    if (checking()) return;";
}
/return this.context === context && key\(\) === context.key/ {
  current++;
  sub(/key\(\)/, "JSON.stringify(this.scope.location(location()))");
}
/const \{ cwd, on \} = location\(\), next = key\(\);/ {
  refresh++;
  $0 = "    const target = this.scope.location(location()), next = JSON.stringify(target);\n    const { cwd, on } = target;";
}
/^    if \(key\(\) !== this.context\?\.key\)/ {
  render++;
  sub(/key\(\)/, "JSON.stringify(target)");
  print "    const native = location();";
  print "    if (!checking()) this.scope.resolve(cx, native);";
  print "    const target = this.scope.location(native);";
  print "    if (!checking()) {";
  print "  " $0;
  print "      else this.refreshIfDue(cx);";
  print "    }";
  next;
}
/^    else this.refreshIfDue\(cx\);$/ { timer++; next }
/return v_flex\(\)\.id\("files"\)\.size_full\(\)/ {
  frame++;
  sub(/\.rounded\(10\)/, "");
  sub(/\.border_color\(t.border\)/, ".border_color(hasFocus ? t.accent : \"#00000000\")");
  print "    const hasFocus = window()?.active && this.handle.is_focused();";
  print;
  print "      .track_focus(this.handle)";
  print "      .when(hasFocus, (el) => el.on_window_mouse_up(\"left\", (_event, cx) => cx.notify()))";
  print "      .on_mouse_down(\"left\", (_event, cx) => { this.handle.focus(); cx.notify(); })";
  next;
}
/\.child\(div\(\)\.font_semibold\(\)\.child\("Files"\)\)/ {
  title++;
  sub(/"Files"/, "target.title");
}
/\.child\(div\(\)\.flex_1\(\)\.min_w\(0\)\.truncate\(\)\.text_right\(\)/ {
  path++;
  sub(/this.root\?\.split.*\.pop\(\) \?\? ""/, "(target.displayRoot || this.root || \"\")");
  print;
  print "        .when(Boolean(this.root), el => el.tooltip(this.root))";
  next;
}
/entry.dir \? this.toggle\(path, cx\) : this.show\(path, cx\)/ {
  openFile++;
  sub(/this.show\(path, cx\)/, "this.scope.openFile(this.root, path, this.on)");
}
{ sub(/mods\/files\//, "mods/fm-data/"); print }
END {
  if (keys != 1 || init != 1 || start != 1 || current != 1 || refresh != 1 ||
      render != 1 || timer != 1 || frame != 1 || title != 1 || path != 1 || openFile != 1) {
    print "Installed Herdr Files source is incompatible with the Firstmate adapter." > "/dev/stderr";
    exit 1;
  }
}
