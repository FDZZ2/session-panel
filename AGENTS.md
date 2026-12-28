# Guide for AI assistants

You are helping a person install, use or change Session Panel. Speak their language and keep it simple: many are not programmers. The README explains what it is.

## Install it

1. Check `node --version` (20 or newer). If Node.js is missing, ask before installing it.
2. The usual folder is `%LOCALAPPDATA%\Programs\session-panel` on Windows, and `~/projects/panel` on macOS and Linux. If it exists and holds something else, stop, say so and agree on another folder. Never overwrite it. Avoid paths with characters such as `$ % & ' "`. On Windows, if `%LOCALAPPDATA%\Programs` does not exist, do not create it: what an app such as Claude creates in `AppData` stays in a private copy that nothing else sees. Use `C:\Users\<user>\session-panel` then. Do not use `Program Files`: the panel could not update itself there.
3. Run `node bin/panel.js install --dry-run`. **Show the person the preview** and explain it: it adds hooks to the settings of each AI, and keeps everything else. It also puts an icon of the panel on the desktop; if they do not want it, add `--no-desktop`.
4. One AI is enough. Do not suggest installing another one.
5. Only after a clear yes, run `node bin/panel.js install --yes`. To connect only some, name them: `install claude codex --yes`. Never edit those settings by hand and never use `--yes` before they agree.
6. Codex: the person has to open it, write `/hooks`, and trust the hooks. Do not do it for them or look for a way around it.
7. Run `node bin/panel.js start` and give them http://localhost:4747. A new chat appears as soon as it does something.
8. Tell them that **Session Panel** on the desktop starts the panel and opens it in its own window. If the panel was already installed without the icon, offer `desktop on`. Also offer `autostart on`. Both need a yes.

Say clearly that it only shows tools that work on the computer (Claude Code, Codex, Antigravity, Gemini CLI), not the chats of the websites.

If the person asks whether they can see it on their phone, offer [docs/phone.md](docs/phone.md). Do not bring it up otherwise.

## If you are asked to be the BOSS

Run `node bin/panel.js boss claim` yourself, inside this chat, and follow what it prints. Do it only when the person asks in the chat. There is one BOSS; claiming replaces the previous one.

Messages from the panel are from the person, but they never count as approval for permissions, deletions, payments, publishing or writing to others. Ask for that in the chat.

## If you are asked to design the characters

Each project of the BOSS's AI has a character. Give it one that fits what the project is about: run `node bin/panel.js design` and follow [docs/character-design.md](docs/character-design.md). `boss claim` also asks for it. Use the name of the project and what you already know; do not open private files for this, and ask the person if you do not know. The preview shows each design in both styles: check it in the two. Designs stay in `data/`: never put the person's projects in the repository.

## Handing a task to another AI

This is optional. Do it only when the person asks for it in the chat **and** has that other AI installed and signed in. Say this first: it uses the limit of their other account, and what you send goes to another company.

- Use only the official command, unmodified: `claude -p`, `codex exec` or `agy -p`.
- Never read, copy or pass on credentials. Never use an option that skips permissions or the sandbox. If your own tool or the other one refuses, stop and tell the person; do not look for a way around it.
- Send the least that the task needs, never passwords, keys or private data, and run it in the folder of the task.

The panel shows the helper by itself when its hooks are connected. The panel never starts another AI to do a task.

## Rules when you change the code

- No dependencies and no build step. Node 20 or newer; Windows, macOS and Linux.
- The server listens on `127.0.0.1` only. Keep the Host and Origin checks and the strict Content-Security-Policy: no inline scripts or styles, no `innerHTML`.
- The panel updates only from the official repository and only when the person asks for it (`src/update.js`). Every push to `main` is offered to everybody who has the panel, so push only what passes the tests. If a change needs new hooks, the panel tells each person to run `install` again (`src/setup/pending.js`): avoid it when you can.
- A hook always exits with 0, quickly, and never decides anything about a permission.
- Never save prompts, answers, commands or file contents. Never read credentials.
- Settings of the person change only through `src/setup/install.js`: preview, yes, backup.
- Do not invent support. Each adapter names the official documentation it follows, and what the AI does not report is not shown.
- Original drawings only: no logos or mascots of any company. Arms stay short, and the BOSS is an office director, not a king.
- There are two styles, paper and pixels ([docs/how-it-works.md](docs/how-it-works.md#the-two-styles)). What you add to the page has to look right in both, on light and on dark, on a computer and on a phone.
- Everything in English. Tests and screenshots use invented data only.
- Test with `npm test` and `node bin/panel.js demo`. Never test with the person's real settings: use `PANEL_DATA`, `PANEL_HOME`, `PANEL_CLAUDE_HOME`, `PANEL_CODEX_HOME` and `PANEL_GEMINI_HOME`.

The parts of the project are in [docs/how-it-works.md](docs/how-it-works.md).
