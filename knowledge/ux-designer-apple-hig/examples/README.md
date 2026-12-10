# Wren (UX designer): worked examples

| # | File | Shows |
|---|---|---|
| 1 | `01-create-flow-spec.md` | A state-by-state spec of the create flow: what is visible, primary and secondary actions, what the live region announces, and the rules that hold in every state. |
| 2 | `02-create-flow.mjs` | The same flow as a small state machine with assertions: Generate is disabled until the engine and a photo are ready; no double submit; Cancel keeps settings; segments re-run and keep the old sprite visible; only 8/12/16 and 32/64/128 exist; a camera denial offers upload; no jargon or "loading" in announcements. |
| 3 | `03-copy-deck.json`, `03-copy-lint.mjs` | A copy deck and a linter for the HIG Writing and Alerts rules: verbs on buttons, nouns on labels, sentence case with punctuation, no jargon, no vague "loading", no possessives, alerts with ≤ 3 buttons and a Cancel. Includes a self-test that known-bad copy is caught. |

## Run
```bash
node 02-create-flow.mjs && node 03-copy-lint.mjs
```

## Recorded result (2026-12-10, Node 22)
```
02 OK: create flow rules hold; 7 announcements, no jargon
03 OK: 33 strings pass (verbs on buttons, nouns on labels, no jargon, no "loading", alerts ≤ 3 buttons)
```
Wren has no shell. The orchestrator or QA runs these when Wren changes the flow or the copy.
