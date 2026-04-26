# Pi Node Port Test

A minimal Docker container that listens on the Pi Node reachability ports (default `31400-31409`) for external reachability testing. Used by Pi Node Desktop to verify that the required ports are open and forwarding correctly.

Replaces the legacy `ese7en/node-port-test` image.

## Usage

### Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORTS` | No | `31400,31401,31402,31403,31404,31405,31406,31407,31408,31409` | Comma-separated list of ports to listen on (1-65535) |

### Docker

```bash
docker run -d --name pi-node-port-test \
  -p 31400-31409:31400-31409 \
  pi-node-port-test
```

### Local (without Docker)

```bash
PORTS=8081,8082 node index.js
# or with defaults:
node index.js
```

## Health Endpoint

Every listening port serves `GET /health` — poll any port in the range (e.g. `31400`) to confirm readiness before running external reachability checks. No separate health port, no extra mapping.

**Ready** (HTTP 200):
```json
{"status":"ready","listening":[31400,31401,31402,31403,31404,31405,31406,31407,31408,31409]}
```

**Starting** (HTTP 503):
```json
{"status":"starting","listening":[31400,31401],"pending":[31402,31403,31404,31405,31406,31407,31408,31409]}
```

Any other path returns `OK FROM PORT <port>` — that's the response external reachability probes look for.

## Error Handling

The container exits immediately (code 1) on:
- Invalid port values (non-integer, out of range)
- `EADDRINUSE` or `EACCES` on any port

## Graceful Shutdown

Handles `SIGTERM` and `SIGINT` — closes all servers with a 5-second timeout.

## Building

```bash
docker build -t pi-node-port-test .
```
