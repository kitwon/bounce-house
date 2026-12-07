import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  theme,
  props,
  spaces,
  panes,
  agents,
  terminals,
  focused,
  machines,
  window as appWindow,
  settings,
  layout,
  updates,
  checking,
  shared,
  setShared,
  setAgentOrder,
  nextCommand,
  openOverlay,
  exec,
  run
} from "herdr";
import {
  captainCatElement,
  captainMiniElement,
  crewCatElement,
  portraitFrame
} from "./sprites.js";
import {
  palette,
  getSpacePanes,
  getSpaceTerminals,
  getCrewTaskId,
  isFirstmateSpace,
  getActiveSpaceContext,
  buildFmProbeScript,
  parseFmProbeOutput,
  formatAgentLabel,
  isCaptainAgent
} from "./shared.js";

function findNode(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

// Interactive controls inside window_drag blocks must stop both left and right mouse down
function own(el) {
  return el
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_mouse_down("right", (_e, cx) => cx.stop_propagation());
}

export default class FirstmateCrewMod extends View {
  init(_initProps, cx) {
    this.handle = cx.focus_handle();
    this.role = _initProps?.role || (typeof props === "function" && props()?.role) || "roster";
    this.modeByMachine = {};
    this.probedMachines = {};
    this.collapsedGroups = {};
    this.pressedTab = null;
    this.pendingCommonSpaceBefore = null;
    this.pendingCommonSpaceAt = 0;
    this.frame = 0;
    this.compact = false;
    this.animateCats = true;

    if (checking()) return;

    cx.spawn(async (sCx) => {
      for (;;) {
        const cmd = await nextCommand();
        if (cmd === "toggle-compact") {
          this.compact = !this.compact;
          sCx.notify();
        } else if (cmd === "toggle-animate") {
          this.animateCats = !this.animateCats;
          sCx.notify();
        } else if (cmd === "new-common-space" && this.role === "tabs") {
          const spList = (typeof spaces === "function" && spaces()) || [];
          this.pendingCommonSpaceBefore = new Set(spList.map((s) => s?.id).filter(Boolean));
          this.pendingCommonSpaceAt = Date.now();
          run("space.new", {});
          this.claimNewCommonSpaces();
          sCx.notify();
        } else if (this.role === "tabs" && cmd.startsWith("inspector-")) {
          const raw = shared("fm.inspector");
          const cur = {
            open: raw?.open !== false,
            tab: raw?.tab === "data" || raw?.tab === "changes" ? raw.tab : "bearings",
            syncSeq: Number(raw?.syncSeq || 0)
          };
          let next = null;
          if (cmd === "inspector-toggle") next = { ...cur, open: !cur.open };
          else if (cmd === "inspector-close") next = { ...cur, open: false };
          else if (cmd === "inspector-bearings") next = { ...cur, open: true, tab: "bearings" };
          else if (cmd === "inspector-data") next = { ...cur, open: true, tab: "data" };
          else if (cmd === "inspector-changes") next = { ...cur, open: true, tab: "changes" };
          else if (cmd === "inspector-sync") next = { ...cur, syncSeq: cur.syncSeq + 1 };
          if (next) {
            setShared("fm.inspector", next);
            sCx.notify();
          }
        }
      }
    });

    // Discrete 2-frame pose toggle when crew is working/blocked
    cx.timer.every(900, (tCx) => {
      if (appWindow()?.visible === false) return;
      if (!this.animateCats) return;
      const liveAgents = (typeof agents === "function" && agents()) || [];
      if (liveAgents.some((a) => a?.status === "working" || a?.status === "blocked")) {
        this.frame = (this.frame + 1) % 2;
        tCx.notify();
      }
    });

    if (this.role === "tabs") {
      this.probeMachines(cx);
      cx.timer.every(15000, (tCx) => {
        if (appWindow()?.visible === false) return;
        this.probeMachines(tCx);
      });
    }
  }

  getMergedProbed() {
    const sharedHomes = shared("fm.homes") || {};
    const merged = {};
    for (const [mKey, fmHome] of Object.entries(sharedHomes)) {
      if (fmHome) merged[mKey] = { hasFirstmate: true, fmHome };
    }
    for (const [mKey, info] of Object.entries(this.probedMachines)) {
      if (info?.fmHome) merged[mKey] = info;
    }
    return merged;
  }

  claimNewCommonSpaces() {
    if (!this.pendingCommonSpaceBefore) return;
    if (Date.now() - this.pendingCommonSpaceAt > 5000) {
      this.pendingCommonSpaceBefore = null;
      return;
    }
    const spList = (typeof spaces === "function" && spaces()) || [];
    const liveIds = new Set(spList.map((s) => s?.id).filter(Boolean));
    const added = spList
      .filter((s) => s?.id && !this.pendingCommonSpaceBefore.has(s.id))
      .map((s) => s.id);
    if (added.length === 0) return;

    const existing = Array.isArray(shared("fm.commonSpaces")) ? shared("fm.commonSpaces") : [];
    const next = [...new Set([...existing.filter((id) => liveIds.has(id)), ...added])];
    setShared("fm.commonSpaces", next);
    this.pendingCommonSpaceBefore = null;
  }

  probeMachines(cx) {
    const spList = (typeof spaces === "function" && spaces()) || [];
    const pnList = (typeof panes === "function" && panes()) || [];
    const remoteNames = ((typeof machines === "function" && machines()) || [])
      .map((m) => m?.name)
      .filter(Boolean);
    const allHosts = [undefined, ...remoteNames];

    for (const host of allHosts) {
      const mKey = host || "local";
      const candidates = [];
      for (const sp of spList) {
        if ((sp?.machine || null) !== (host || null)) continue;
        if (sp?.folder) candidates.push(sp.folder);
        for (const p of getSpacePanes(sp, pnList)) {
          if (p?.cwd) candidates.push(p.cwd);
        }
      }

      cx.spawn(async (sCx) => {
        const opts = host ? { on: host, timeout: 6000 } : { timeout: 6000 };
        const script = buildFmProbeScript([...new Set(candidates)]);
        const res = await exec("sh", ["-c", script], opts).catch(() => null);
        if (!res) return;
        const parsed = parseFmProbeOutput(res.stdout);
        if (!parsed.hasFirstmate) return;

        this.modeByMachine[mKey] = parsed.posture;
        this.probedMachines[mKey] = {
          hasFirstmate: true,
          fmHome: parsed.fmHome
        };

        const currentHomes = { ...(shared("fm.homes") || {}) };
        if (currentHomes[mKey] !== parsed.fmHome) {
          currentHomes[mKey] = parsed.fmHome;
          setShared("fm.homes", currentHomes);
        }
        sCx.notify();
      });
    }
  }

  actionButton(id, label, fgColor, p, onClick) {
    return own(div())
      .id(id)
      .flex_none()
      .whitespace_nowrap()
      .cursor_pointer()
      .px(7)
      .py(3)
      .bg(p.chrome)
      .border_1()
      .border_color(p.border)
      .rounded(2)
      .text_size(11)
      .text_color(fgColor)
      .hover((s) => s.bg(p.sel).border_color(p.blue))
      .on_click((e, cx) => {
        cx.stop_propagation();
        onClick(e, cx);
      })
      .child(label);
  }

  mapCrewAction(ag) {
    const st = String(ag?.status || "idle").toLowerCase();
    const title = String(ag?.pane_name || ag?.tab_name || ag?.title || "").toLowerCase();
    if (st === "blocked") return "blocked";
    if (st === "done") return "done";
    if (st === "working") {
      return title.includes("scout") || title.includes("review")
        ? "working-scout"
        : "working-ship";
    }
    return "idle";
  }

  actionLabel(actionId) {
    if (actionId === "blocked") return "NEEDS CAPTAIN";
    if (actionId === "done") return "LANDED";
    if (actionId === "working-scout") return "SCOUTING";
    if (actionId === "working-ship") return "SHIPPING";
    if (actionId === "parked") return "PR REVIEW";
    return "IDLE";
  }

  renderBridge(p, { livePosture, captainAddr, firstSpace, shipCount, blockedCount, doneCount, firstBlocked }) {
    const winInfo = appWindow();
    const zoom = settings()?.zoom || 1;
    const leftInset = winInfo?.platform === "macos" && !winInfo.fullscreen ? Math.ceil(78 / zoom) : 12;
    const postureColor = livePosture === "attended" ? p.green : livePosture === "quiet" ? p.cyan : p.amber;

    const fleetLabel = (label, color) => div()
      .text_size(9).text_color(color).whitespace_nowrap().child(label);

    return v_flex()
      .size_full()
      .bg(p.surface)
      .child(
        h_flex()
          .h(38)
          .flex_none()
          .items_center()
          .pl(leftInset)
          .pr(12)
          .child(div().text_size(14).font_bold().text_color(p.amber).child("FIRSTMATE"))
      )
      .child(
        h_flex()
          .flex_1()
          .items_center()
          .gap(10)
          .px(12)
          .child(
            own(portraitFrame(captainCatElement(livePosture, p.dark, this.frame, 2), 64, p, p.amber))
              .id("bridge-captain")
              .cursor_pointer()
              .hover((s) => s.border_color(p.fg))
              .tooltip("Focus Captain terminal")
              .accessibility_label("Focus Firstmate")
              .on_click(() => {
                if (captainAddr) run("agent.focus", { terminal: captainAddr });
                else if (firstSpace) run("space.select", { id: firstSpace });
              })
          )
          .child(
            v_flex()
              .h(64)
              .flex_1()
              .min_w(0)
              .justify_between()
              .child(
                h_flex()
                  .items_center()
                  .gap(5)
                  .child(div().size(6).flex_none().rounded(1).bg(postureColor))
                  .child(div().text_size(11).font_semibold().whitespace_nowrap()
                    .text_color(postureColor).child(livePosture.toUpperCase()))
              )
              .child(div().text_size(10).text_color(p.muted).child("CAPTAIN"))
              .child(
                h_flex()
                  .items_center()
                  .gap(5)
                  .child(fleetLabel(`${shipCount} SHIP`, shipCount ? p.blue : p.muted))
                  .child(
                    own(fleetLabel(`${blockedCount} ALERT`, blockedCount ? p.amber : p.muted))
                      .id("bridge-alert-pill")
                      .when(Boolean(firstBlocked?.address), (el) => el
                        .font_bold()
                        .cursor_pointer()
                        .on_click(() => run("agent.focus", { terminal: firstBlocked.address })))
                  )
                  .child(fleetLabel(`${doneCount} DONE`, doneCount ? p.green : p.muted))
              )
          )
      );
  }

  renderRoster(p, bridgeOnly = false) {
    const spList = (typeof spaces === "function" && spaces()) || [];
    const agList = (typeof agents === "function" && agents()) || [];
    const tmList = (typeof terminals === "function" && terminals()) || [];
    const pnList = (typeof panes === "function" && panes()) || [];
    const mergedProbed = this.getMergedProbed();
    const commonIds = shared("fm.commonSpaces");

    const ctx = getActiveSpaceContext(spList, pnList, tmList, mergedProbed, {
      focused: typeof focused === "function" ? focused() : null,
      commonSpaceIds: commonIds
    });
    const machKey = ctx.machine || "local";
    const livePosture = this.modeByMachine[machKey] || "attended";
    const orderedAddresses = [];

    const fmSpaces = [];
    const commonSpaces = [];
    for (const sp of spList) {
      const spPanes = getSpacePanes(sp, pnList);
      const spTerms = getSpaceTerminals(sp, tmList, spPanes);
      if (isFirstmateSpace(sp, spTerms, spPanes, mergedProbed, commonIds)) {
        fmSpaces.push({ sp, spTerms });
      } else {
        commonSpaces.push({ sp, spTerms });
      }
    }

    const fmSpaceIds = new Set(fmSpaces.map((e) => e.sp.id));

    // Find Captain primary terminal & fleet summary counters
    let captainAddr = null;
    for (const entry of fmSpaces) {
      const mK = entry.sp.machine || "local";
      const fmH = mergedProbed[mK]?.fmHome || "";
      const tMap = new Map(entry.spTerms.map((t) => [t.address, t]));
      const cap = agList.find(
        (a) => a?.space === entry.sp.id && isCaptainAgent(a, tMap.get(a.address), fmH)
      );
      if (cap?.address) {
        captainAddr = cap.address;
        break;
      }
    }

    let shipCount = 0;
    let blockedCount = 0;
    let doneCount = 0;
    let firstBlocked = null;
    for (const ag of agList) {
      if (!fmSpaceIds.has(ag?.space)) continue;
      if (ag?.status === "working") shipCount++;
      else if (ag?.status === "blocked") {
        blockedCount++;
        if (!firstBlocked) firstBlocked = ag;
      } else if (ag?.status === "done") doneCount++;
    }

    if (bridgeOnly) {
      return this.renderBridge(p, {
        livePosture, captainAddr, firstSpace: fmSpaces[0]?.sp.id,
        shipCount, blockedCount, doneCount, firstBlocked
      });
    }

    const renderSpaceGroup = ({ sp, spTerms }, isFm) => {
      const mKey = sp.machine || "local";
      const fmHome = mergedProbed[mKey]?.fmHome || "";
      const liveMode = this.modeByMachine[mKey] || "attended";

      const termByAddr = new Map(spTerms.map((t) => [t.address, t]));
      const spAgents = agList
        .filter((a) => a?.space === sp.id)
        .sort((a, b) => {
          const aCap = isFm && isCaptainAgent(a, termByAddr.get(a.address), fmHome) ? 0 : 1;
          const bCap = isFm && isCaptainAgent(b, termByAddr.get(b.address), fmHome) ? 0 : 1;
          return aCap - bCap;
        });

      for (const ag of spAgents) {
        if (ag?.address) orderedAddresses.push(ag.address);
      }

      const isSelected = ctx.space?.id === sp.id;
      const groupKey = `${mKey}:${sp.id}`;
      const collapsed = Boolean(this.collapsedGroups[groupKey]);
      const metaLabel = isFm
        ? `${spAgents.length} crew`
        : sp.branch || `${sp.tabs?.length || 0}t`;

      return v_flex()
        .id(`sp-card-${groupKey}`)
        .gap(4)
        .child(
          h_flex()
            .id(`sp-hdr-${groupKey}`)
            .min_w(0)
            .px(4)
            .py(3)
            .items_center()
            .justify_between()
            .gap(4)
            .rounded(2)
            .bg(isSelected ? p.sel : p.canvas)
            .cursor_pointer()
            .hover((s) => s.bg(p.chrome))
            .on_click(() => run("space.select", { id: sp.id }))
            .child(
              h_flex()
                .flex_1()
                .min_w(0)
                .items_center()
                .gap(5)
                .child(
                  div()
                    .id(`fold-${groupKey}`)
                    .flex_none()
                    .px(2)
                    .text_size(11)
                    .text_color(isFm ? p.amber : p.muted)
                    .cursor_pointer()
                    .on_click((_e, cx) => {
                      cx.stop_propagation();
                      this.collapsedGroups[groupKey] = !collapsed;
                      cx.notify();
                    })
                    .child(collapsed ? "▶" : "▼")
                )
                .child(
                  div()
                    .flex_1()
                    .min_w(0)
                    .truncate()
                    .text_size(12)
                    .font_semibold()
                    .text_color(p.fg)
                    .child(sp.name || "workspace")
                )
            )
            .children(
              sp.machine
                ? [
                    div()
                      .flex_none()
                      .px(4)
                      .py(1)
                      .bg(p.chrome)
                      .border_1()
                      .border_color(p.border)
                      .text_size(10)
                      .text_color(p.cyan)
                      .whitespace_nowrap()
                      .child(`SSH:${sp.machine}`)
                  ]
                : [
                    div()
                      .flex_none()
                      .max_w(90)
                      .truncate()
                      .text_size(10)
                      .text_color(p.muted)
                      .whitespace_nowrap()
                      .child(metaLabel)
                  ]
            )
        )
        .children(
          collapsed || (!isFm && spAgents.length === 0)
            ? []
            : spAgents.length === 0
            ? [
                div()
                  .pl(18)
                  .text_size(11)
                  .text_color(p.muted)
                  .cursor_default()
                  .child("└ Helm ready (no active crew)")
              ]
            : spAgents.map((ag, idx) => {
                const term = termByAddr.get(ag.address);
                const captain = isFm && isCaptainAgent(ag, term, fmHome);
                const isChildScout = Boolean(isFm && term?.parent && !captain);
                const branchGlyph = captain ? "★" : isChildScout ? "└" : "├";

                const actionId = this.mapCrewAction(ag);
                const stateColor = captain
                  ? p.amber
                  : actionId === "blocked"
                  ? p.amber
                  : actionId === "done"
                  ? p.green
                  : actionId === "working-scout"
                  ? p.cyan
                  : actionId === "working-ship"
                  ? p.blue
                  : p.muted;

                const label = captain ? "captain/primary" : formatAgentLabel(ag, term);
                const appTag = ag?.app || ag?.program?.key || "";
                const subLabel = captain
                  ? `helm (${liveMode})`
                  : appTag
                  ? `${this.actionLabel(actionId)} · ${appTag}`
                  : this.actionLabel(actionId);

                const spriteScale = this.compact ? 1 : 2;
                const frameSize = this.compact ? 24 : 44;
                const spriteEl = captain
                  ? captainMiniElement(liveMode, p.dark, this.frame, spriteScale)
                  : crewCatElement(
                      ag.address || ag.tab || `${idx}`,
                      actionId,
                      p.dark,
                      this.frame,
                      spriteScale
                    );

                const rowBorder = ag.focused
                  ? p.accent
                  : actionId === "blocked"
                  ? p.amber
                  : p.border;

                return h_flex()
                  .id(`ag-row-${ag.address || idx}`)
                  .min_w(0)
                  .items_center()
                  .gap(5)
                  .px(5)
                  .py(this.compact ? 3 : 5)
                  .bg(ag.focused ? p.sel : p.surface)
                  .border_1()
                  .border_color(rowBorder)
                  .rounded(2)
                  .cursor_pointer()
                  .hover((s) => s.bg(p.sel))
                  .on_click(() => {
                    if (ag.address) run("agent.focus", { terminal: ag.address });
                  })
                  .when(isFm, (row) => row.child(
                    div()
                      .flex_none()
                      .text_size(10)
                      .text_color(captain ? p.amber : p.muted)
                      .whitespace_nowrap()
                      .child(branchGlyph)
                  ))
                  .child(
                    portraitFrame(
                      spriteEl,
                      frameSize,
                      p,
                      actionId === "blocked" ? p.amber : ag.focused ? p.accent : p.border
                    )
                  )
                  .child(
                    v_flex()
                      .flex_1()
                      .min_w(0)
                      .gap(1)
                      .child(
                        div()
                          .min_w(0)
                          .truncate()
                          .text_size(12)
                          .font_semibold()
                          .text_color(p.fg)
                          .child(label)
                      )
                      .child(
                        div()
                          .min_w(0)
                          .truncate()
                          .text_size(10)
                          .text_color(stateColor)
                          .when(actionId === "blocked", (el) => el.font_bold())
                          .child(subLabel)
                      )
                  );
              })
        );
    };

    const el = v_flex()
      .size_full()
      .bg(p.canvas)
      .child(
        v_flex()
          .id("fm-priority-roster")
          .flex_1()
          .min_h(0)
          .p(8)
          .gap(8)
          .overflow_y_scrollbar()
          .on_size_change((size) => {
            const zoom = (typeof settings === "function" && settings()?.zoom) || 1;
            const mainHeight = Math.round(size.height / zoom + 158);
            const prev = Number(shared("fm.viewport.mainHeight") || 0);
            if (mainHeight > 0 && Math.abs(prev - mainHeight) > 4) {
              setShared("fm.viewport.mainHeight", mainHeight);
            }
          })
          .child(
            div()
              .text_size(10)
              .font_semibold()
              .text_color(p.amber)
              .whitespace_nowrap()
              .cursor_default()
              .child(`01 // FIRSTMATE FLEET (${fmSpaces.length})`)
          )
          .children(
            fmSpaces.length === 0
              ? [
                  div()
                    .p(8)
                    .bg(p.surface)
                    .border_1()
                    .border_color(p.border)
                    .text_size(11)
                    .text_color(p.muted)
                    .w_full()
                    .whitespace_normal()
                    .line_height(1.45)
                    .cursor_default()
                    .child(
                      "No Firstmate space active yet. Local & SSH Firstmate spaces automatically pin here."
                    )
                ]
              : fmSpaces.map((entry) => renderSpaceGroup(entry, true))
          )
          .child(
            div()
              .pt(4)
              .text_size(10)
              .font_semibold()
              .text_color(p.muted)
              .whitespace_nowrap()
              .cursor_default()
              .child(`02 // COMMON SPACES (${commonSpaces.length})`)
          )
          .children(commonSpaces.map((entry) => renderSpaceGroup(entry, false)))
      );

    if (typeof setAgentOrder === "function" && orderedAddresses.length > 0) {
      setAgentOrder(orderedAddresses);
    }

    return el;
  }

  // LEFT SIDEBAR FOOTER: HERDR SETTINGS & + ADD MACHINE
  renderSidebarFooter(p) {
    const updateReady = Boolean(
      typeof updates === "function" && updates()?.app?.ready
    );
    const remoteCount = ((typeof machines === "function" && machines()) || []).filter(
      (m) => m?.name
    ).length;

    const footerRow = (id, label, badgeText, hasDot, accentColor, onClick) =>
      h_flex()
        .id(id)
        .h(26)
        .px(8)
        .items_center()
        .justify_between()
        .rounded(2)
        .bg(p.surface)
        .border_1()
        .border_color(p.border)
        .cursor_pointer()
        .hover((s) => s.bg(p.sel).border_color(p.blue))
        .on_click(onClick)
        .child(
          div()
            .text_size(11)
            .font_semibold()
            .text_color(accentColor)
            .whitespace_nowrap()
            .child(label)
        )
        .children(
          hasDot
            ? [div().size(6).bg(p.amber)]
            : badgeText
            ? [
                div()
                  .text_size(10)
                  .text_color(p.cyan)
                  .whitespace_nowrap()
                  .child(badgeText)
              ]
            : []
        );

    return v_flex()
      .size_full()
      .bg(p.chrome)
      .px(8)
      .py(6)
      .gap(4)
      .justify_center()
      .child(
        h_flex()
          .gap(4)
          .child(
            footerRow("footer-settings", "SETTINGS", null, updateReady, p.fg, () =>
              run("app.settings", {})
            ).flex_1()
          )
          .child(
            own(div())
              .id("footer-prefix")
              .h(26)
              .px(7)
              .flex()
              .items_center()
              .justify_center()
              .rounded(2)
              .bg(p.surface)
              .border_1()
              .border_color(p.border)
              .text_size(10)
              .font_semibold()
              .text_color(p.amber)
              .cursor_pointer()
              .tooltip("Herdr TUI Prefix (Ctrl+B)")
              .hover((s) => s.bg(p.sel).border_color(p.amber))
              .on_click(() => run("mod.open", { name: "fm-prefix" }))
              .child("^B")
          )
      )
      .child(
        footerRow(
          "footer-machine",
          "+ ADD MACHINE",
          remoteCount > 0 ? `${remoteCount} SSH` : null,
          false,
          p.cyan,
          () => run("mod.open", { name: "machine-add" })
        )
      );
  }

  // CENTER TOP TAB BAR (34px, window_drag: true)
  renderTabBar(p) {
    this.claimNewCommonSpaces();
    const spList = (typeof spaces === "function" && spaces()) || [];
    const pnList = (typeof panes === "function" && panes()) || [];
    const tmList = (typeof terminals === "function" && terminals()) || [];
    const termByAddr = new Map(tmList.map((t) => [t.address, t]));
    const activeSpace = spList.find((s) => s?.active) || spList[0];
    const tabs = activeSpace?.tabs || [];
    const root = layout();
    const sidebar = findNode(root, "sidebar");
    const inspectorOpen = shared("fm.inspector")?.open !== false;
    const winInfo = (typeof appWindow === "function" && appWindow()) || {};
    const zoom = (typeof settings === "function" && settings()?.zoom) || 1;

    const lightsPadding =
      winInfo?.platform === "macos" && !winInfo?.fullscreen && sidebar?.hidden
        ? Math.max(8, Math.ceil(78 / zoom))
        : 8;

    return h_flex()
      .size_full()
      .min_w(0)
      .pl(lightsPadding)
      .pr(8)
      .gap(4)
      .items_center()
      .bg(p.canvas)
      .child(
        h_flex()
          .min_w(0)
          .items_center()
          .gap(4)
          .overflow_x_scroll()
          .children(
            tabs.map((tab, i) => {
              const lead =
                pnList.find((pn) => pn.tab === tab.id && pn.program?.agent) ||
                pnList.find((pn) => pn.tab === tab.id);
              const leadTerm = lead?.terminal ? termByAddr.get(lead.terminal) : null;
              const label = tab.named
                ? tab.name
                : getCrewTaskId(leadTerm) || lead?.name || leadTerm?.name || lead?.program?.name || tab.name || "shell";
              const stCol =
                tab.status === "blocked"
                  ? p.amber
                  : tab.status === "done"
                  ? p.green
                  : tab.status === "working"
                  ? p.blue
                  : null;
              return own(h_flex())
                .id(`px-tab-${tab.id}`)
                .flex_none()
                .h(24)
                .px(8)
                .gap(6)
                .items_center()
                .rounded(2)
                .bg(tab.active ? p.surface : p.chrome)
                .border_1()
                .border_color(tab.active ? p.accent : p.border)
                .cursor_pointer()
                .hover((s) => s.bg(p.sel))
                .on_mouse_down("left", (e, cx) => {
                  cx.stop_propagation();
                  this.pressedTab = i;
                  if (e.click_count === 2) run("tab.rename", { id: tab.id });
                })
                .on_mouse_up("left", () => {
                  const from = this.pressedTab;
                  this.pressedTab = null;
                  if (from !== null && from !== i && tabs[from]) {
                    run("tab.move", { id: tabs[from].id, index: i + 1 });
                  } else {
                    run("tab.select", { id: tab.id });
                  }
                })
                .on_mouse_down("right", (_e, cx) => {
                  cx.stop_propagation();
                  openOverlay({
                    mod: "menu",
                    kind: "popup",
                    width: 200,
                    props: { tab: "tab", target: { id: tab.id, space: activeSpace?.id } }
                  });
                })
                .children(stCol ? [div().size(6).bg(stCol)] : [])
                .child(
                  div()
                    .max_w(160)
                    .truncate()
                    .whitespace_nowrap()
                    .text_size(12)
                    .text_color(tab.active ? p.fg : p.muted)
                    .child(tab.zoomed ? `${label} Z` : label)
                )
                .children(
                  tab.active
                    ? [
                        own(div())
                          .id(`px-tab-x-${tab.id}`)
                          .text_size(12)
                          .text_color(p.muted)
                          .cursor_pointer()
                          .hover((s) => s.text_color(p.fg))
                          .on_click((_e, cx) => {
                            cx.stop_propagation();
                            run("tab.close", { id: tab.id });
                          })
                          .child("×")
                      ]
                    : []
                );
            })
          )
      )
      .child(
        this.actionButton("px-tab-new", "+", p.amber, p, () =>
          openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 })
        )
      )
      .child(div().flex_1().h_full())
      .child(
        own(h_flex())
          .id("px-toggle-inspector")
          .h(22)
          .px(5)
          .gap(4)
          .flex_none()
          .items_center()
          .justify_center()
          .rounded(2)
          .bg(inspectorOpen ? p.sel : p.chrome)
          .border_1()
          .border_color(inspectorOpen ? p.cyan : p.border)
          .cursor_pointer()
          .tooltip(inspectorOpen ? "Hide inspector (⌘R)" : "Show inspector (⌘R)")
          .accessibility_label(inspectorOpen ? "Hide inspector" : "Show inspector")
          .hover((el) => el.bg(p.sel).border_color(p.cyan))
          .on_click(() => {
            const raw = shared("fm.inspector");
            const cur = {
              open: raw?.open !== false,
              tab: raw?.tab === "data" || raw?.tab === "changes" ? raw.tab : "bearings",
              syncSeq: Number(raw?.syncSeq || 0)
            };
            setShared("fm.inspector", { ...cur, open: !cur.open });
          })
          .child(svg("mods/fm-crew/inspector.svg").size(14)
            .text_color(inspectorOpen ? p.cyan : p.muted))
          .child(div().text_size(9).font_semibold().text_color(inspectorOpen ? p.cyan : p.muted).child("⌘R"))
      )
      .children(
        winInfo?.buttons
          ? [
              this.actionButton("win-min", "_", p.muted, p, () => run("window.minimize", {})),
              this.actionButton("win-max", "[]", p.muted, p, () => run("window.maximize", {})),
              this.actionButton("win-cls", "X", p.red, p, () => run("window.close", {}))
            ]
          : []
      );
  }

  render() {
    const p = palette(theme());
    const modProps = (typeof props === "function" && props()) || {};
    if (modProps.role === "sidebar-top") {
      return this.renderRoster(p, true);
    }
    if (modProps.role === "sidebar-footer") {
      return this.renderSidebarFooter(p);
    }
    if (modProps.role === "tabs") {
      return this.renderTabBar(p);
    }
    const hasFocus = appWindow()?.active && this.handle.is_focused();
    return this.renderRoster(p)
      .track_focus(this.handle)
      .border_1()
      .border_color(hasFocus ? p.accent : "#00000000")
      .when(hasFocus, (panel) => panel.on_window_mouse_up("left", (_event, cx) => cx.notify()))
      .on_mouse_down("left", (_event, cx) => {
        this.handle.focus();
        cx.notify();
      });
  }
}
