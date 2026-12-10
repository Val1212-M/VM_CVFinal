# Playwright: launching the static site with `webServer`

**Source:** Playwright Docs, *Web server*: https://playwright.dev/docs/test-webserver (retrieved 2026-12-10, Playwright 1.63)

## Facts
- "Playwright comes with a `webServer` option in the config file which gives you the ability to launch a local dev
  server before running your tests."
- Properties we use:
  - `command`: shell command that starts the server (ours: `python3 -m http.server 8080`).
  - `url`: "expected to return a 2xx, 3xx, 400, 401, 402, or 403 status code when the server is ready".
  - `reuseExistingServer`: "should be commonly set to `!process.env.CI`". `true` reuses a server that is already running;
    `false` throws if the port is busy.
  - `timeout`: wait for startup, "Defaults to 60000".
  - `cwd`: defaults to the config file's directory. `stdout` defaults to `"ignore"`, `stderr` to `"pipe"`.
  - `gracefulShutdown`: if unspecified, the process group is `SIGKILL`ed.
- `use.baseURL` lets tests call `page.goto('/')`. Playwright builds the URL with the `URL()` constructor.
- Several servers: `webServer` may be an array.

## Our config
```js
webServer: { command: 'python3 -m http.server 8080', url: 'http://localhost:8080/', reuseExistingServer: !process.env.CI },
use: { baseURL: 'http://localhost:8080' },
```
Wasm and module workers need `http://`, never `file://` (see `static-web-app-architecture`).
Tested: `examples/playwright.config.mjs`.
