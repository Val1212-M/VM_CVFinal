# Playwright: web-first assertions, no sleeps

**Source:** Playwright Docs, *Assertions*: https://playwright.dev/docs/test-assertions (retrieved 2026-12-10)

## Facts
- Web-specific async matchers "will wait until the expected condition is met", e.g.
  `await expect(page.getByTestId('status')).toHaveText('Submitted')`. Playwright re-fetches the element "over and over,
  until the condition is met or until the timeout is reached".
- "By default, the timeout for assertions is set to 5 seconds." Change it per call (`{ timeout: 20_000 }`) or with
  `testConfig.expect`.
- Auto-retrying matchers include `toBeVisible`, `toBeHidden`, `toBeEnabled`, `toBeDisabled`, `toBeFocused`,
  `toHaveText`, `toContainText`, `toHaveAttribute`, `toHaveCount`, `toHaveRole`, `toHaveScreenshot`. They are async, so
  they **must be awaited**.
- Generic matchers (`toBe`, `toEqual`, `toBeCloseTo`, …) do not retry. Using them on values that change "can lead to a flaky
  test". For complex retried checks use **`expect.poll`** or **`expect(...).toPass()`**.

## Project rules
- Never `waitForTimeout` to wait for processing. Assert on what the user sees: the status text, the enabled Download button,
  the gallery count.
- OpenCV boot can take seconds on CI: give the first "ready" assertion a longer timeout (20 s) instead of raising the
  global one.
- Use `expect.poll` for values read with `page.evaluate` (for example the number of IndexedDB records).
