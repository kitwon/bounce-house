#!/usr/bin/env node
// Evaluate synchronous JavaScript and capture logs from an iOS Safari page over
// WebKit's Inspector protocol.
//
//   node webkit-control.mjs <proxyBase|wsUrl> <expression> [--target <id>]
//   node webkit-control.mjs <proxyBase|wsUrl> --list
//   node webkit-control.mjs <proxyBase|wsUrl> --console [--seconds N] [--eval <expr>] [--json] [--filter <substr>]
//   node webkit-control.mjs <proxyBase|wsUrl> --domains
//
// --console enables WebKit's Console domain: the page's buffered console messages
// arrive first, then live ones. Exit 4 means nothing was captured in the window.
// --domains probes which protocol domains this device/build actually exposes —
// never assume a domain exists because a desktop browser or an older device had it.
//
// <proxyBase> is e.g. http://127.0.0.1:19222 — the script resolves /json itself.
// On a multi-page proxy, --list reports each native WebKit target id and --target
// searches the per-page sockets until Target.targetCreated confirms that id.
// The outer WebKit socket accepts only the Target domain; every real call is
// nested inside Target.sendMessageToTarget.

const args = process.argv.slice(2);
const [base, expression] = args;
const opt = (name, fallback = null) => (args.includes(name) ? (args[args.indexOf(name) + 1] ?? true) : fallback);
const listOnly = expression === '--list' || args.includes('--list');
const consoleMode = expression === '--console' || args.includes('--console');
const domainsMode = expression === '--domains' || args.includes('--domains');
const targetFlag = opt('--target');
const seconds = Number(opt('--seconds', 30));
const evalExpr = opt('--eval');
const asJson = args.includes('--json');
const filter = opt('--filter');

if (!base || (!expression && !listOnly && !consoleMode && !domainsMode)) {
  console.error('usage: webkit-control.mjs <proxyBase|wsUrl> <expression>|--list|--console|--domains [--seconds N] [--eval <expr>] [--json] [--filter <s>]');
  process.exit(2);
}

// Candidate domains with a harmless probe command each. `enable` where it exists,
// otherwise a read-only call — some WebKit domains have no enable command.
const DOMAIN_PROBES = {
  Runtime: ['enable', {}], Console: ['enable', {}], Log: ['enable', {}], Page: ['enable', {}],
  DOM: ['getDocument', { depth: 0 }], CSS: ['enable', {}], Network: ['enable', {}],
  Debugger: ['enable', {}], Timeline: ['enable', {}], Heap: ['enable', {}], Memory: ['enable', {}],
  Inspector: ['enable', {}], Worker: ['enable', {}], Animation: ['enable', {}],
  LayerTree: ['enable', {}], IndexedDB: ['enable', {}], DOMStorage: ['enable', {}],
  Emulation: ['enable', {}], Schema: ['getDomains', {}],
};

const INSPECTOR_TIMEOUT_MS = 20000;

// Failure modes here are the same ones the preflight reports, so name them.
async function resolvePages(input) {
  if (input.startsWith('ws://') || input.startsWith('wss://')) {
    return { pages: [{ webSocketDebuggerUrl: input }] };
  }
  const base = input.replace(/\/json\/?$/, '').replace(/\/$/, '');
  let res;
  try {
    res = await fetch(`${base}/json`);
  } catch (err) {
    return { error: `cannot reach ${base}/json (${err.cause?.code ?? err.message}) — is ios_webkit_debug_proxy running on that port?` };
  }
  if (!res.ok) return { error: `${base}/json returned HTTP ${res.status}` };
  let body;
  try {
    body = await res.json();
  } catch {
    return { error: `${base}/json did not return JSON — wrong port, or not an ios_webkit_debug_proxy endpoint` };
  }
  if (body && !Array.isArray(body) && body.error) {
    return { error: `proxy reported "${body.error}" — no inspectable page target` };
  }
  const pages = Array.isArray(body) ? body : [body];
  if (pages.length === 0) {
    return { error: 'proxy returned an empty target list — device reachable, no inspectable Safari page' };
  }
  const inspectable = pages.filter(page => page?.webSocketDebuggerUrl);
  if (inspectable.length === 0) return { error: 'target list has no webSocketDebuggerUrl field' };
  return { pages: inspectable };
}

function connectToPage(page, timeoutMs) {
  return new Promise((resolve, reject) => {
    if (timeoutMs <= 0) {
      reject(Object.assign(new Error('TIMEOUT: no response from the device in 20s'), { exitCode: 4 }));
      return;
    }

    const ws = new WebSocket(page.webSocketDebuggerUrl);
    let nextId = 1;
    let settled = false;
    const timer = setTimeout(() => fail('TIMEOUT: no response from the device in 20s', 4), timeoutMs);

    const finish = () => {
      settled = true;
      clearTimeout(timer);
      ws.removeEventListener('open', onOpen);
      ws.removeEventListener('message', onMessage);
      ws.removeEventListener('error', onError);
      ws.removeEventListener('close', onClose);
    };
    const fail = (message, exitCode) => {
      if (settled) return;
      finish();
      try { ws.close(); } catch {}
      reject(Object.assign(new Error(message), { exitCode, ws }));
    };
    const onOpen = () => {
      ws.send(JSON.stringify({ id: nextId++, method: 'Target.setPauseOnStart', params: { pauseOnStart: false } }));
    };
    const onMessage = (event) => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (msg.method !== 'Target.targetCreated') return;
      const targetId = msg.params?.targetInfo?.targetId;
      if (!targetId) return;
      finish();
      resolve({ ws, targetId, nextId, page });
    };
    const onError = (event) => fail(`SOCKET ERROR: ${event.message ?? 'connection failed'}`, 6);
    const onClose = () => fail('SOCKET CLOSED before a target was identified', 7);

    ws.addEventListener('open', onOpen);
    ws.addEventListener('message', onMessage);
    ws.addEventListener('error', onError);
    ws.addEventListener('close', onClose);
  });
}

function closePageSocket(ws) {
  return new Promise((resolve) => {
    if (ws.readyState === WebSocket.CLOSED) return resolve();
    const timer = setTimeout(resolve, 500);
    ws.addEventListener('close', () => {
      clearTimeout(timer);
      resolve();
    }, { once: true });
    try { ws.close(); } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

function printTarget(target) {
  const { page, targetId } = target;
  console.log(`${targetId}\t${page.title ?? ''}\t${page.url ?? ''}\t${page.webSocketDebuggerUrl}`);
}

async function listTargets(pages) {
  let failureCode = 0;
  for (const page of pages) {
    try {
      const target = await connectToPage(page, operationDeadline - Date.now());
      printTarget(target);
      await closePageSocket(target.ws);
    } catch (err) {
      failureCode ||= err.exitCode ?? 4;
      if (err.ws) await closePageSocket(err.ws);
      console.error(`UNAVAILABLE\t${page.title ?? ''}\t${page.url ?? ''}\t${page.webSocketDebuggerUrl}\t${err.message}`);
    }
  }
  return failureCode;
}

async function selectTarget(pages, requestedId) {
  const failures = [];
  let connected = 0;
  for (const page of pages) {
    let target;
    try {
      target = await connectToPage(page, operationDeadline - Date.now());
      connected++;
    } catch (err) {
      failures.push({ socket: page.webSocketDebuggerUrl, message: err.message, exitCode: err.exitCode ?? 4 });
      if (err.ws) await closePageSocket(err.ws);
      continue;
    }
    if (target.targetId === requestedId) return target;
    await closePageSocket(target.ws);
  }
  if (connected === 0 && failures.length > 0) {
    return { error: failures.map(failure => `${failure.socket}: ${failure.message}`).join('\n'), exitCode: failures[0].exitCode };
  }
  const suffix = failures.length
    ? `; unavailable pages: ${failures.map(failure => `${failure.socket}: ${failure.message}`).join(' | ')}`
    : '';
  return {
    error: `requested WebKit target id "${requestedId}" was not found among ${pages.length} discovered page socket(s)${suffix}`,
    exitCode: 9,
  };
}

const { pages, error } = await resolvePages(base);
if (error) {
  const deviceSide = !error.includes('cannot reach');
  console.error(`NO TARGET: ${error}`);
  if (deviceSide) {
    console.error('Fix on the device: unlock it, bring the page to the foreground in Safari, and enable');
    console.error('Settings -> Apps -> Safari -> Advanced -> Web Inspector.');
  }
  process.exit(deviceSide ? 3 : 8);
}

const operationDeadline = Date.now() + INSPECTOR_TIMEOUT_MS;
if (listOnly && !targetFlag) process.exit(await listTargets(pages));

let selected;
if (targetFlag) {
  selected = await selectTarget(pages, targetFlag);
  if (selected.error) {
    console.error(`NO TARGET: ${selected.error}`);
    process.exit(selected.exitCode);
  }
} else {
  try {
    selected = await connectToPage(pages[0], operationDeadline - Date.now());
  } catch (err) {
    console.error(err.message);
    process.exit(err.exitCode ?? 6);
  }
}

if (listOnly) {
  printTarget(selected);
  await closePageSocket(selected.ws);
  process.exit(0);
}

const { ws, targetId } = selected;
let nextId = selected.nextId;
if (selected.page.title) console.error(`target page: ${selected.page.title}\n            ${selected.page.url ?? ''}`);
console.error(`target id: ${targetId}`);

let closing = false;
let captured = 0;

const done = (code) => {
  if (closing) return;
  closing = true;
  clearTimeout(deadline);
  try { ws.close(); } catch {}
  process.exit(code);
};

let deadline;
const armTimeout = (ms) => {
  clearTimeout(deadline);
  deadline = setTimeout(() => {
    if (consoleMode) return done(captured > 0 ? 0 : 4);
    console.error(`TIMEOUT: no response from the device in ${ms / 1000}s`);
    done(4);
  }, ms);
};
armTimeout(Math.max(1, operationDeadline - Date.now()));

ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  if (msg.method === 'Target.dispatchMessageFromTarget') {
    let inner;
    try { inner = JSON.parse(msg.params.message); } catch { return; }

    if (domainsMode && domainProbes.has(inner.id)) {
      const name = domainProbes.get(inner.id);
      domainProbes.set(inner.id, inner.error ? `${name}\t${inner.error.message}` : `${name}\tok`);
      if ([...domainProbes.values()].every(v => v.includes('\t'))) printDomains();
      return;
    }

    if (consoleMode) {
      // Events carry a method; enable/evaluate replies do not and are ignored here.
      if (inner.method) handleEvent(inner);
      return;
    }

    if (inner.error) {
      console.error(`WEBKIT ERROR ${inner.error.code}: ${inner.error.message}`);
      return done(5);
    }
    const value = inner.result?.result?.value;
    console.log(typeof value === 'string' ? value : JSON.stringify(inner.result, null, 2));
    return done(0);
  }
});

ws.addEventListener('error', (event) => {
  console.error(`SOCKET ERROR: ${event.message ?? 'connection failed'}`);
  done(6);
});

ws.addEventListener('close', () => {
  if (!closing) {
    console.error('SOCKET CLOSED before a reply arrived');
    done(7);
  }
});

function callNested(id, method, params) {
  ws.send(JSON.stringify({
    id,
    method: 'Target.sendMessageToTarget',
    params: { targetId, message: JSON.stringify({ id: nextId++, method, params }) },
  }));
}

const send = (method, params) => callNested(nextId++, method, params);

const domainProbes = new Map();

if (domainsMode) startDomains();
else if (consoleMode) {
  console.error(`capturing console for ${seconds}s from ${iso(new Date())} (Ctrl-C to stop early)`);
  startConsole();
} else send('Runtime.evaluate', { expression, returnByValue: true });

function startDomains() {
  for (const [name, [method, params]] of Object.entries(DOMAIN_PROBES)) {
    const i = nextId++;
    domainProbes.set(i, name);
    ws.send(JSON.stringify({
      id: nextId++,
      method: 'Target.sendMessageToTarget',
      params: { targetId, message: JSON.stringify({ id: i, method: `${name}.${method}`, params }) },
    }));
  }
  deadline = setTimeout(printDomains, 8000);
}

function printDomains() {
  const rows = [...domainProbes.values()].map(v => v.split('\t'));
  const ok = rows.filter(r => r[1] === 'ok');
  console.log(`domains on this target — ${ok.length} available, ${rows.length - ok.length} unavailable\n`);
  rows.sort((a, b) => (a[1] === 'ok' ? 0 : 1) - (b[1] === 'ok' ? 0 : 1) || a[0].localeCompare(b[0]));
  for (const [name, r] of rows) {
    console.log(`  ${r === 'ok' ? 'ok     ' : 'MISSING'}  ${name}${r === 'ok' ? '' : '  (' + r + ')'}`);
  }
  done(0);
}

function startConsole() {
  // WebKit delivers console output on the Console domain (CDP's Log/Runtime.consoleAPICalled
  // do not fire on iOS). Console.enable replays the page's buffered messages first.
  callNested(nextId++, 'Runtime.enable', {});
  callNested(nextId++, 'Console.enable', {});
  if (evalExpr) setTimeout(() => send('Runtime.evaluate', { expression: evalExpr, returnByValue: false }), 700);
  deadline = setTimeout(() => done(captured > 0 ? 0 : 4), seconds * 1000);
}

const argText = (a) => {
  if (a == null) return String(a);
  if (a.value !== undefined) return typeof a.value === 'string' ? a.value : JSON.stringify(a.value);
  if (a.description) return a.description;
  return a.type ?? '?';
};

function handleEvent(inner) {
  let line = null;

  if (inner.method === 'Console.messageAdded') {
    const m = inner.params?.message ?? {};
    // WebKit puts the format/first portion in `text` and the real arguments in
    // `parameters`; prefer parameters so values are not printed twice.
    const params = (m.parameters ?? []).map(argText).filter(Boolean);
    const rendered = params.length ? params.join(' ') : (m.text ?? '');
    const repeat = m.repeatCount > 1 ? ` (x${m.repeatCount})` : '';
    const where = m.url && m.url !== 'undefined' ? `  at ${m.url}:${m.line}:${m.column}` : '';
    // m.timestamp is Unix seconds, so replayed history keeps its original time.
    const t = m.timestamp ? new Date(m.timestamp * 1000) : new Date();
    line = `${iso(t)} ${(m.level ?? '?').padEnd(7)} ${m.source ?? '?'}  ${rendered}${repeat}${where}`;
  } else if (inner.method === 'Runtime.exceptionThrown') {
    const d = inner.params?.exceptionDetails;
    line = `${iso(new Date())} error   javascript  ${d?.exception?.description ?? d?.text ?? 'unknown'}`;
  } else if (inner.method === 'Console.messageRepeatCountUpdated') {
    const m = inner.params ?? {};
    line = `${iso(new Date())} repeat  ${m.source ?? '?'}  ${m.text ?? ''} (x${m.repeatCount ?? '?'})`;
  }

  if (!line) return;
  if (filter && !line.includes(filter)) return;
  captured++;
  console.log(asJson ? JSON.stringify({ event: inner.method, line, message: inner.params?.message }) : line);
}

const iso = (d) => d.toISOString().slice(11, 23);
