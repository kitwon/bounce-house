import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  agents,
  checking,
  focused,
  panes,
  setShared,
  shared,
  spaces,
  terminals,
  theme
} from "herdr";
import FirstmateBearingsMod from "./bearings.js";
import Files from "./data.js";
import Changes from "./changes.js";
import { palette, getActiveSpaceContext } from "./shared.js";
import {
  DRAWER_WIDTH,
  HEADER_HEIGHT,
  CLOSE_UNMOUNT_MS,
  clampDrawerHeight,
  getDrawerMotion,
  normalizeInspectorState,
  reconcileDrawerPhase
} from "./drawer.js";

export default class FirstmateInspectorMod extends View {
  init(_props, cx) {
    const initState = normalizeInspectorState(shared("fm.inspector"));
    this.activeTab = initState.tab;
    this.phase = initState.open ? "open" : "closed";
    this.lastSyncSeq = initState.syncSeq;
    this.animSeq = 0;

    this.bearings = new FirstmateBearingsMod();
    this.bearings.init({ embedded: true }, cx);

    this.dataView = new Files();
    this.dataView.init({}, cx);

    this.changesView = new Changes();
    this.changesView.init({}, cx);
  }

  syncFromShared(cx) {
    const desired = normalizeInspectorState(shared("fm.inspector"));
    this.activeTab = desired.tab;

    const { nextPhase, timerKind } = reconcileDrawerPhase(this.phase, desired.open);
    if (nextPhase !== this.phase) {
      const seq = ++this.animSeq;
      this.phase = nextPhase;

      if (!checking()) {
        if (timerKind === "open") {
          cx.timer.after(16, (tCx) => {
            if (this.animSeq === seq && this.phase === "opening") {
              this.phase = "open";
              tCx.notify();
            }
          });
        } else if (timerKind === "close") {
          cx.timer.after(CLOSE_UNMOUNT_MS, (tCx) => {
            if (this.animSeq === seq && this.phase === "closing") {
              this.phase = "closed";
              tCx.notify();
            }
          });
        }
      }
    }

    if (desired.syncSeq !== this.lastSyncSeq) {
      this.lastSyncSeq = desired.syncSeq;
      if (!checking() && typeof this.bearings?.syncActiveMachine === "function") {
        this.bearings.syncActiveMachine(cx, true);
      }
    }
  }

  render(cx) {
    this.syncFromShared(cx);

    const motion = getDrawerMotion(this.phase);
    if (!motion.mounted) return div();

    const p = palette(theme());
    const drawerHeight = clampDrawerHeight(shared("fm.viewport.mainHeight"));
    const bodyHeight = drawerHeight - HEADER_HEIGHT;

    const sharedHomes = shared("fm.homes") || {};
    const probed = {};
    for (const [mKey, fmHome] of Object.entries(sharedHomes)) {
      if (fmHome) probed[mKey] = { hasFirstmate: true, fmHome };
    }
    const ctx = getActiveSpaceContext(spaces(), panes(), terminals(), probed, {
      focused: typeof focused === "function" ? focused() : null,
      commonSpaceIds: shared("fm.commonSpaces")
    });
    const hasBlocked = ((typeof agents === "function" && agents()) || []).some(
      (a) => a?.status === "blocked"
    );

    const tabs = [
      { id: "bearings", label: "BEARINGS", color: p.amber, tip: "Bearings (⌃⇧R)", dot: hasBlocked ? p.amber : null },
      { id: "data", label: ctx.isFirstmate ? "FM Data" : "Files", color: p.cyan, tip: ctx.isFirstmate ? "FM Data (⌃⇧D)" : "Files (⌃⇧D)", dot: null },
      { id: "changes", label: "CHANGES", color: p.green, tip: "Git Changes", dot: null }
    ];

    const body =
      this.activeTab === "data"
        ? this.dataView.render(cx)
        : this.activeTab === "changes"
        ? this.changesView.render(cx)
        : this.bearings.render(cx);

    return div()
      .id("fm-inspector-shell")
      .w(motion.width)
      .h(drawerHeight)
      .opacity(motion.opacity)
      .overflow_hidden()
      .transition("width", { duration: motion.duration, easing: motion.easing })
      .transition("opacity", { duration: 160, easing: motion.easing })
      .on_mouse_down("left", (_e, mCx) => mCx.stop_propagation())
      .child(
        v_flex()
          .id("fm-inspector-panel")
          .relative()
          .w(DRAWER_WIDTH)
          .h(drawerHeight)
          .left(motion.left)
          .transition("left", { duration: motion.duration, easing: motion.easing })
          .bg(p.canvas)
          .child(
            h_flex()
              .h(HEADER_HEIGHT)
              .flex_none()
              .px(8)
              .gap(4)
              .items_center()
              .justify_between()
              .bg(p.chrome)
              .border_b(1)
              .border_color(p.border)
              .child(
                h_flex()
                  .items_center()
                  .gap(4)
                  .children(
                    tabs.map((tab) => {
                      const isActive = this.activeTab === tab.id;
                      return h_flex()
                        .id(`insp-tab-${tab.id}`)
                        .flex_none()
                        .items_center()
                        .gap(4)
                        .h(22)
                        .px(7)
                        .bg(isActive ? p.sel : p.chrome)
                        .border_1()
                        .border_color(isActive ? tab.color : p.border)
                        .rounded(2)
                        .text_size(10)
                        .text_color(isActive ? tab.color : p.muted)
                        .whitespace_nowrap()
                        .cursor_pointer()
                        .tooltip(tab.tip)
                        .hover((s) => s.bg(p.sel))
                        .when(isActive, (el) => el.font_semibold())
                        .on_click(() => {
                          const cur = normalizeInspectorState(shared("fm.inspector"));
                          setShared("fm.inspector", { ...cur, open: true, tab: tab.id });
                        })
                        .when(Boolean(tab.dot), (el) => el.child(div().size(5).rounded(1).bg(tab.dot)))
                        .child(tab.label);
                    })
                  )
              )
              .child(
                div()
                  .id("insp-close-btn")
                  .flex_none()
                  .px(6)
                  .py(2)
                  .bg(p.chrome)
                  .border_1()
                  .border_color(p.border)
                  .rounded(2)
                  .text_size(11)
                  .text_color(p.muted)
                  .cursor_pointer()
                  .tooltip("Hide inspector (⌘R)")
                  .hover((s) => s.bg(p.sel).text_color(p.fg))
                  .on_click(() => {
                    const cur = normalizeInspectorState(shared("fm.inspector"));
                    setShared("fm.inspector", { ...cur, open: false });
                  })
                  .child("×")
              )
          )
          .child(
            div()
              .id("fm-inspector-body")
              .w(DRAWER_WIDTH)
              .h(bodyHeight)
              .min_h(0)
              .overflow_hidden()
              .child(body)
          )
      );
  }
}
