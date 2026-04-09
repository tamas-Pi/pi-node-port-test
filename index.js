"use strict";

const http = require("node:http");

// --- Configuration ---

const portsParam = process.env.PORTS;
if (!portsParam || !portsParam.trim()) {
  console.error("FATAL: PORTS environment variable is required (comma-separated, e.g. PORTS=31400,31401)");
  process.exit(1);
}

const ports = portsParam.split(",").map((s) => {
  const n = Number(s.trim());
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    console.error(`FATAL: Invalid port "${s.trim()}" — must be an integer between 1 and 65535`);
    process.exit(1);
  }
  return n;
});

const healthPort = Number(process.env.HEALTH_PORT || 8080);
if (!Number.isInteger(healthPort) || healthPort < 1 || healthPort > 65535) {
  console.error(`FATAL: Invalid HEALTH_PORT "${process.env.HEALTH_PORT}" — must be an integer between 1 and 65535`);
  process.exit(1);
}

if (ports.includes(healthPort)) {
  console.error(`FATAL: HEALTH_PORT (${healthPort}) must not appear in PORTS (${ports.join(",")}) — port collision`);
  process.exit(1);
}

// --- State ---

const readyPorts = new Set();
const servers = [];
let shutdownInProgress = false;

// --- Port servers ---

function onListenError(port, err) {
  console.error(`FATAL: Port ${port} — ${err.code || err.message}`);
  shutdown(1);
}

for (const port of ports) {
  const server = http.createServer((req, res) => {
    console.log(`REQ TO PORT: ${port}`);
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("OK FROM PORT " + port);
  });

  server.on("error", (err) => onListenError(port, err));

  server.listen(port, () => {
    readyPorts.add(port);
    console.log(`SERVER LISTENING ON ${port}`);
  });

  servers.push(server);
}

// --- Health server ---

const healthServer = http.createServer((req, res) => {
  if (req.url !== "/health") {
    res.writeHead(404);
    res.end();
    return;
  }

  const listening = [...readyPorts].sort((a, b) => a - b);
  const pending = ports.filter((p) => !readyPorts.has(p));
  const ready = pending.length === 0;

  res.writeHead(ready ? 200 : 503, { "Content-Type": "application/json" });
  res.end(JSON.stringify({
    status: ready ? "ready" : "starting",
    listening,
    ...(pending.length > 0 && { pending }),
  }));
});

healthServer.on("error", (err) => {
  console.error(`FATAL: Health port ${healthPort} — ${err.code || err.message}`);
  shutdown(1);
});

healthServer.listen(healthPort, () => {
  console.log(`HEALTH SERVER LISTENING ON ${healthPort}`);
});

servers.push(healthServer);

// --- Graceful shutdown ---

function shutdown(code = 0) {
  if (shutdownInProgress) return;
  shutdownInProgress = true;
  console.log("Shutting down...");

  let closed = 0;
  const total = servers.length;
  const forceTimeout = setTimeout(() => {
    console.log("Force exit after timeout");
    process.exit(code);
  }, 5000);

  for (const server of servers) {
    server.close(() => {
      closed++;
      if (closed === total) {
        clearTimeout(forceTimeout);
        process.exit(code);
      }
    });
  }
}

process.on("SIGTERM", () => shutdown(0));
process.on("SIGINT", () => shutdown(0));
