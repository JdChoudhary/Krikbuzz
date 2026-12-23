import http from "node:http";

// Local single-origin ingress. Production reverse proxies can route /ws directly.
export function forwardUpgrades(server: http.Server, origin: string) {
  server.on("upgrade", (req, client, head) => {
    if (req.url?.split("?")[0] !== "/ws") return client.destroy();
    const upstream = http.request(origin, {
      path: req.url,
      headers: {
        connection: "Upgrade",
        upgrade: "websocket",
        "sec-websocket-key": req.headers["sec-websocket-key"] ?? "",
        "sec-websocket-version": req.headers["sec-websocket-version"] ?? "",
      },
    });
    upstream.setTimeout(5000, () => upstream.destroy());
    client.on("error", () => client.destroy());
    client.on("close", () => upstream.destroy());
    upstream.on("error", () => client.destroy());
    upstream.on("response", (res) => {
      res.resume();
      client.end("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
    });
    upstream.on("upgrade", (res, socket, extra) => {
      socket.setTimeout(0);
      socket.on("error", () => client.destroy());
      socket.on("close", () => client.destroy());
      client.on("close", () => socket.destroy());
      client.write(
        "HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Accept: " +
          res.headers["sec-websocket-accept"] +
          "\r\n\r\n",
      );
      if (head.length) socket.write(head);
      if (extra.length) client.write(extra);
      socket.pipe(client).pipe(socket);
    });
    upstream.end();
  });
}
