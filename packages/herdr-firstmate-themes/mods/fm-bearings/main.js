import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import {
  theme,
  spaces,
  panes,
  agents,
  terminals,
  focused,
  exec,
  readTextFile,
  watchFolder,
  checking,
  nextCommand,
  shared,
  window as appWindow,
  run
} from "herdr";
import { captainMiniElement, crewCatElement, portraitFrame } from "./sprites.js";
import {
  palette,
  getSpacePanes,
  getSpaceTerminals,
  isFirstmateSpace,
  getActiveSpaceContext,
  buildFmProbeScript,
  parseFmProbeOutput,
  formatAgentLabel,
  formatDisplayRoot,
  isCaptainAgent,
  openInNvim,
  parseGitChanges,
  parseBacklogMarkdown
} from "./shared.js";

export default class FirstmateBearingsMod extends View {
  init(_initProps, cx) {
    this.handle = cx.focus_handle();
    this.includePrs = true;
    this.collapsedSections = new Set();
    this.frame = 0;
    this.cacheByMachine = {};
    this.probedByMachine = {};
    this.localWatch = null;
    this.watchedLocalDir = null;

    if (checking()) return;

    if (!_initProps?.embedded) {
      cx.spawn(async (sCx) => {
        for (;;) {
          const cmd = await nextCommand();
          if (cmd === "sync-bearings") {
            this.syncActiveMachine(sCx, true);
          }
        }
      });
    }

    cx.timer.every(900, (tCx) => {
      if (appWindow()?.visible === false) return;
      const ags = (typeof agents === "function" && agents()) || [];
      if (ags.some((a) => a?.status === "working" || a?.status === "blocked")) {
        this.frame = (this.frame + 1) % 2;
        tCx.notify();
      }
    });

    cx.timer.every(14000, (tCx) => {
      if (appWindow()?.visible === false) return;
      this.syncActiveMachine(tCx, false);
    });
  }

  ensureLocalWatch(fmHome, cx) {
    if (!fmHome || typeof watchFolder !== "function") return;
    const dataDir = `${fmHome.replace(/\/+$/, "")}/data`;
    if (this.watchedLocalDir === dataDir) return;
    this.watchedLocalDir = dataDir;
    if (this.localWatch && typeof this.localWatch.cancel === "function") {
      this.localWatch.cancel();
    }

    cx.spawn(async (sCx) => {
      while (this.watchedLocalDir === dataDir) {
        this.localWatch = watchFolder(dataDir);
        const ev = await this.localWatch.catch(() => []);
        if (!ev || ev.length === 0) break;
        this.syncActiveMachine(sCx, false);
      }
    });
  }

  syncActiveMachine(cx, forcePr) {
    const spList = (typeof spaces === "function" && spaces()) || [];
    const pnList = (typeof panes === "function" && panes()) || [];
    const tmList = (typeof terminals === "function" && terminals()) || [];
    const ctx = getActiveSpaceContext(spList, pnList, tmList, this.probedByMachine, {
      focused: typeof focused === "function" ? focused() : null,
      commonSpaceIds: shared("fm.commonSpaces")
    });
    this.syncMachineData(ctx.machine, cx, forcePr, ctx.cwd);
  }

  syncMachineData(machine, cx, forcePr = false, fallbackCwd = "~") {
    const mKey = machine || "local";
    const spList = (typeof spaces === "function" && spaces()) || [];
    const pnList = (typeof panes === "function" && panes()) || [];
    const prev = this.cacheByMachine[mKey] || {
      fmHome: "",
      posture: "attended",
      inFlight: [],
      backlog: [],
      holds: [],
      done: [],
      prs: [],
      gitStatus: [],
      syncedLabel: "",
      lastPrAt: 0
    };

    const candidates = [fallbackCwd];
    for (const sp of spList) {
      if ((sp?.machine || null) !== (machine || null)) continue;
      if (sp?.folder) candidates.push(sp.folder);
      for (const p of getSpacePanes(sp, pnList)) {
        if (p?.cwd) candidates.push(p.cwd);
      }
    }

    cx.spawn(async (sCx) => {
      const rOpts = machine ? { on: machine } : {};
      const eOpts = machine
        ? { on: machine, cwd: fallbackCwd, timeout: 8000 }
        : { cwd: fallbackCwd, timeout: 8000 };

      let fmHome = shared("fm.homes")?.[mKey] || prev.fmHome || "";
      let posture = prev.posture || "attended";

      const probeRes = await exec(
        "sh",
        ["-c", buildFmProbeScript([...new Set(candidates)])],
        machine ? { on: machine, timeout: 6000 } : { timeout: 6000 }
      ).catch(() => null);

      if (probeRes) {
        const parsed = parseFmProbeOutput(probeRes.stdout);
        if (parsed.fmHome) fmHome = parsed.fmHome;
        posture = parsed.posture;
      }

      if (fmHome) {
        this.probedByMachine[mKey] = { hasFirstmate: true, fmHome };
        if (!machine) this.ensureLocalWatch(fmHome, sCx);
      }

      let backlogPath = "";
      let parsedBacklog = { inFlight: [], backlog: [], holds: [], done: [] };
      if (fmHome) {
        const cleanHome = fmHome.replace(/\/+$/, "");
        const path = `${cleanHome}/data/backlog.md`;
        const backlogMd = await readTextFile(path, rOpts).catch(() => null);
        if (backlogMd != null) {
          backlogPath = path;
          parsedBacklog = parseBacklogMarkdown(backlogMd);
        }
      }

      let prs = prev.prs;
      let lastPrAt = prev.lastPrAt;
      if (this.includePrs && (forcePr || Date.now() - lastPrAt > 120000)) {
        lastPrAt = Date.now();
        const ghRes = await exec(
          "gh",
          [
            "pr",
            "list",
            "--author",
            "@me",
            "--limit",
            "8",
            "--json",
            "number,title,reviewDecision,isDraft"
          ],
          eOpts
        ).catch(() => ({ stdout: "[]" }));
        try {
          prs = JSON.parse(ghRes?.stdout || "[]");
        } catch {
          prs = [];
        }
      }

      const top = await exec("git", ["rev-parse", "--show-toplevel"], eOpts).catch(() => null);
      const gitRoot = top?.code === 0 ? top.stdout.replace(/\r?\n$/, "") : "";
      const gitRes = gitRoot
        ? await exec("git", ["status", "--porcelain=v1", "-z", "--untracked-files=all"], eOpts).catch(() => null)
        : null;
      const gitStatus = parseGitChanges(gitRes?.stdout || "", gitRoot).slice(0, 12);

      const now = new Date();
      const pad2 = (n) => String(n).padStart(2, "0");
      const syncedLabel = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;

      this.cacheByMachine[mKey] = {
        fmHome,
        backlogPath,
        gitCwd: fallbackCwd,
        posture,
        inFlight: parsedBacklog.inFlight.slice(0, 8),
        backlog: parsedBacklog.backlog.slice(0, 10),
        holds: parsedBacklog.holds.slice(0, 6),
        done: parsedBacklog.done.slice(0, 8),
        prs,
        lastPrAt,
        syncedLabel,
        gitStatus
      };
      sCx.notify();
    });
  }

  button(id, label, p, onClick) {
    return div().id(id).flex_none().px(7).py(3)
      .bg(p.chrome).border_1().border_color(p.border).rounded(2)
      .text_size(11).text_color(p.fg).cursor_pointer().hover((el) => el.bg(p.sel))
      .on_click((_e, cx) => onClick(cx)).child(label);
  }

  editButton(id, path, ctx, p) {
    return this.button(id, "Edit", p, () => openInNvim({ path, ctx, run }));
  }

  section(id, title, count, color, p, rows) {
    const collapsed = this.collapsedSections.has(id);
    const header = h_flex()
      .id(`br-section-${id}`)
      .items_center()
      .justify_between()
      .gap(6)
      .px(8)
      .py(6)
      .bg(p.chrome)
      .border_1()
      .border_color(p.border)
      .rounded(2)
      .cursor_pointer()
      .hover((el) => el.bg(p.sel))
      .accessibility_label(`${collapsed ? "Expand" : "Collapse"} ${title}`)
      .on_click((_e, cx) => {
        if (collapsed) this.collapsedSections.delete(id);
        else this.collapsedSections.add(id);
        cx.notify();
      })
      .child(div().flex_none().text_size(11).text_color(color).child(collapsed ? "▸" : "▾"))
      .child(
        div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(11)
          .font_semibold()
          .text_color(color)
          .child(title)
      )
      .child(
        div()
          .flex_none()
          .whitespace_nowrap()
          .text_size(11)
          .font_bold()
          .text_color(p.fg)
          .child(`${count}`)
      );
    return v_flex().gap(5).child(header).children(collapsed ? [] : rows);
  }

  badge(label, color, p, borderColor = p.border) {
    return div()
      .flex_none()
      .px(4)
      .py(1)
      .bg(p.chrome)
      .border_1()
      .border_color(borderColor)
      .rounded(2)
      .text_size(9)
      .font_semibold()
      .text_color(color)
      .whitespace_nowrap()
      .child(label);
  }

  backlogCard(id, item, p, opts = {}) {
    const { isHold = false, liveAgent = null } = opts;
    const slug = item.title.split(/\s+-\s+/)[0]?.trim() || "";
    const hasSlug = slug && item.title.includes(" - ");
    const headline = hasSlug ? item.title.slice(slug.length + 3).trim() : item.title;
    const st = String(liveAgent?.status || "").toLowerCase();
    const statusTag = !liveAgent
      ? null
      : st === "blocked"
      ? { label: "ALERT", color: p.amber }
      : st === "done"
      ? { label: "DONE", color: p.green }
      : st === "working"
      ? { label: "SHIP", color: p.blue }
      : { label: "IDLE", color: p.muted };

    return v_flex()
      .id(id)
      .px(8)
      .py(6)
      .gap(4)
      .bg(p.surface)
      .border_1()
      .border_color(isHold || st === "blocked" ? p.amber : p.border)
      .rounded(2)
      .when(Boolean(liveAgent?.address), (el) => el
        .cursor_pointer()
        .hover((s) => s.bg(p.sel))
        .on_click(() => run("agent.focus", { terminal: liveAgent.address })))
      .when(!liveAgent?.address, (el) => el.cursor_default())
      .when(Boolean(hasSlug || isHold || item.repo || item.kind || statusTag), (el) => el.child(
        h_flex()
          .min_w(0)
          .items_center()
          .justify_between()
          .gap(4)
          .child(
            h_flex()
              .flex_1()
              .min_w(0)
              .items_center()
              .gap(4)
              .children(isHold ? [this.badge("HOLD", p.amber, p, p.amber)] : [])
              .children(hasSlug ? [
                div()
                  .flex_1()
                  .min_w(0)
                  .truncate()
                  .text_size(10)
                  .font_semibold()
                  .text_color(isHold ? p.amber : p.cyan)
                  .child(slug)
              ] : [])
          )
          .child(
            h_flex()
              .flex_none()
              .items_center()
              .gap(3)
              .children(item.repo ? [this.badge(item.repo, p.muted, p)] : [])
              .children(item.kind ? [this.badge(item.kind.toUpperCase(), p.blue, p)] : [])
              .children(statusTag ? [this.badge(statusTag.label, statusTag.color, p, statusTag.color)] : [])
          )
      ))
      .child(
        div()
          .text_size(11)
          .text_color(isHold && !hasSlug ? p.amber : p.fg)
          .w_full()
          .whitespace_normal()
          .line_height(1.4)
          .child(headline || item.title)
      );
  }

  renderCommonWorkspacePanel(ctx, data, p, agList) {
    const gitStatus = data.gitCwd === ctx.cwd ? data.gitStatus : [];
    const spaceAgents = agList.filter((a) => !ctx.space || a?.space === ctx.space.id);
    const termByAddr = new Map(ctx.spaceTerms.map((t) => [t.address, t]));
    const shortCwd = formatDisplayRoot(ctx.cwd);

    return this.focusPanel(v_flex(), p)
      .id("common-pixel-inspector")
      .size_full()
      .p(12)
      .gap(8)
      .bg(p.canvas)
      .overflow_y_scrollbar()
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .gap(8)
          .p(8)
          .bg(p.surface)
          .border_1()
          .border_color(p.border)
          .rounded(2)
          .cursor_default()
          .child(
            h_flex()
              .flex_1()
              .min_w(0)
              .items_center()
              .gap(8)
              .child(
                portraitFrame(
                  crewCatElement(
                    ctx.space?.name || "common",
                    spaceAgents.some((a) => a?.status === "working") ? "working-scout" : "idle",
                    p.dark,
                    this.frame,
                    2
                  ),
                  44,
                  p,
                  p.border
                )
              )
              .child(
                v_flex()
                  .flex_1()
                  .min_w(0)
                  .gap(2)
                  .child(
                    div()
                      .min_w(0)
                      .truncate()
                      .text_size(13)
                      .font_semibold()
                      .text_color(p.fg)
                      .child(ctx.space?.name || "Common Space")
                  )
                  .child(
                    h_flex()
                      .min_w(0)
                      .items_center()
                      .gap(5)
                      .child(
                        div()
                          .flex_1()
                          .min_w(0)
                          .truncate()
                          .text_size(10)
                          .text_color(p.muted)
                          .child(ctx.machine ? `SSH:${ctx.machine} · ${shortCwd || "~"}` : (shortCwd || "Local"))
                      )
                      .when(Boolean(ctx.branch), (el) => el.child(this.badge(ctx.branch, p.cyan, p)))
                  )
              )
          )
      )
      .child(this.section("space-agents", "SPACE AGENTS & TERMINALS", spaceAgents.length, p.blue, p,
        spaceAgents.length === 0
          ? [
              div()
                .px(8)
                .py(6)
                .bg(p.surface)
                .border_1()
                .border_color(p.border)
                .text_size(11)
                .text_color(p.muted)
                .w_full()
                .whitespace_normal()
                .line_height(1.45)
                .cursor_default()
                .child("No active coding agents in this space.")
            ]
          : spaceAgents.map((ag, i) =>
              h_flex()
                .id(`cm-ag-${i}`)
                .min_w(0)
                .items_center()
                .justify_between()
                .gap(6)
                .px(8)
                .py(6)
                .bg(p.surface)
                .border_1()
                .border_color(p.border)
                .rounded(2)
                .cursor_pointer()
                .hover((s) => s.bg(p.sel))
                .on_click(() => ag.address && run("agent.focus", { terminal: ag.address }))
                .child(
                  div()
                    .flex_1()
                    .min_w(0)
                    .truncate()
                    .text_size(12)
                    .text_color(p.fg)
                    .child(formatAgentLabel(ag, termByAddr.get(ag.address)))
                )
                .child(
                  div()
                    .flex_none()
                    .whitespace_nowrap()
                    .text_size(10)
                    .font_bold()
                    .text_color(p.amber)
                    .child(String(ag.status || "idle").toUpperCase())
                )
            )
      ))
      .child(this.section("working-tree", "WORKING TREE CHANGES", gitStatus.length, p.cyan, p,
        gitStatus.length === 0
          ? [
              div()
                .px(8)
                .py(6)
                .bg(p.surface)
                .border_1()
                .border_color(p.border)
                .text_size(11)
                .text_color(p.muted)
                .w_full()
                .whitespace_normal()
                .line_height(1.45)
                .cursor_default()
                .child("Working tree clean (or not a git repo).")
            ]
          : gitStatus.map((entry, idx) =>
              h_flex()
                .items_center()
                .gap(6)
                .id(`cm-git-${idx}`)
                .px(8)
                .py(6)
                .bg(p.surface)
                .border_1()
                .border_color(p.border)
                .text_size(11)
                .text_color(p.fg)
                .w_full()
                .whitespace_normal()
                .line_height(1.45)
                .cursor_default()
                .child(div().flex_1().min_w(0).whitespace_normal().child(entry.label))
                .when(Boolean(entry.editPath), (row) =>
                  row.child(this.editButton(`br-edit-git-${idx}`, entry.editPath, ctx, p))
                )
            )
      ));
  }

  focusPanel(panel, p) {
    const hasFocus = appWindow()?.active && this.handle.is_focused();
    return panel.track_focus(this.handle)
      .border_1()
      .border_color(hasFocus ? p.accent : "#00000000")
      .when(hasFocus, (el) => el.on_window_mouse_up("left", (_event, cx) => cx.notify()))
      .on_mouse_down("left", (_event, cx) => {
        this.handle.focus();
        cx.notify();
      });
  }

  render(cx) {
    const p = palette(theme());
    const spList = (typeof spaces === "function" && spaces()) || [];
    const pnList = (typeof panes === "function" && panes()) || [];
    const tmList = (typeof terminals === "function" && terminals()) || [];
    const agList = (typeof agents === "function" && agents()) || [];

    const ctx = getActiveSpaceContext(spList, pnList, tmList, this.probedByMachine, {
      focused: typeof focused === "function" ? focused() : null,
      commonSpaceIds: shared("fm.commonSpaces")
    });
    const mKey = ctx.machine || "local";
    const location = JSON.stringify([ctx.space?.id, ctx.cwd]);
    if (!checking() && location !== this.location) {
      this.location = location;
      this.syncMachineData(ctx.machine, cx, false, ctx.cwd);
    }
    const data = this.cacheByMachine[mKey] || {
      fmHome: shared("fm.homes")?.[mKey] || "",
      posture: "attended",
      inFlight: [],
      backlog: [],
      holds: [],
      done: [],
      prs: [],
      syncedLabel: "",
      gitStatus: []
    };

    if (!ctx.isFirstmate) {
      return this.renderCommonWorkspacePanel(ctx, data, p, agList);
    }

    const commonIds = shared("fm.commonSpaces");
    const termByAddr = new Map(tmList.map((t) => [t.address, t]));
    const fmSpaceIds = new Set(
      spList
        .filter((sp) => {
          if ((sp?.machine || "local") !== mKey) return false;
          const spPanes = getSpacePanes(sp, pnList);
          const spTerms = getSpaceTerminals(sp, tmList, spPanes);
          return isFirstmateSpace(sp, spTerms, spPanes, this.probedByMachine, commonIds);
        })
        .map((sp) => sp.id)
    );
    const machineAgents = agList.filter((a) => fmSpaceIds.has(a?.space));
    const blockers = machineAgents.filter((a) => a?.status === "blocked");
    const agentBySlug = new Map();
    for (const a of machineAgents) {
      const lbl = formatAgentLabel(a, termByAddr.get(a.address)).toLowerCase();
      if (lbl && !agentBySlug.has(lbl)) agentBySlug.set(lbl, a);
    }

    return this.focusPanel(v_flex(), p)
      .id("fm-bearings-panel")
      .size_full()
      .p(12)
      .gap(8)
      .bg(p.canvas)
      .overflow_y_scrollbar()
      .child(
        h_flex()
          .items_center()
          .justify_between()
          .gap(4)
          .child(
            h_flex()
              .gap(4)
              .child(
                div()
                  .id("br-pr-btn")
                  .px(7)
                  .py(3)
                  .bg(this.includePrs ? p.sel : p.chrome)
                  .border_1()
                  .border_color(this.includePrs ? p.amber : p.border)
                  .rounded(2)
                  .text_size(11)
                  .text_color(this.includePrs ? p.amber : p.muted)
                  .whitespace_nowrap()
                  .cursor_pointer()
                  .hover((s) => s.bg(p.sel))
                  .on_click((_e, cx) => {
                    this.includePrs = !this.includePrs;
                    this.syncMachineData(ctx.machine, cx, true, ctx.cwd);
                  })
                  .child(this.includePrs ? "PRs: ON" : "PRs: OFF")
              )
              .child(
                div()
                  .id("br-sync-btn")
                  .px(7)
                  .py(3)
                  .bg(p.chrome)
                  .border_1()
                  .border_color(p.border)
                  .rounded(2)
                  .text_size(11)
                  .text_color(p.fg)
                  .whitespace_nowrap()
                  .cursor_pointer()
                  .hover((s) => s.bg(p.sel).border_color(p.blue))
                  .on_click((_e, cx) => this.syncMachineData(ctx.machine, cx, true, ctx.cwd))
                  .child(ctx.machine ? `SYNC (${ctx.machine})` : "SYNC")
              )
              .when(Boolean(data.backlogPath), (bar) =>
                bar.child(this.button("br-edit-backlog", "Backlog ↗", p, () =>
                  openInNvim({ path: data.backlogPath, ctx, run })
                ))
              )
          )
          .child(
            div()
              .text_size(10)
              .text_color(p.muted)
              .whitespace_nowrap()
              .cursor_default()
              .child(data.syncedLabel ? `${data.syncedLabel}` : "syncing...")
          )
      )
      .when(blockers.length === 0, (panel) =>
        panel.child(
          h_flex()
            .id("br-deck-clear")
            .items_center()
            .justify_between()
            .px(8)
            .py(5)
            .bg(p.surface)
            .border_1()
            .border_color(p.border)
            .rounded(2)
            .text_size(11)
            .text_color(p.green)
            .cursor_default()
            .child("✓ Deck clear")
            .child(div().text_size(10).text_color(p.muted).child("0 blockers"))
        )
      )
      .when(blockers.length > 0, (panel) => panel.child(
        this.section("decisions", "OPEN DECISIONS & BLOCKERS", blockers.length, p.amber, p,
          blockers.map((b, i) => {
            const term = termByAddr.get(b.address);
            const captain = isCaptainAgent(b, term, data.fmHome);
            return h_flex()
              .id(`blk-${i}`)
              .min_w(0)
              .items_center()
              .gap(8)
              .p(6)
              .bg(p.surface)
              .border_1()
              .border_color(p.amber)
              .rounded(2)
              .cursor_pointer()
              .hover((s) => s.bg(p.sel))
              .on_click(() => b.address && run("agent.focus", { terminal: b.address }))
              .child(
                portraitFrame(
                  captain
                    ? captainMiniElement(data.posture, p.dark, this.frame, 2)
                    : crewCatElement(b.address || `${i}`, "blocked", p.dark, this.frame, 2),
                  44,
                  p,
                  p.amber
                )
              )
              .child(
                v_flex()
                  .flex_1()
                  .min_w(0)
                  .gap(2)
                  .child(
                    div()
                      .min_w(0)
                      .truncate()
                      .text_size(12)
                      .font_bold()
                      .text_color(p.amber)
                      .child(formatAgentLabel(b, term))
                  )
                  .child(
                    div()
                      .text_size(11)
                      .text_color(p.fg)
                      .w_full()
                      .whitespace_normal()
                      .line_height(1.4)
                      .child("Needs Captain input — click to focus terminal")
                  )
              );
          })
        )
      ))
      .when(data.prs.length > 0, (panel) => panel.child(this.section(
        "prs", "OPEN PULL REQUESTS", data.prs.length, p.purple, p,
        data.prs.map((pr) =>
          h_flex()
            .id(`pr-${pr.number}`)
            .min_w(0)
            .items_center()
            .justify_between()
            .gap(6)
            .px(8)
            .py(6)
            .bg(p.surface)
            .border_1()
            .border_color(p.border)
            .rounded(2)
            .cursor_default()
            .child(
              div()
                .flex_1()
                .min_w(0)
                .truncate()
                .text_size(12)
                .text_color(p.fg)
                .child(`#${pr.number} ${pr.title}`)
            )
            .child(
              div()
                .flex_none()
                .whitespace_nowrap()
                .text_size(10)
                .font_bold()
                .text_color(p.purple)
                .child(pr.isDraft ? "DRAFT" : pr.reviewDecision || "OPEN")
            )
        )
      )))
      .when(data.inFlight.length > 0, (panel) => panel.child(this.section(
        "backlog", "IN-FLIGHT BACKLOG", data.inFlight.length, p.blue, p,
        data.inFlight.map((item, i) => {
          const slug = item.title.split(/\s+-\s+/)[0]?.trim().toLowerCase() || "";
          const liveAgent = slug ? agentBySlug.get(slug) || null : null;
          return this.backlogCard(`inf-${i}`, item, p, { isHold: item.isHold, liveAgent });
        })
      )))
      .child(this.section("queued", "QUEUED & HOLDS", data.backlog.length + data.holds.length, p.cyan, p, [
        ...data.holds.map((item, i) => this.backlogCard(`hold-${i}`, item, p, { isHold: true })),
        ...data.backlog.map((item, i) => this.backlogCard(`bl-${i}`, item, p))
      ]))
      .child(this.section("done", "RECENT DONE", data.done.length, p.green, p,
        data.done.map((item, i) =>
          div()
            .id(`dn-${i}`)
            .px(8)
            .py(6)
            .bg(p.surface)
            .border_1()
            .border_color(p.border)
            .rounded(2)
            .text_size(11)
            .text_color(p.green)
            .w_full()
            .whitespace_normal()
            .line_height(1.45)
            .cursor_default()
            .child(`✓ ${item.title}`)
        )
      ));
  }
}
