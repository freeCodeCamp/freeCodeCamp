# Daily coding challenge calendar: accessibility

Each available day in the calendar is a link. Screen readers announce one name
for it, in this order:

1. Date
2. Challenge number
3. Full title (the visible title may be shortened)
4. Completion status
5. Completed languages, if any

Example for a day completed in Python:

    September 15, #42, Vowel Balance, Completed, Python

If the challenge list request returns an error status, the calendar shows the
"Daily Coding Challenge Not Found." page.

## Setup

See <https://contribute.freecodecamp.org/how-to-setup-freecodecamp-locally/>.
GitHub Codespaces also works.

## Run the tests

From the repository root, after `pnpm install`:

    cd client
    pnpm exec vitest run src/components/daily-coding-challenge src/pages/learn/daily-coding-challenge/archive.test.tsx

## Check with a screen reader

1. Open `/learn/daily-coding-challenge/archive`.
2. Turn on NVDA or VoiceOver.
3. Press Tab to reach an available day and compare the announcement with the
   order above.
4. Sign in, complete a challenge, and check that day again.
