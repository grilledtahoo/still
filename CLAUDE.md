# Still — collaboration guide

Still is a personal-first wellness and intermittent-fasting PWA. The current app is plain HTML, CSS and JavaScript, hosted on GitHub Pages. No login, backend or build step is required.

## Development
- This repo is the canonical source. Start with `git status`. Use a feature branch and review changes before merging or publishing.
- Pushing to `main` publishes the live site immediately. Always work on a branch and open a PR; never push or merge to `main` yourself.
- Run `python3 -m http.server 8080` from the repo and open http://localhost:8080. Test at iPhone dimensions and on desktop.
- `index.html` contains the UI, styling, timer, planning, progress, journal and history logic. `sw.js` controls offline caching; bump its cache version when publishing runtime changes. `manifest.webmanifest` and the icon assets support Add to Home Screen.
- Preserve the localStorage key `still.fasting.v1`. Make state changes backward-compatible, and include new fields in backup/restore. Never delete existing data, export real health records, commit personal backups, or add credentials. This is a public repo.
- `runCycle()` follows the plan without taps: it closes a fast at its goal (`auto: true`), shows the eating window, and starts the next fast at the planned last meal. `autoFrom` marks how far the schedule was processed; removing a record must not bring it back.
- Presets and the plan chooser never push longer fasts. Everything stops at 16 hours except OMAD (22:2), which the owner asked for: it needs an explicit confirmation and the chooser never suggests it. The safety question comes first, and its answers are never saved. `fastDays` holds the weekdays a part-week plan fasts on (null means every day). Preset ids are stored in user data, so never rename them.
- 5:2, 4:3, alternate-day, 18:6 and 20:4 are deliberately not offered as presets. Do not add them.
- Ending a fast early asks for an optional reason, saved as `reason` on that session. The journal reads its margin note from there. Keep the copy warm and honest: no guilt, no make-up fasts, and never talk someone who feels unwell into continuing.
- Pressed flowers (rewards) are worked out from journal pages, water logs and check-ins. Never tie them to fasting hours, weight or streaks. `load()` copies unreadable data to `still.fasting.damaged.*` before anything can save over it.
- The daily check-in asks about yesterday, once a day, on Today only. It waits while that fast is running. Answers go in `program.checkins` under the date the fast began (`comfortable`, `adjusted`, `rest`); `checkinAsked` remembers a skipped day. Save answers through `saveCheckin()`.
- Quests (`QUESTS`, `mainQuest()`, `questState()`) follow the running plan. Saved state is only `quests.picked` and `quests.ticks`; stars are worked out from them, so never edit a day that already earned a star. Every check-in answer counts the same, no plan earns more than another, and nothing counts fasting hours or weight. Harder levels never mean longer fasts. On OMAD, 20,000 steps counts on rest days only. Quest and reward ids are stored in user data, so never rename them.
- The streak counts check-ins on consecutive days, rest days included. It is a celebration only: no reward depends on it, and a missed day gets no comment.
- The timer ring is the one way in to the streak and quests: `drawRing()` draws a leaf per check-in and the button, which opens `ringDialog`. Always show the streak there, also at one day and while the check-in waits for a fast to end.
- Celebrations (`playCelebration`) draw on a canvas where each pose is a function of time, and `painter().draw` averages it over the shutter for motion blur. Each kind of reward has its own entrance in `stageFor`. Keep them skippable, keep the still picture for reduced motion, and draw in Still's own style.
- Dialogs close by tapping outside, swiping down or Escape. The close button is visually hidden but stays for keyboards and screen readers.
- Keep the active timer timestamp and countdown accurate through reload/offline. Preserve daily log uniqueness (edits update the existing day), scheduled eating/fasting windows, and history.
- Use calm, friendly English UI copy. Keep the warm cream/sage palette, matte surfaces, rounded type and cohesive botanical linework; avoid generic glass effects. Keep tab/modal motion subtle and support reduced motion.
- Do not use View Transitions for page changes: they make the tab bar disappear in WebKit. Keep the plain fade.
- Fasting phases are educational estimates, not sensor readings; do not promise a fixed autophagy onset or encourage longer fasting as a reward. Make body-fat estimates optional and clearly distinguish estimates from measured values.

## Before requesting merge
Test first-open plan selection, countdown, adjusting a session, daily body log and journal editing, backup/restore, mobile navigation, offline and refresh behavior. Use synthetic test data only. Explain new feature ideas with expected benefit, implementation effort and trade-offs; do not deploy until the owner approves.
