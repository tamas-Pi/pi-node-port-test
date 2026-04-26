"use strict";

const http = require("node:http");

// --- Configuration ---

const DEFAULT_PORTS = [
  31400, 31401, 31402, 31403, 31404, 31405, 31406, 31407, 31408, 31409,
];

const portsParam = process.env.PORTS;
const ports = (portsParam && portsParam.trim())
  ? portsParam.split(",").map((s) => {
      const n = Number(s.trim());
      if (!Number.isInteger(n) || n < 1 || n > 65535) {
        console.error(`FATAL: Invalid port "${s.trim()}" — must be an integer between 1 and 65535`);
        process.exit(1);
      }
      return n;
    })
  : DEFAULT_PORTS;

// --- State ---

const readyPorts = new Set();
const servers = [];
let shutdownInProgress = false;

// --- Port servers ---
// Every port serves both the reachability response and a /health endpoint,
// so the client can poll readiness on any port in the range (no separate
// health port → no extra port mapping, no collision risk).

function handleRequest(port, req, res) {
  if (req.url === "/health") {
    const listening = [...readyPorts].sort((a, b) => a - b);
    const pending = ports.filter((p) => !readyPorts.has(p));
    const ready = pending.length === 0;
    res.writeHead(ready ? 200 : 503, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      status: ready ? "ready" : "starting",
      listening,
      ...(pending.length > 0 && { pending }),
    }));
    return;
  }

  console.log(`REQ TO PORT: ${port}`);
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("OK FROM PORT " + port);
}

function onListenError(port, err) {
  console.error(`FATAL: Port ${port} — ${err.code || err.message}`);
  shutdown(1);
}

for (const port of ports) {
  const server = http.createServer((req, res) => handleRequest(port, req, res));
  server.on("error", (err) => onListenError(port, err));
  server.listen(port, () => {
    readyPorts.add(port);
    console.log(`SERVER LISTENING ON ${port}`);
  });
  servers.push(server);
}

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
