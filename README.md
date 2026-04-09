# Pi Node Port Test

A minimal Docker container that listens on configurable ports for external reachability testing. Used by Pi Node Desktop to verify that the required ports (31400-31409) are open and forwarding correctly.

Replaces the legacy `ese7en/node-port-test` image.

## Usage

### Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORTS` | Yes | — | Comma-separated list of ports to listen on (1-65535) |
| `HEALTH_PORT` | No | `8080` | Port for the health/readiness endpoint |

`HEALTH_PORT` must **not** appear in `PORTS` — the container will exit with an error if there is a collision.

### Docker

```bash
docker run -d --name pi-node-port-test \
  --env PORTS="31400,31401,31402,31403,31404,31405,31406,31407,31408,31409" \
  -p 31400-31409:31400-31409 \
  -p 8080:8080 \
  pi-node-port-test
```

### Local (without Docker)

```bash
PORTS=8081,8082 node index.js
```

## Health Endpoint

`GET http://localhost:8080/health`

**Ready** (HTTP 200):
```json
{"status":"ready","listening":[31400,31401,31402,31403,31404,31405,31406,31407,31408,31409]}
```

**Starting** (HTTP 503):
```json
{"status":"starting","listening":[31400,31401],"pending":[31402,31403,31404,31405,31406,31407,31408,31409]}
```

Poll this endpoint after starting the container to confirm all ports are bound before running external reachability checks.

## Error Handling

The container exits immediately (code 1) on:
- Missing or empty `PORTS`
- Invalid port values (non-integer, out of range)
- `HEALTH_PORT` collision with `PORTS`
- `EADDRINUSE` or `EACCES` on any port

## Graceful Shutdown

Handles `SIGTERM` and `SIGINT` — closes all servers with a 5-second timeout.

## Building

```bash
docker build -t pi-node-port-test .
```
