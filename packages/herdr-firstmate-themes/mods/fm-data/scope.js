import { exec, focused, panes, run, shared, spaces, terminals } from "herdr";
import {
  buildFmProbeScript,
  buildTaskDataDirScript,
  formatDisplayRoot,
  getActiveSpaceContext,
  parseFmProbeOutput
} from "./shared.js";

export class FileScope {
  homes = new Map();
  pendingHomes = new Set();
  taskDirs = new Map();
  pendingTaskDirs = new Set();

  active() {
    const sharedHomes = shared("fm.homes") || {};
    const probed = {};
    for (const [machine, fmHome] of Object.entries(sharedHomes)) {
      if (fmHome) probed[machine] = { fmHome };
    }
    for (const [machine, fmHome] of this.homes) {
      if (fmHome) probed[machine] = { fmHome };
    }
    return getActiveSpaceContext(spaces(), panes(), terminals(), probed, {
      focused: focused(),
      commonSpaceIds: shared("fm.commonSpaces")
    });
  }

  location(native) {
    const ctx = this.active();
    if (!ctx.isFirstmate) {
      return {
        ...native,
        title: "Files",
        displayRoot: formatDisplayRoot(native.cwd)
      };
    }

    const machine = ctx.machine || "local";
    const fmHome = this.homes.get(machine) || shared("fm.homes")?.[machine] || "";
    if (ctx.crewTaskId) {
      const key = `${machine}\0${fmHome}\0${ctx.crewTaskId}`;
      const cached = fmHome ? this.taskDirs.get(key) : null;
      const taskDir = cached?.path || "";
      return {
        ...native,
        on: ctx.machine ?? null,
        cwd: taskDir || "",
        title: "FM Data",
        displayRoot: taskDir
          ? formatDisplayRoot(taskDir, fmHome)
          : `data/${ctx.crewTaskId}`
      };
    }

    return {
      ...native,
      on: ctx.machine ?? null,
      cwd: fmHome,
      title: "FM Data",
      displayRoot: formatDisplayRoot(fmHome, fmHome)
    };
  }

  resolveTaskDir(cx, machine, remoteOn, fmHome, taskId) {
    if (!fmHome || !taskId) return;
    const key = `${machine}\0${fmHome}\0${taskId}`;
    const existing = this.taskDirs.get(key);
    const now = Date.now();
    // Re-check fallback hits after 10s in case the crew task folder is created right after launch.
    if (existing && (!existing.isFallback || now - existing.checkedAt < 10000)) return;
    if (this.pendingTaskDirs.has(key)) return;

    this.pendingTaskDirs.add(key);
    cx.spawn(async (cx) => {
      try {
        const res = await exec(
          "sh",
          ["-c", buildTaskDataDirScript(), "fm-task-dir", fmHome, taskId],
          { on: remoteOn, timeout: 6000 }
        ).catch(() => null);
        const resolved = (res?.stdout || "").trim().replace(/\/+$/, "");
        if (resolved) {
          const normHome = fmHome.replace(/\/+$/, "");
          const isFallback = resolved === normHome || resolved === `${normHome}/data`;
          this.taskDirs.set(key, { path: resolved, isFallback, checkedAt: Date.now() });
        }
      } finally {
        this.pendingTaskDirs.delete(key);
        cx.notify();
      }
    });
  }

  resolve(cx, native) {
    const ctx = this.active();
    if (!ctx.isFirstmate) return;
    const machine = ctx.machine || "local";
    const knownHome = this.homes.get(machine) || "";

    if (!this.homes.has(machine) && !this.pendingHomes.has(machine)) {
      this.pendingHomes.add(machine);
      const taskId = ctx.crewTaskId;
      const remoteOn = ctx.machine;
      cx.spawn(async (cx) => {
        try {
          const probe = buildFmProbeScript([native.cwd, ctx.space?.folder]);
          const result = await exec("sh", ["-c", probe], {
            on: remoteOn, cwd: native.cwd || undefined, timeout: 6000
          }).catch(() => null);
          const fallback = shared("fm.homes")?.[machine];
          const home = (parseFmProbeOutput(result?.stdout).fmHome || fallback || "").replace(/\/+$/, "");
          if (home) {
            this.homes.set(machine, home);
            if (taskId) {
              const key = `${machine}\0${home}\0${taskId}`;
              if (!this.pendingTaskDirs.has(key)) {
                this.pendingTaskDirs.add(key);
                try {
                  const res = await exec(
                    "sh",
                    ["-c", buildTaskDataDirScript(), "fm-task-dir", home, taskId],
                    { on: remoteOn, timeout: 6000 }
                  ).catch(() => null);
                  const resolved = (res?.stdout || "").trim().replace(/\/+$/, "");
                  if (resolved) {
                    const isFallback = resolved === home || resolved === `${home}/data`;
                    this.taskDirs.set(key, { path: resolved, isFallback, checkedAt: Date.now() });
                  }
                } finally {
                  this.pendingTaskDirs.delete(key);
                }
              }
            }
          }
        } finally {
          this.pendingHomes.delete(machine);
          cx.notify();
        }
      });
      return;
    }

    const effectiveHome = knownHome || shared("fm.homes")?.[machine] || "";
    if (effectiveHome && ctx.crewTaskId) {
      this.resolveTaskDir(cx, machine, ctx.machine, effectiveHome, ctx.crewTaskId);
    }
  }

  openFile(root, path, on) {
    const matchingSpaces = spaces().filter((space) => (space.machine ?? null) === on);
    const focusedSpace = focused()?.space;
    const target = matchingSpaces.find((space) => space.active)
      || matchingSpaces.find((space) => space.id === focusedSpace)
      || matchingSpaces[0];
    if (!target) return;

    run("tab.new", {
      space: target.id,
      folder: root,
      name: path.split("/").pop(),
      argv: ["nvim", "--", root.replace(/\/$/, "") + "/" + path]
    });
  }
}
