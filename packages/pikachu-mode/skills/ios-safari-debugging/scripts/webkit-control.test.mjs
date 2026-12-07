import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const helper = fileURLToPath(new URL('./webkit-control.mjs', import.meta.url));

function decodeFrame(buffer) {
  if (buffer.length < 2) return null;
  const opcode = buffer[0] & 0x0f;
  const masked = (buffer[1] & 0x80) !== 0;
  let length = buffer[1] & 0x7f;
  let offset = 2;
  if (length === 126) {
    if (buffer.length < 4) return null;
    length = buffer.readUInt16BE(2);
    offset = 4;
  } else if (length === 127) {
    if (buffer.length < 10) return null;
    length = Number(buffer.readBigUInt64BE(2));
    offset = 10;
  }
  const maskBytes = masked ? 4 : 0;
  if (buffer.length < offset + maskBytes + length) return null;
  let payload = buffer.subarray(offset + maskBytes, offset + maskBytes + length);
  if (masked) {
    const mask = buffer.subarray(offset, offset + 4);
    const unmasked = Buffer.allocUnsafe(payload.length);
    for (let index = 0; index < payload.length; index++) unmasked[index] = payload[index] ^ mask[index % 4];
    payload = unmasked;
  }
  return { opcode, payload, rest: buffer.subarray(offset + maskBytes + length) };
}

function encodeFrame(opcode, payload = Buffer.alloc(0)) {
  const body = Buffer.from(payload);
  if (body.length < 126) return Buffer.concat([Buffer.from([0x80 | opcode, body.length]), body]);
  const header = Buffer.alloc(4);
  header[0] = 0x80 | opcode;
  header[1] = 126;
  header.writeUInt16BE(body.length, 2);
  return Buffer.concat([header, body]);
}

async function startProxy() {
  const pages = [
    { targetId: 'page-55', title: 'First fixture page', url: 'http://fixture.test/first' },
    { targetId: 'page-66', title: 'Second fixture page', url: 'http://fixture.test/second' },
  ];
  const evaluatedTargets = [];
  const sockets = new Set();
  const server = createServer((request, response) => {
    if (request.url !== '/json') {
      response.writeHead(404).end();
      return;
    }
    const address = server.address();
    response.writeHead(200, { 'content-type': 'application/json' });
    response.end(JSON.stringify(pages.map((page, index) => ({
      title: page.title,
      url: page.url,
      webSocketDebuggerUrl: `ws://127.0.0.1:${address.port}/devtools/page/${index + 1}`,
    }))));
  });

  server.on('upgrade', (request, socket) => {
    const path = new URL(request.url, 'http://127.0.0.1').pathname;
    const pageIndex = Number(path.split('/').at(-1)) - 1;
    const page = pages[pageIndex];
    if (!page) {
      socket.destroy();
      return;
    }
    const accept = createHash('sha1')
      .update(`${request.headers['sec-websocket-key']}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`)
      .digest('base64');
    socket.write([
      'HTTP/1.1 101 Switching Protocols',
      'Upgrade: websocket',
      'Connection: Upgrade',
      `Sec-WebSocket-Accept: ${accept}`,
      '',
      '',
    ].join('\r\n'));
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => sockets.delete(socket));
    socket.write(encodeFrame(0x1, JSON.stringify({
      method: 'Target.targetCreated',
      params: { targetInfo: { targetId: page.targetId } },
    })));

    let incoming = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      incoming = Buffer.concat([incoming, chunk]);
      let frame;
      while ((frame = decodeFrame(incoming))) {
        incoming = frame.rest;
        if (frame.opcode === 0x8) {
          socket.write(encodeFrame(0x8));
          socket.end();
          return;
        }
        if (frame.opcode !== 0x1) continue;
        const message = JSON.parse(frame.payload.toString('utf8'));
        if (message.method !== 'Target.sendMessageToTarget') continue;
        const nested = JSON.parse(message.params.message);
        if (nested.method !== 'Runtime.evaluate') continue;
        evaluatedTargets.push(page.targetId);
        const value = JSON.stringify({ href: page.url, title: page.title });
        const reply = {
          method: 'Target.dispatchMessageFromTarget',
          params: {
            targetId: page.targetId,
            message: JSON.stringify({ id: nested.id, result: { result: { type: 'string', value } } }),
          },
        };
        socket.write(encodeFrame(0x1, JSON.stringify(reply)));
      }
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  return {
    base: `http://127.0.0.1:${address.port}`,
    evaluatedTargets,
    async close() {
      for (const socket of sockets) socket.destroy();
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

function runHelper(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [helper, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
    child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
    child.stderr.setEncoding('utf8').on('data', (chunk) => { stderr += chunk; });
    child.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', (exitCode) => {
      clearTimeout(timer);
      resolve({ exitCode, stdout, stderr });
    });
  });
}

test('proxy --list reports native target ids for every discovered page', async () => {
  const proxy = await startProxy();
  try {
    const result = await runHelper([proxy.base, '--list']);
    assert.equal(result.exitCode, 0, result.stderr);
    const lines = result.stdout.trim().split('\n');
    assert.equal(lines.length, 2);
    assert.match(lines[0], /^page-55\tFirst fixture page\thttp:\/\/fixture\.test\/first\tws:\/\//);
    assert.match(lines[1], /^page-66\tSecond fixture page\thttp:\/\/fixture\.test\/second\tws:\/\//);
  } finally {
    await proxy.close();
  }
});

test('proxy --target selects a non-first page by its native WebKit target id', async () => {
  const proxy = await startProxy();
  try {
    const result = await runHelper([
      proxy.base,
      'JSON.stringify({href:location.href,title:document.title})',
      '--target',
      'page-66',
    ]);
    assert.equal(result.exitCode, 0, result.stderr);
    assert.equal(result.stdout.trim(), JSON.stringify({ href: 'http://fixture.test/second', title: 'Second fixture page' }));
    assert.deepEqual(proxy.evaluatedTargets, ['page-66']);
  } finally {
    await proxy.close();
  }
});

test('a direct per-page WebSocket URL continues to support native target selection', async () => {
  const proxy = await startProxy();
  try {
    const socket = `${proxy.base.replace(/^http:/, 'ws:')}/devtools/page/2`;
    const result = await runHelper([socket, 'document.title', '--target', 'page-66']);
    assert.equal(result.exitCode, 0, result.stderr);
    assert.equal(result.stdout.trim(), JSON.stringify({ href: 'http://fixture.test/second', title: 'Second fixture page' }));
    assert.deepEqual(proxy.evaluatedTargets, ['page-66']);
  } finally {
    await proxy.close();
  }
});

test('a stale proxy target id fails without evaluating another page', async () => {
  const proxy = await startProxy();
  try {
    const result = await runHelper([proxy.base, 'document.title', '--target', 'page-99']);
    assert.equal(result.exitCode, 9);
    assert.match(result.stderr, /requested WebKit target id "page-99" was not found/);
    assert.deepEqual(proxy.evaluatedTargets, []);
  } finally {
    await proxy.close();
  }
});
