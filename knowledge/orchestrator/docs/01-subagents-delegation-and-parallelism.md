# Claude Code subagents: delegation, parallel runs, nesting

**Source:** Claude Code Docs, *Create custom subagents*: https://code.claude.com/docs/en/sub-agents (retrieved 2026-12-10)

## How delegation works
- "Claude automatically delegates tasks based on the task description in your request, the `description` field in
  subagent configurations, and current context." So every expert's `description` must say exactly when to use it.
- Use subagents when "the task produces verbose output you don't need in your main context", when "you want to enforce
  specific tool restrictions", or when "the work is self-contained and can return a summary". Keep work in the main
  conversation when it needs "frequent back-and-forth" or when phases "share significant context".
- A subagent "that isn't a fork starts fresh and may need time to gather context". **So every brief must be
  self-contained:** goal, files, contracts, acceptance checks, and the Handoff Report format.

## Parallel runs
- The docs show the pattern "Research the authentication, database, and API modules in parallel using separate
  subagents". We do the same: all independent tasks in a wave go out as several Agent calls in **one** message.
- "By default, at least 20 subagents can run at once in a session." At the limit, spawning fails with
  `Concurrent subagent limit reached`. Our largest wave has 6 tasks.

## Nesting (the orchestrator itself may be a subagent)
- "By default, a subagent can spawn subagents of its own, up to three layers below the main conversation." At the depth
  limit the `Agent` tool is withheld and the subagent "does its delegated work itself and returns one summary".
- `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH` changes the limit (`1` turns nesting off).
- "To keep one subagent from spawning while nesting is on … omit `Agent` from its `tools` list." **That is how our team
  enforces "experts never call each other": only `orchestrator` lists `Agent`.**
- When an agent runs as the main thread (`claude --agent orchestrator`), `tools: Agent(a, b)` limits which types it may
  spawn. In a subagent definition the type list in parentheses is ignored.
- In an interactive session, a subagent that launched nested subagents waits for their results, and only the top-level
  summary returns to the user.

## Rules for this team (derived)
1. One message per wave, one Agent call per independent task.
2. Each brief names: owner files, contracts to read (skill names), acceptance checks, and "end with a Handoff Report".
3. Route every `needs:` entry yourself. Group requests for the same expert into one brief.
4. Never ask an expert to edit a file it doesn't own (`team-handoff-protocol` map).
Worked examples: `examples/wave-1-dispatch.md`, `examples/route-handoffs.mjs`.
