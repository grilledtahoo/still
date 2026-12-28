# Still

A local-first wellness journal. The app stores records in the browser on the current device; no server receives health data. Back up your own records regularly. The fasting illustrations are educational, not medical measurements or advice.

## Tests

Every pull request runs the tests in `tests/` in Safari's engine at iPhone size, and in Chrome at iPhone and desktop size. To run them locally:

```sh
npm install
npx playwright install chromium webkit
npm test
```

They use synthetic records and a fixed clock. The tooling is for tests only; the app still has no build step or dependencies.
