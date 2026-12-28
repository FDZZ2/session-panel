# Session Panel

See all your AI coding chats at a glance. Every chat is a small animated character that works, waits for you, celebrates or sleeps, on a page that lives only on your computer.

![Session Panel with invented chats: two need the person, the others work in their rooms](docs/paper.png)

- **Know who needs you.** Chats that ask a question or need a permission step to the front of the office.
- **Your limits in sight.** The 5-hour and weekly limits of every AI you use, together at the top, also the separate one for Claude and GPT in the plan of Antigravity. They turn red from 80 %, and each one says whether it lasts until it resets at the pace you go. The chats that a limit left half done tell you when you can go on.
- **Three AIs, three characters.** Quill the owl is Claude, Echo is ChatGPT and Dew is Google Antigravity.
- **A character for each project.** Your main AI gets a different color, hat, tool and room in every project, for good.
- **A BOSS that you choose.** Tell one chat it is the BOSS and you can write to it from the panel.
- **Two styles.** Drawn by hand on paper, or made of pixels like an old video game. Change it in **Settings**; every project keeps its character in both.
- **One AI is enough.** Connect only the ones you use. The panel shows nothing about the others, and you can add them later with the same command.
- **Private.** No account, no server on the internet, no tracking and no dependencies. It only needs Node.js.

> This is an independent project. It is not made, endorsed or supported by Anthropic, OpenAI or Google.

## What it works with

It shows chats from tools that **work on your computer**. It cannot see the normal chats on the claude.ai, chatgpt.com or gemini.google.com websites, or chats that run only in the cloud.

| AI | Tool | Working | Needs a permission | Asks a question | Writing from the panel to the BOSS |
|---|---|:-:|:-:|:-:|---|
| Claude | Claude Code (terminal, editor and desktop app) | ✓ | ✓ | ✓ | It answers by itself |
| ChatGPT | Codex (CLI and app) | ✓ | ✓ | ✓ | It reads it the next time you talk to it |
| Google | Antigravity (CLI and app) | ✓ | – | Partly | It reads it the next time you talk to it |
| Google | Gemini CLI | ✓ | ✓ | ✓ | It reads it the next time you talk to it |

A dash means that the tool does not tell anybody about it, so the panel cannot show it. Antigravity reports the questions it asks with its question tool, but not its last answer.

If one AI hands a task to another, the helper appears with its base character, who called it and when it finished. It leaves 30 minutes after it becomes free. Your own chats stay for 7 days.

Everybody is always at the office. Those who work have their own room, and if the rooms are full they work at a desk outside. Those who finish are free, and those who sleep use the sofa. This is the same office in the pixel style:

![The office on a busy day, with invented chats and limits](docs/office.png)

## Install

You need [Node.js](https://nodejs.org) 20 or newer, [Git](https://git-scm.com), and at least one of the tools above.

There are two ways. Both end the same, and nothing in your settings changes until you say yes.

### Let your AI install it

Open one of those tools and write:

> Install https://github.com/FDZZ2/session-panel for me. First read its AGENTS.md: it says which folder to use.

It shows you what it is going to change, waits for your yes and gives you the address of the panel. The instructions it follows are in [AGENTS.md](AGENTS.md).

### Install it yourself

1. Download it. If the folder already has something else, choose another one.

   On Windows, in PowerShell. This is where Windows keeps the programs of one person, and it does not need an administrator:

   ```powershell
   git clone https://github.com/FDZZ2/session-panel "$env:LOCALAPPDATA\Programs\session-panel"
   cd "$env:LOCALAPPDATA\Programs\session-panel"
   ```

   On macOS and Linux:

   ```sh
   git clone https://github.com/FDZZ2/session-panel ~/projects/panel
   cd ~/projects/panel
   ```

2. Look around first, with invented chats. This changes nothing on your computer:

   ```sh
   node bin/panel.js demo
   ```

   Open http://localhost:4748, and press Ctrl+C when you finish.

3. Connect your AIs. It shows exactly what it would add to their settings, makes a backup and asks before changing anything:

   ```sh
   node bin/panel.js install
   ```

   To choose, name them: `install claude codex antigravity gemini`.

   It also puts **Session Panel** on your desktop, unless you add `--no-desktop`.

4. **Only for Codex:** open it, write `/hooks`, and review and trust the hooks of the panel. Codex skips them until you do.

5. Open **Session Panel** from your desktop. Without the icon, use `node bin/panel.js start`.

The address is http://localhost:4747. Start a new chat and its character appears.

### After installing

**As an app:** the icon on your desktop starts the panel if it is not running and opens it in its own window, with Edge or Chrome. With other browsers it opens as a normal page. On Linux, the desktop may ask you to allow the icon the first time.

Your browser can also install it, with **Install as an app** at the bottom of the panel. That one needs the panel to be running already.

**Start it with your computer (optional):** `node bin/panel.js autostart on`

## Choose the BOSS

Press **Choose your BOSS** in the panel, copy the text and paste it in the chat you prefer. That chat runs one command and puts on a suit.

- Its AI becomes your main AI: its projects get their own characters. The other AIs help with their base character.
- It designs a character for each of your projects, with a color, a hat and a tool that fit what the project is about. If you do not like one, ask it in that chat to change it. The rules are in [docs/character-design.md](docs/character-design.md).
- You can write to it from the panel and get answers and files back.
- A message from the panel can never approve a permission. You do that in the chat itself.
- To change it, do the same in another chat. There is only one BOSS.
- If you delete its chat, the panel notices, says so and shows the text again for a new one. Closing or archiving the chat changes nothing.

## Commands

Run them in a terminal, inside the folder of the panel. From any other folder, write the whole path: `node "C:\Users\<user>\AppData\Local\Programs\session-panel\bin\panel.js" start`. When the panel is off, its page gives you that command ready to copy.

| Command | What it does |
|---|---|
| `node bin/panel.js start` / `stop` / `status` | Start it, stop it, or see how it is |
| `node bin/panel.js demo` | Show it with invented chats |
| `node bin/panel.js install` / `uninstall` | Connect or disconnect your AIs (`--dry-run` only shows the change) |
| `node bin/panel.js update` | Look for a new version, install it and restart |
| `node bin/panel.js autostart on` / `off` | Start it when you sign in, or not |
| `node bin/panel.js desktop on` / `off` | Create or delete the icon on the desktop |

`PANEL_PORT` changes the port.

## Your privacy

- The page is served only to your own computer (`127.0.0.1`). Other websites cannot read it.
- The panel saves the state of each chat, its title, the folder where it began, the model and the steps of its plan. It does **not** save what you write, what the AI answers, commands or file contents. The one exception is the mailbox of the BOSS, which is deleted after 7 days.
- Everything is in the `data` folder, inside the panel. Chats without activity are deleted after 7 days.
- The usage bars come from each tool's own command. The panel never opens a password, key or token.
- To know if there is a new version, it asks this repository on GitHub from time to time. It sends nothing about you, and you can [turn it off](docs/how-it-works.md#updates).
- It cannot approve anything or run what the page sends, and a failure in the panel never stops a chat.

More detail in [docs/how-it-works.md](docs/how-it-works.md).

## Update and uninstall

When there is a new version, the panel says so at the top: press **Update now**. It installs it and restarts by itself. You can also run `node bin/panel.js update`. With an old copy that does not have this yet: `git pull`, then `node bin/panel.js stop` and `start`.

Uninstall:

```sh
node bin/panel.js uninstall
node bin/panel.js autostart off
node bin/panel.js stop
```

The first one also deletes the icon on the desktop. Then delete the folder. If you installed the app from the browser, remove it from its own menu.

## If something does not work

- **No characters:** run `node bin/panel.js status`, and start a *new* chat after installing. In Codex, check `/hooks`.
- **"Another program is using port 4747":** choose another port with `PANEL_PORT`.
- **"This version of the panel needs one more step":** a new version listens to more things. Copy the command into a terminal, read what it adds and accept it. In Codex, also trust it in `/hooks`; trusting alone does not add what is missing. The notice goes away by itself when it is done, or for good with **Got it**. `node bin/panel.js status` still says what is missing.
- **"The new version is installed. Stop and start the panel to use it":** the panel could not restart by itself. Run `node bin/panel.js stop` and then `start`.
- **You want to move the folder:** stop the panel and close your AIs first. Move the whole folder, with `data` inside, and run `install` there again, so that the settings and the icon point to the new place. If the panel starts with your computer, also run `autostart on` again. In Codex, trust the hooks again in `/hooks`, and ask the BOSS to claim its place again.
- **"Windows keeps a copy of the panel that only one app sees":** an app such as Claude downloaded it into a folder that did not exist yet, and Windows hid it from everything else. Delete the copy that the message names and download it again from PowerShell, as above.
- **No usage bar:** the tool is not signed in, or it did not give a number. The panel never makes one up.

## License

[MIT](LICENSE). The typefaces Newsreader, Instrument Sans, Pixelify Sans and Tektur use the SIL Open Font License; see [licenses](licenses).
