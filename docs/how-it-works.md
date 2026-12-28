# How it works

```
your chat  →  hook (hooks/event.js)  →  data/sessions  →  server (127.0.0.1)  →  page
```

1. Each AI runs `hooks/event.js` when something happens: a message, a step, a permission, the end. The adapter in `src/adapters` turns that into the least the panel needs, and the hook saves one small file per type of event. It uses no network.
2. `src/state.js` turns those files into a state: working, waiting, done or idle.
3. The server gives that to the page, which draws the characters.

If the panel is off, the hooks still save the state, and the page that the browser kept says how to start it, with the whole path of the command. A visit from the phone does not get that path. If a hook fails, the chat goes on.

## Where things are

| Path | What it is |
|---|---|
| `bin/panel.js` | All the commands |
| `hooks/event.js` | What each AI runs |
| `src/adapters/` | One file per AI |
| `src/state.js`, `src/sessions.js` | From events to cards |
| `src/looks.js` | Which character each chat gets |
| `src/boss.js`, `src/boss-command.js` | Mailbox of the BOSS |
| `src/boss-chat.js` | Whether the chat of the BOSS was deleted |
| `src/usage.js` | Usage limits |
| `src/pace.js` | Whether a limit lasts until it resets |
| `src/halfdone.js` | When a chat that a limit stopped can go on |
| `src/update.js` | New versions of the panel |
| `src/designs.js`, `src/design-command.js`, `src/draw.js`, `src/pen.js` | Designed characters: checks, command and preview. `pen.js` draws the paper style without a browser |
| `src/reminder.js` | The note for the BOSS about projects without a design |
| `src/setup/desktop.js` | The icon on the desktop. It opens `panel app`: Edge or Chrome with `--app` |
| `src/titles.js` | Titles of the Codex chats |
| `src/server.js`, `src/access.js` | Server and who may use it |
| `src/setup/` | Installer, start with the computer |
| `src/setup/pending.js` | What is left to do in an AI after an update |
| `public/` | The page, the drawings and the app files |
| `public/skin.js`, `public/settings.js` | Which style the page has, and where it is chosen |
| `public/ink.js`, `public/trace.js`, `public/cast.js`, `public/paper-office.js`, `public/paper-game.js`, `public/paper.css`, `public/icon-paper*` | The paper style |
| `tools/make-paper.js` | Makes the small `paper-*.svg` drawings |
| `data/` | Your data. Never shared, ignored by Git |

## What the installer adds

| AI | File | Documentation |
|---|---|---|
| Claude Code | `~/.claude/settings.json` | https://code.claude.com/docs/en/hooks |
| Codex | `~/.codex/hooks.json` | https://learn.chatgpt.com/docs/hooks |
| Antigravity | `~/.gemini/config/hooks.json` | https://antigravity.google/docs/hooks |
| Gemini CLI | `~/.gemini/settings.json` | https://geminicli.com/docs/hooks/reference/ |

It respects `CLAUDE_CONFIG_DIR` and `CODEX_HOME`. Before changing a file it saves a copy next to it, named `….backup-<date>.json`. Uninstalling removes only the lines of the panel.

For Claude Code, the panel also looks at the list of open chats in `~/.claude/sessions` to know their names and whether they are still open. That format is internal and could change; without it the panel goes on with the hooks. A chat that has no events yet, because it was open before the panel was connected, is kept from that list with its folder, title, state and the time of its last activity.

## Characters

The main AI is the BOSS's. Without a BOSS it is the only one you connected. Each project of the main AI gets a color, a hat, a tool and a room, choosing what is used least, and keeps them in `data/projects.json`. Only a fingerprint of the folder is stored there. When the BOSS designs a look for a project (`panel design`, [character-design.md](character-design.md)), it is kept in `data/designs.json` and wins over the automatic one. A design is data, checked when it is saved and when it is read; it never contains code. Chats outside a project, and the other AIs, use the base character of their AI.

The project of a chat is the folder where it began, and it does not change if the chat visits another one. Only a chat that began without a project can move, once: to the first project it goes to work in. Temporary folders and the internal ones of the AIs do not count. The folder comes from the hooks (`cwd`, and `workspacePaths` in Antigravity) and, in Claude Code, also from its list of open chats.

When a new project has no design, the BOSS is told in its own chat, once for each project, the next time the person writes to it. The hook adds a short note next to that message (`additionalContext`, or `injectSteps` in Antigravity; `src/reminder.js`). It never starts an AI.

The BOSS shows the name of its chat, in the office and next to the box to write to it. While that chat has no title, it says BOSS.

## When the chat of the BOSS is deleted

Claude Code, Codex and Antigravity keep one file for each chat. When the one of the BOSS is gone, the page says so and shows the message for a new BOSS. The panel only checks that the file exists; it never opens it. A chat that is closed, silent or archived keeps its file, so it is still the BOSS.

A mistake would take the BOSS from the person, so with any doubt nothing changes: the panel must be looking in the folder where that chat lives (`boss claim` notes it), the file must have been there before, and it must still be missing 10 seconds later. Nothing is erased: the main AI, the characters and the messages stay, and if the file comes back, so does the BOSS. A message written meanwhile is refused.

It depends on the AI really deleting the file. If it only hides the chat from its list, as Claude Code has done with chats that another chat started and Antigravity CLI on Windows when the file is in use, the panel cannot know. Gemini CLI and the other AIs are not checked.

## The two styles

The page has a paper style, drawn by hand, and a pixel style, like an old video game. The person chooses in **Settings**; the choice stays in that browser (`localStorage`, `panel-style`), and without one it is paper. `public/skin.js` puts it in `data-style` of the page before anything is drawn. The icon of the tab and the page that says the panel is off follow it; the icon on the desktop does not.

- Both use the same page, the same data and the same places in the office (`Office.plan`). `Characters.paint` draws a character in the style of the moment.
- In the paper style every line is drawn three times by a slightly shaky hand (`Ink.hand`), and the three take turns. The colors for a dark screen are in `ink.js` and `paper.css`.
- Hats and tools are always data made of pixels, also the designed ones. `Trace` follows their edges and turns them into a drawing, so a design made for one style works in the other. `design preview` shows both.
- The rules of the paper style are all under `[data-style="paper"]`. After changing the pen or `tools/make-paper.js`, run `node tools/make-paper.js`.

## When one AI calls another

The commands that an AI runs inherit a variable with the id of its chat. If the helper's hook sees the one of a **different** AI, it notes who called it, and the card says so. A helper has nobody in front of it, so when it finishes it never asks for the person's attention. It leaves the panel 30 minutes after it becomes free, and comes back if it works again. The other chats stay until 7 days after their last activity, or until you delete them. One that is not known to be open and still waits after 12 hours stops asking for attention and rests with the free ones.

**Got it** ends the wait of a chat that left a question, reached its limit or was stopped by an error. A helper leaves the panel at once; any other chat goes to the free ones. A permission has no such button: it is answered in the chat. Antigravity and Codex report a spent limit as an error, so the panel tells it by its message ("quota reached", "hit your usage limit"), which is not saved. Codex tries most errors again by itself: the panel waits 2 minutes before it believes one, unless the chat closes.

Codex says it with the hook `PostModelRequest`. If you connected Codex before the panel used it, the panel tells you what to do. Until then, those chats look as working for 30 minutes and then rest.

| Caller | Variable | Documented |
|---|---|---|
| Claude Code | `CLAUDE_CODE_SESSION_ID` | Yes |
| Codex | `CODEX_THREAD_ID` | No |
| Antigravity | `ANTIGRAVITY_ROOT_CONVERSATION_ID` | No |
| Gemini CLI | `GEMINI_SESSION_ID` | No |

If a variable is missing, the helper still appears, without the name of its caller.

## Titles of the chats

Claude Code sends the title. Codex does not, so the panel asks for the title of the chats it shows with the `thread/read` request of `codex app-server`, at most every 5 minutes (1 minute for a new chat) and only while you look at the panel. It does not use the model. The answer also includes the start of the first message, which is dropped at once. A chat without a title shows its project or, without one, "Claude chat", "ChatGPT chat" or "Antigravity chat". A chat that another AI called from a temporary folder counts as one without a project. Antigravity has no way to ask for the titles alone.

## When an update needs something from you

A new version may need hooks that the one you installed did not have. The panel compares the settings of the AIs you connected with what it needs, and if something is missing it says so at the top, with the command to run (`install`, which shows the change and asks first). It never changes those settings by itself.

Codex also skips each new hook until you trust it in `/hooks`. The panel asks Codex which ones wait, with the `hooks/list` request of `codex app-server`, every 10 minutes while you look at the panel, or every 15 seconds while the notice is open. If your version of Codex cannot answer, only the first notice appears. Both go away by themselves when it is done.

**Got it** closes a notice for good, also after a restart: `data/config.json` keeps which hooks it was about (`seen`). Only something else shows again, such as another AI or a hook that a later version asks for. `node bin/panel.js status` still says which AI needs `install`.

## Usage limits

At most every 5 minutes, and only while you look at the panel, it asks the AIs you connected: `claude -p "/usage"`, `agy usage`, and the `account/rateLimits/read` request of `codex app-server`. Antigravity is asked sooner, after 1 minute, when its chats have done something since the last answer (its hooks say so) and when you come back to the panel, so a limit that runs out shows soon. If an answer ever costs tokens, the panel stops asking until it is restarted. To turn this off, put `"usage": false` in `data/config.json`.

When the week runs out, the 5 hours cannot be used either, so the panel shows them at 100 % until the week returns, whatever number their program gives. This goes for Claude, for Gemini, and apart for the Claude and GPT models of Antigravity.

### Will it last?

Under each limit the panel says whether it lasts until it resets at the pace of now, or about when it would run out. The pace is what was used in the last hour, for a limit of a few hours, or in the last 24 hours, for a longer one, so the night counts too. Without a reading that old it counts from the beginning of the period; if nobody looked for a while, from the last reading before that. It is an estimate: with less than 20 minutes of a 5-hour period, or less than a day of a week, it says that it is too soon to tell, and with data more than an hour old it says nothing.

For this it keeps the time and the percentage of the last readings in `data/usage-history.json`, never more than what the pace needs (about 50 for each limit). It asks nothing more to the AIs.

### Left half done

A chat that a spent limit stopped shows when its limit returns, or that it is back already. The panel says so only with a reading that proves it, from after the chat stopped. **Got it** moves the chat from the ones that need you to **Left half done**. A chat that waited for 12 hours goes there by itself. It leaves that list when it works again, when you press **Not needed**, or after 7 days, like any other chat. For Antigravity the panel looks at the limit of the model of that chat.

## Updates

At most every 30 minutes, and only while you look at the panel, it asks the official repository on GitHub, with `git fetch`, if `main` has something newer. Nothing about you or your chats is sent, and your files do not change. If there is a new version, the page says so. The first time you look after the panel starts, it always asks: to know right away, use `stop` and `start`.

It is installed only when you press **Update now**, or with `node bin/panel.js update`. The copy moves forward to exactly that version (`git merge --ff-only`) and the panel restarts. If the new one does not start, the copy goes back to the one before and the page says so. The page can only accept the version that the panel itself found: it cannot send an address or a command.

It needs Git, and a copy cloned from the official repository, in its branch `main` and without commits of your own. If files of the copy were changed, the page says that it cannot update by itself. To turn this off, put `"updates": false` in `data/config.json`.

## Another AI

Any tool that can run a command when something happens can send a JSON object on standard input to `node hooks/event.js other`:

```json
{ "session_id": "my-chat-1", "cwd": "/path/of/the/project", "event": "step", "tool": "edit" }
```

- `event`: `start`, `turn`, `step`, `batch`, `permission`, `end`, `error`, `interrupted` or `exit`.
- `tool`, for a step: `edit`, `read`, `search`, `shell`, `web`, `delegate`, `guide`, `browser`, `computer`, `image` or `tool`.
- `message`, for the end: only checked for a final question mark, never saved.
- `title` and `model` are optional.

Its chats use a neutral robot. To support an AI properly, add a file to `src/adapters` and its hooks to `src/setup/hooks.js`.
