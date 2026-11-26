/**
 * A local HTTP server for the end-to-end test. /echo answers with the request's method and
 * headers as JSON (sent as plain text, so browsers show it raw) and sends a few response headers
 * for the extension to change; any other path is an empty HTML page to run fetch() from.
 */
import { createServer } from 'node:http';

export const SERVER_RESPONSE_HEADERS = {
  'X-Original': 'from-server',
  'X-Remove-Me': 'from-server',
};

/**
 * Listens on loopback only, IPv4 and (when available) IPv6 on the same port, because browsers
 * may resolve "localhost" to either.
 * @returns {Promise<{ port: number, close: () => Promise<unknown> }>}
 */
export async function startEchoServer() {
  const ipv4 = createServer(respond);
  const ipv6 = createServer(respond);
  const port = await listen(ipv4, 0, '127.0.0.1');
  const running = (await listen(ipv6, port, '::1').catch(() => null)) ? [ipv4, ipv6] : [ipv4];
  return {
    port,
    close: () => Promise.all(running.map((server) => new Promise((done) => server.close(done)))),
  };
}

function respond(request, response) {
  if (request.url.startsWith('/echo')) {
    response.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SERVER_RESPONSE_HEADERS,
    });
    response.end(JSON.stringify({ method: request.method, url: request.url, headers: request.headers }));
    return;
  }
  response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end('<!doctype html><title>Sarbarg test page</title><p>Test page</p>');
}

function listen(server, port, host) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve(server.address().port));
  });
}
