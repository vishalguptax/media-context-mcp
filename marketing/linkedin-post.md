# LinkedIn post — viral / human

---

A teammate sent me a 2-minute screen recording of a bug.

"It's all in there," he said.

Cool. So now I get to watch it. Scrub. Pause. Squint at a tiny red error toast that flashes for half a second. Rewind. Pause again. Type out what I saw so my AI could actually help.

And my AI, the same thing that refactored 400 lines while I sipped coffee, just sat there. Useless.

Because it can read code. It can read a screenshot. But it cannot watch a video.

That one broke my brain a little.

We've handed these models PhD-level reasoning, and they still can't watch a 10-second clip the way a 6-year-old can.

So I built the missing piece.

It's called media-context-mcp. An open-source MCP server that finally gives Claude, Cursor, Copilot (any MCP client) the ability to see video, hear audio, and read what's on screen.

You hand it something, it hands back context your AI can actually use:

→ A bug recording? It reads the exact error text off the screen.
→ A YouTube link? Summary plus transcript.
→ A voice note? Now it's text.
→ A UI that glitches for 100 milliseconds? It finds the exact frame, with the timestamp.

No "upload your video to our cloud." No API key. No bill.

It runs 100% on your machine. Your screen recordings of your internal app never leave your laptop. That part wasn't negotiable for me.

One line to try it:

npx -y media-context-mcp

Free, open source, and already live on npm, the official MCP Registry, and LobeHub.

Honestly, the wildest moment was the first time it worked. Watching my assistant describe a video back to me, frame by frame. Felt like the thing finally opened its eyes.

If your AI should be able to watch the videos you watch, here you go 👇
github.com/vishalguptax/media-context-mcp

Genuinely curious what you'd point it at first. A bug? A tutorial? A meeting you'd rather not sit through?

#AI #MCP #OpenSource #DeveloperTools #BuildInPublic

---

## Notes
- Em-dashes removed on purpose (they read as AI). Kept compound hyphens (2-minute, open-source) which are normal.
- Hook is a scene, not a pitch. First two lines do the work.
- Post WITH the carousel PDF as a Document post for ~2-3x reach; link in the first comment ranks better than in-body.
