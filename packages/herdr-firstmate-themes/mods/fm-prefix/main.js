import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  checking,
  closeOverlay,
  focused,
  hc,
  openOverlay,
  props,
  run,
  shared,
  spaces,
  theme
} from "herdr";
import {
  PREFIX_GROUPS,
  RESIZE_HINTS,
  resolvePrefixKey,
  resolveResizeKey
} from "./keymap.js";

export default class FirstmatePrefixMod extends View {
  init(_initProps, cx) {
    this.handle = cx.focus_handle();
    const f = focused();
    const spList = spaces() || [];
    this.targetTerminal = f?.terminal || null;
    this.targetPane = f?.pane || null;
    this.targetSpace = spList.find((s) => s?.active)?.id || f?.space || null;
    this.mode = "prefix";

    this.handle.focus();
    if (!checking()) {
      cx.timer.after(50, () => this.handle.focus());
    }
  }

  executeAction(action, cx) {
    if (!action || action.type === "ignore") return;
    if (action.type === "cancel") {
      closeOverlay(props()?.overlay);
      return;
    }
    if (action.type === "mode") {
      this.mode = action.mode;
      cx.notify();
      return;
    }
    if (action.type === "command") {
      if (action.close) closeOverlay(props()?.overlay);
      run(action.command, action.args || {});
      return;
    }
    if (action.type === "overlay") {
      closeOverlay(props()?.overlay);
      openOverlay(action.spec);
      return;
    }
    if (action.type === "passthrough") {
      closeOverlay(props()?.overlay);
      if (action.terminal && !checking()) {
        const term = action.terminal;
        const keys = action.keys;
        cx.spawn(async () => {
          await hc(["keys", term, keys]).catch(() => {});
        });
      }
    }
  }

  render(cx) {
    const t = theme();
    const isResize = this.mode === "resize";
    const accent = t.accent || "#d4a66a";
    const cyan = t.ansi6 || t.accent || "#75b5aa";
    const blue = t.ansi4 || t.accent || "#73a7c4";
    const green = t.ansi2 || t.accent || "#8eb379";
    const colors = {
      amber: accent,
      cyan,
      blue,
      green
    };
    const context = {
      layoutName: shared("layout"),
      terminal: this.targetTerminal,
      pane: this.targetPane,
      space: this.targetSpace
    };

    const keycap = (text, color) => div()
      .flex_none()
      .px(5)
      .py(1)
      .bg(t.chrome || t.surface)
      .border_1()
      .border_color(t.border)
      .rounded(2)
      .text_size(10)
      .font_bold()
      .text_color(color)
      .whitespace_nowrap()
      .child(text);

    return v_flex()
      .id("fm-prefix-overlay")
      .track_focus(this.handle)
      .w_full()
      .p(12)
      .gap(10)
      .bg(t.popover || t.surface)
      .text_color(t.foreground)
      .on_key_down((event, keyCx) => {
        const action = isResize
          ? resolveResizeKey(event, context)
          : resolvePrefixKey(event, context);
        if (action.type === "ignore") return;
        keyCx.stop_propagation();
        this.executeAction(action, keyCx);
      })
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .gap(8)
          .pb(6)
          .border_b(1)
          .border_color(t.border)
          .child(
            h_flex()
              .items_center()
              .gap(8)
              .child(
                div()
                  .px(6)
                  .py(2)
                  .bg(t.selection || t.chrome)
                  .border_1()
                  .border_color(isResize ? cyan : accent)
                  .rounded(2)
                  .text_size(10)
                  .font_bold()
                  .text_color(isResize ? cyan : accent)
                  .child(isResize ? "RESIZE MODE" : "PREFIX ^B")
              )
              .child(
                div()
                  .text_size(11)
                  .text_color(t.muted)
                  .child(isResize ? "h/j/k/l 40px · Shift 120px · Esc done" : "press key · ^B literal · Esc cancel")
              )
          )
          .child(
            div()
              .id("fm-prefix-esc")
              .px(6)
              .py(2)
              .bg(t.chrome || t.surface)
              .border_1()
              .border_color(t.border)
              .rounded(2)
              .text_size(10)
              .text_color(t.muted)
              .cursor_pointer()
              .hover((s) => s.bg(t.hover).text_color(t.foreground))
              .on_click(() => closeOverlay(props()?.overlay))
              .child("Esc")
          )
      )
      .when(!isResize, (el) =>
        el.child(
          v_flex()
            .gap(8)
            .children(
              [
                [PREFIX_GROUPS[0], PREFIX_GROUPS[1]],
                [PREFIX_GROUPS[2], PREFIX_GROUPS[3]]
              ].map((pair, rowIdx) =>
                h_flex()
                  .id(`fm-prefix-row-${rowIdx}`)
                  .gap(8)
                  .items_start()
                  .children(
                    pair.map((group) => {
                      const gColor = colors[group.colorKey] || accent;
                      return v_flex()
                        .flex_1()
                        .min_w(0)
                        .p(8)
                        .gap(4)
                        .bg(t.surface || t.background)
                        .border_1()
                        .border_color(t.border)
                        .rounded(2)
                        .child(
                          div()
                            .text_size(10)
                            .font_bold()
                            .text_color(gColor)
                            .child(group.title)
                        )
                        .children(
                          group.items.map((item, idx) =>
                            h_flex()
                              .id(`fm-px-${group.title}-${idx}`)
                              .min_w(0)
                              .items_center()
                              .justify_between()
                              .gap(6)
                              .px(4)
                              .py(3)
                              .rounded(2)
                              .cursor_pointer()
                              .hover((s) => s.bg(t.hover || t.selection))
                              .on_click((_e, clickCx) => {
                                const action = resolvePrefixKey(item.clickEvent, context);
                                this.executeAction(action, clickCx);
                              })
                              .child(keycap(item.key, gColor))
                              .child(
                                div()
                                  .flex_1()
                                  .min_w(0)
                                  .truncate()
                                  .text_right()
                                  .text_size(11)
                                  .text_color(t.foreground)
                                  .child(item.label)
                              )
                          )
                        );
                    })
                  )
              )
            )
        )
      )
      .when(isResize, (el) =>
        el.child(
          h_flex()
            .gap(6)
            .flex_wrap()
            .children(
              RESIZE_HINTS.map((item, idx) =>
                h_flex()
                  .id(`fm-rsz-${idx}`)
                  .items_center()
                  .gap(6)
                  .px(8)
                  .py(5)
                  .bg(t.surface || t.background)
                  .border_1()
                  .border_color(t.border)
                  .rounded(2)
                  .cursor_pointer()
                  .hover((s) => s.bg(t.hover || t.selection))
                  .on_click((_e, clickCx) => {
                    const action = resolveResizeKey(item.clickEvent, context);
                    this.executeAction(action, clickCx);
                  })
                  .child(keycap(item.key, cyan))
                  .child(div().text_size(11).text_color(t.foreground).child(item.label))
              )
            )
        )
      );
  }
}
