# Usability test

Goal: an average **System Usability Scale (SUS) score of 80 or more** from 3 to 5 people who haven't seen the site. About 15 minutes each. Use their own phone if possible.

## Before you start (read aloud)
"I'm testing the website, not you; nothing you do is wrong. Please think aloud: say what you're looking at, what you expect and what surprises you. I won't help during the tasks."

Note the time each task takes, where they hesitate, and anything they say. Don't explain the site.

## Tasks
| # | Task (read exactly) | Success when | Time |
|---|---|---|---|
| 1 | "Find a project Mehtab built for a hospital." | Opens the Gohar Medical Trust HMS card or case study | |
| 2 | "Open the full write-up of one project and tell me how he checked his claims." | Opens a case study and finds the evidence grades | |
| 3 | "Get a copy of his CV onto this phone." | Downloads the résumé PDF | |
| 4 | "Send him a short message asking if he's available." | Message sent, or the email fallback is used | |
| 5 | "Make the site easier to read at night." | Switches to dark theme (or light, if it's already dark) | |

After each task ask: "On a scale of 1 to 5, how easy was that?"

## SUS questionnaire (after all tasks)
Score each from 1 (strongly disagree) to 5 (strongly agree).

1. I think that I would like to use this website frequently.
2. I found the website unnecessarily complex.
3. I thought the website was easy to use.
4. I think that I would need the support of a technical person to be able to use this website.
5. I found the various functions in this website were well integrated.
6. I thought there was too much inconsistency in this website.
7. I would imagine that most people would learn to use this website very quickly.
8. I found the website very cumbersome to use.
9. I felt very confident using the website.
10. I needed to learn a lot of things before I could get going with this website.

**Scoring:** for odd items subtract 1 from the answer; for even items subtract the answer from 5. Add the ten results and multiply by 2.5. The result is 0–100; 68 is average, 80+ is good.

## Results
| Date | Person (no names) | Device | Tasks passed (of 5) | SUS | Biggest problem they hit |
|---|---|---|---|---|---|
| | | | | | |

Average SUS: ___  Fix the most common problem first, then test again.

## Analytics
None by decision (6 Dec 2026): the site keeps `script-src 'self'` and sets no cookies. If wanted later, prefer a same-origin, cookieless page counter stored in Postgres.
