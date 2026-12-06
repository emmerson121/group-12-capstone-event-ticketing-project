# AI log

Every time you give an AI tool a significant prompt, add an entry. Three lines each.
"Nothing was wrong" is allowed, but it is rarely true. Your instructor will read this.

## Build 2

### Prompt 1: Build 2 prompt (docs/build-2.md)
- **What I asked:**
- **What came back:**
- **What was wrong (or "nothing"):**

### Prompt 2:
- **What I asked:**
- **What came back:**
- **What was wrong (or "nothing"):**

## Build 3

### Prompt 1: Build 3 prompt (docs/build-3.md)
- **What I asked:** Add the architecture diagrams, booking state machine, Node HTTP router/server, configuration, startup script, and tests.
- **What came back:** A layered architecture document, explicit booking transitions, static-file HTTP server, `/health` route, startup configuration, and `node:test` coverage.
- **What was wrong (or "nothing"):** The first server draft relied on an implicit response/request property for HEAD handling and had redundant error-status logic; both were simplified. Added a regression test proving static requests cannot escape `public/`.

## Build 4

### Prompt 1: Build 4 prompt (docs/build-4.md)
- **What I asked:** The Build 4 prompt: an in-memory repository, event and booking services, a mock payment gateway, the API routes, `docs/api-examples.md` and API tests that start the real server.
- **What came back:** `src/repositories/memory.js`, `src/services/eventService.js`, `src/services/bookingService.js`, `src/lib/mockPaymentGateway.js`, `src/http/routes.js`, wiring in `src/server.js`, an error-code-to-status map in `src/http/app.js`, `docs/api-examples.md` and `test/api.test.js`.
- **What was wrong (or "nothing"):** In the Build 3 code, every DomainError came back as 400, so `SOLD_OUT` and `NOT_FOUND` would have had the wrong status; added one code-to-status map in `app.js`. The validation helpers lived privately inside `inventory.js`, so reusing them meant moving them to `src/domain/validation.js` rather than copying. Known gap left on purpose: two bookings at the same moment can both take the last seat (Build 5). *(My own review: add what you find when you read the code.)*
- **Rules I was unsure about:** whether `venue` is required (kept optional, as in Build 2); whether a stranger paying someone else's booking should get 403 or 404 (chose 403 `FORBIDDEN`); added `unpublish`, `GET /api/events/:id` and `GET /api/bookings/:reference`, which the prompt did not list but S04 and the curl examples need.

## Build 5

### Prompt 1: move to SQLite and reproduce the problem (docs/build-5.md)
- **What I asked:** `src/db/schema.sql` and `src/db/connection.js` on `node:sqlite`, a SQLite repository with the same methods as `memory.js`, `scripts/seed.js`, and `scripts/oversell-demo.js` firing 50 bookings at the last seat with `Promise.all`.
- **What came back:** The schema (users, events, ticket_tiers, bookings with PRIMARY KEY, FOREIGN KEY, UNIQUE and CHECK, including `CHECK (sold >= 0 AND sold <= capacity)`), `src/repositories/sqlite.js` with prepared `?` statements, the seed and oversell scripts, and `seed`/`oversell` in `package.json`.
- **What was wrong (or "nothing"):** The CHECK on `sold` did **not** catch the bug: every racing request saved `sold = 9 + 1 = 10`, so the column looked right while 50 bookings existed for 1 seat (a lost update). The demo had to count rows in `bookings`, not just read `sold`. SQLite also ignores FOREIGN KEY unless `PRAGMA foreign_keys = ON` is set on every connection. There is no signup yet, so bookings would fail their FOREIGN KEY on `users`; the repository inserts a bare user row the first time an id is seen (`INSERT OR IGNORE`).
- **Rules I was unsure about:** whether `users` should exist before Build 7 (kept it, with name, email and role empty for now).

### Prompt 2: fix it
- **What I asked:** Reserve seats with one atomic UPDATE and use the changed-row count; add `test/oversell.test.js`; show the demo before and after.
- **What came back:** `reserveSeats` and `releaseSeats` in both repositories, `bookingService.book` using `reserveSeats` instead of read-check-write, `cancel` using `releaseSeats`, and the oversell test. Demo before: 50 succeeded, 59 bookings for 10 seats. After: 1 succeeded, 49 `SOLD_OUT`, 10 bookings for 10 seats.
- **Why a lock variable or a second check does not work:** A second check reads the same stale number, because every request can read before any of them writes; checking twice only makes the gap smaller, not gone. A lock variable lives in one Node process, so a second server process (or a script writing to the same database) never sees it, and a forgotten unlock after an error blocks every later booking.
- **What was wrong (or "nothing"):** If saving the booking failed after the seat was taken, the seat stayed taken forever; added a `releaseSeats` in a `catch`. I checked that the test fails without the fix by putting the Build 4 lines back: all 4 oversell tests failed, then passed again with the fix. Known gap for Build 8: two cancel requests at the same moment could both pass the status check (refunds must release seats exactly once).

## Build 6

- **Prompt 1**: When an event has been successfully booked, I want to add a modal which pops up with text "Successful" with green tick icon, and a button that has "View ticket details".

- **What came back:** New state: showSuccess controls the modal.
handleBooked: replaces the bare setBooking passed to TicketForm. It stores the booking and opens the modal.
Render logic: while the modal is open, neither the form nor the Checkout is shown, so the ticket details only appear once the user dismisses the modal (via the button, backdrop click, or Escape).
onRestart: also resets showSuccess, so the flow is clean if the user starts over.

- **What was wrong (or "nothing"):** Due to my choice of colour for cards, the modal had a transparent background, I had to manually change the color of cards back to white (#fff).

## Build 7

## Build 9: QR check-in Using ngrok for the First Time

### Entry 1: Understanding what ngrok is and installing it

- **What I asked:** "I have a web app running on localhost:3000. How do I let a friend open it with a phone? I heard about ngrok, what is it and how do I install it?"

- **What came back:** The AI explained that ngrok creates a secure tunnel from a public URL to a port on my machine, so localhost can be reached from the internet. It gave install options (Homebrew on macOS, Chocolatey or the installer on Windows, a download or apt on Linux). It also said I would need a free ngrok account and an authtoken, and gave this command to run after installing:

  `ngrok config add-authtoken <YOUR_TOKEN>`

- **What was wrong (or "nothing"):** Nothing was wrong with the explanation, but I did not realize I had to sign up first. My first attempt to run ngrok failed with an "authentication required" error (ERR_NGROK_4018) because I had not added my authtoken. I fixed it by creating an account, copying the token from the dashboard, and running the command above.

---

### Entry 2: Starting my first tunnel

- **What I asked:** "ngrok is installed and my authtoken is set. What command do I run to expose my app on port 3000?"

- **What came back:** The AI told me to start my app first, then run:

  `ngrok http 3000`

  It said the terminal would show a "Forwarding" line like `https://explusion-zen-dwelled.ngrok-free.app -> http://localhost:3000`, and that I could share that HTTPS link. It also mentioned a local inspection dashboard at `http://127.0.0.1:4040` where I can see incoming requests.

- **What was wrong (or "nothing"):** The command worked, but two things surprised me that the AI had not warned me about:
  1. When my friend opened the link, they first saw an ngrok warning page ("You are about to visit...") and had to click "Visit Site". This is a free-plan interstitial, not a bug in my app.
  2. The URL changes every time I restart ngrok, so a link I sent earlier stopped working. I later learned the free plan includes one static domain I can claim in the dashboard.

---

### Entry 3: Fixing an error page

- **What I asked:** "ngrok shows an error page saying it can't reach my app (ERR_NGROK_8012). The tunnel looks like it's running. What's wrong?"

- **What came back:** The AI explained that the tunnel was fine, but ngrok could not connect to anything on the port I gave it. It listed the likely causes: my local server was not running, it was running on a different port, or it was only listening on a different address. It suggested checking that `http://localhost:3000` works in my own browser first, then restarting ngrok with the correct port.

- **What was wrong (or "nothing"):** The diagnosis was correct. My dev server had crashed, and after I restarted it everything worked. The only gap was that the AI did not suggest checking the 4040 inspection dashboard first, which would have shown me the failed requests right away.

