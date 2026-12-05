# Screen-reader checklist

Run this on a phone with **TalkBack** (Android: Settings → Accessibility → TalkBack) and on an iPhone or Mac with **VoiceOver** (Settings → Accessibility → VoiceOver, or Cmd+F5 on a Mac). Swipe right to move to the next item, double-tap to activate. Mark each line ✓ or write what you heard.

Automated checks already cover structure (`tests/e2e.mjs`, "SR" lines): landmarks, one `main`, heading order, a name on every control, and the menu's dialog semantics. This list checks what only a person can judge: whether it *sounds* right.

## Home page
- [ ] First item read is "Skip to content, link". Activating it moves to the main content.
- [ ] Header: "Mehtab Akbar, home, link", then "Open menu, button, collapsed".
- [ ] Hero: portrait is read as "Portrait of Mehtab Akbar, image"; roles are read once, without "vertical bar" between them.
- [ ] Headings: rotor / headings list shows one level-1 heading (the name), then section headings in page order.
- [ ] Buttons say what they do: "Let's talk", "View projects", "Download résumé (PDF)".
- [ ] Social links are read with their names (GitHub, LinkedIn, Email), not "link".
- [ ] Project filter: "All, toggle button, selected" / "Featured, toggle button".
- [ ] Links that open a new tab say "opens in new tab".

## Menu (phone)
- [ ] Opening the menu says "Menu, dialog" and focus lands inside it.
- [ ] Swiping cannot reach the page behind the menu.
- [ ] Current section is announced (e.g. "Home, current page" or similar).
- [ ] "Close menu, button" closes it and focus returns to "Open menu".
- [ ] Toggle theme row says which theme it switches to.

## Case study (/work/medref)
- [ ] Architecture diagram nodes are read as buttons with their names.
- [ ] After moving with the arrow keys (VoiceOver on Mac / keyboard), the selected node's details are read.
- [ ] Evidence grades ("Verified · ran it", "Partial") are read next to each claim.

## Contact form
- [ ] Each field is read with its label ("Name, text field").
- [ ] Sending an empty form reads the error for each field, and focus moves to the first one.
- [ ] After sending, the status line is read automatically ("Message sent" or the email fallback).

## Footer
- [ ] "Pause animation, toggle button" changes to "Play animation" and the ring stops.
- [ ] Theme switch reads "Light theme" / "Dark theme" with pressed state.

## Result
| Date | Device + reader | Pass / issues |
|---|---|---|
| | | |
