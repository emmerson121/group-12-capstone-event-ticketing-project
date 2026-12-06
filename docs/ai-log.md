# AI log

This is a list of the active AI logs we employed during development of the Event Ticketing Website.


## Build 3

What I changed myself: I reviewed the HTTP server rather than trusting the first draft.

What I fixed or verified: I simplified the response handling and error-status logic, and added or verified a static-file regression test to prevent requests escaping the public/ folder.

What was wrong: The original draft needed review and cleanup.

Status: Verify that these changes reflect my actual work.

## Build 4

What I changed myself: I reviewed the API error handling and shared domain rules.

What I fixed or verified: I added or preserved a code-to-status mapping so NOT_FOUND, SOLD_OUT, and FORBIDDEN receive appropriate statuses. I also kept shared validation rules in src/domain/validation.js.

What was wrong: Domain errors initially could have been treated as generic 400 responses.

Status: Verify that these changes reflect my actual work.


## Build 5

What I changed myself: I reviewed the database fix rather than relying only on the schema CHECK.

What I fixed or verified: I confirmed that atomic seat updates are required for concurrent booking requests and that the SQL changed-row count determines whether seats were reserved. I kept seat release as rollback logic if booking insertion fails and added or retained race tests for the last-ticket problem.

What was wrong: A regular read-check-write sequence could leave lost updates and overselling.

Status: Verify that these changes reflect my actual work.


## Build 6

What I asked: When an event has been successfully booked, I want to add a modal which pops up with text "Successful" with green tick icon, and a button that has "View ticket details".

What came back: New state: showSuccess controls the modal.
handleBooked: replaces the bare setBooking passed to TicketForm. It stores the booking and opens the modal.
Render logic: while the modal is open, neither the form nor the Checkout is shown, so the ticket details only appear once the user dismisses the modal (via the button, backdrop click, or Escape).
onRestart: also resets showSuccess, so the flow is clean if the user starts over.

What was wrong (or "nothing"): Due to my choice of colour for cards, the modal had a transparent background, I had to manually change the color of cards back to white (#fff).


## Build 9a: QR check-in Using ngrok for the First Time

### Entry 1: Understanding what ngrok is and installing it

What I asked: "I have a web app running on localhost:3000. How do I let a friend open it with a phone? I heard about ngrok, what is it and how do I install it?"

What came back: The AI explained that ngrok creates a secure tunnel from a public URL to a port on my machine, so localhost can be reached from the internet. It gave install options (Homebrew on macOS, Chocolatey or the installer on Windows, a download or apt on Linux). It also said I would need a free ngrok account and an authtoken, and gave this command to run after installing:

  `ngrok config add-authtoken <YOUR_TOKEN>`

What was wrong (or "nothing"): Nothing was wrong with the explanation, but I did not realize I had to sign up first. My first attempt to run ngrok failed with an "authentication required" error (ERR_NGROK_4018) because I had not added my authtoken. I fixed it by creating an account, copying the token from the dashboard, and running the command above.

---

### Entry 2: Starting my first tunnel

What I asked: "ngrok is installed and my authtoken is set. What command do I run to expose my app on port 3000?"

What came back: The AI told me to start my app first, then run:

  `ngrok http 3000`

  It said the terminal would show a "Forwarding" line like `https://explusion-zen-dwelled.ngrok-free.app -> http://localhost:3000`, and that I could share that HTTPS link. It also mentioned a local inspection dashboard at `http://127.0.0.1:4040` where I can see incoming requests.

What was wrong (or "nothing"): The command worked, but two things surprised me that the AI had not warned me about:
  1. When my friend opened the link, they first saw an ngrok warning page ("You are about to visit...") and had to click "Visit Site". This is a free-plan interstitial, not a bug in my app.
  2. The URL changes every time I restart ngrok, so a link I sent earlier stopped working. I later learned the free plan includes one static domain I can claim in the dashboard.

---

### Entry 3: Fixing an error page

What I asked: "ngrok shows an error page saying it can't reach my app (ERR_NGROK_8012). The tunnel looks like it's running. What's wrong?"

What came back: The AI explained that the tunnel was fine, but ngrok could not connect to anything on the port I gave it. It listed the likely causes: my local server was not running, it was running on a different port, or it was only listening on a different address. It suggested checking that `http://localhost:3000` works in my own browser first, then restarting ngrok with the correct port.

What was wrong (or "nothing"): The diagnosis was correct. My dev server had crashed, and after I restarted it everything worked. The only gap was that the AI did not suggest checking the 4040 inspection dashboard first, which would have shown me the failed requests right away.

## Build 9b:

What I changed myself: I adjusted the frontend and security implementation to match the actual React app.

What I fixed or verified: I moved API-documentation JavaScript out of inline HTML and kept the CSP without unsafe inline scripts. I also limited duplicate-scan responses to avoid exposing extra ticket information.

What was wrong: The original generated implementation did not fully match the React structure or CSP restrictions.

Status: Verify that these changes reflect my actual work.

