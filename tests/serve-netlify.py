#!/usr/bin/env python3
"""Local static server that applies the [[headers]] rules from netlify.toml (owner: Quinn, qa-test-engineer).

Emulates Netlify: every rule whose `for` path matches is applied; '*' matches any characters. If two matching rules
set the same header, the values are concatenated with ', ' (as Netlify does for repeated names), so an accidental
overlapping CSP shows up as a double policy in tests. Usage: python3 tests/serve-netlify.py [port]
"""
import fnmatch, http.server, os, sys, tomllib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(ROOT, 'netlify.toml'), 'rb') as f:
    RULES = tomllib.load(f).get('headers', [])

def headers_for(path):
    out = {}
    for rule in RULES:
        pat = rule['for']
        if (pat == path) or ('*' in pat and fnmatch.fnmatchcase(path, pat)):
            for k, v in rule.get('values', {}).items():
                out[k] = (out[k] + ', ' + v) if k in out else v
    return out

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm',
                      '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/markdown'}
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)
    def end_headers(self):
        path = self.path.split('?', 1)[0]
        for k, v in headers_for(path).items():
            if k.lower() == 'content-type':
                continue  # already sent by send_head; mapping above matches the rule
            self.send_header(k, v)
        super().end_headers()
    def log_message(self, *a):
        pass

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
    http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
