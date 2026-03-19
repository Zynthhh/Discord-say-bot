# 🤖 Discord Bot

A feature-rich, modular Discord bot with interactive slash commands, a full permission system, announcement tools, and automated messaging.

---

## 📁 Project Structure

```
discord-bot/
├── index.js                  # Entry point
├── deploy-commands.js        # Register slash commands with Discord
├── config.json               # Bot token, client ID, guild ID
├── package.json
├── commands/
│   ├── help.js               # /help
│   ├── say.js                # /say
│   ├── pm.js                 # /pm
│   ├── lock.js               # /lock
│   ├── buttonsay.js          # /buttonsay
│   ├── reactionrole.js       # /reactionrole
│   ├── poll.js               # /poll
│   ├── timermsg.js           # /timermsg
│   ├── autosay.js            # /autosay
│   └── permission.js         # /permission
├── events/
│   ├── ready.js              # Bot startup
│   ├── interactionCreate.js  # Routes all interactions
│   ├── messageCreate.js      # Enforces channel locks
│   ├── messageReactionAdd.js # Reaction role assignment
│   └── messageReactionRemove.js # Reaction role removal
├── utils/
│   ├── storage.js            # Read/write JSON data
│   ├── embedBuilder.js       # Consistent embed helpers
│   └── permissionCheck.js    # Global permission logic
└── data/
    ├── permissions.json      # Custom permissions store
    ├── autosay.json          # Active repeating messages
    ├── locks.json            # Locked channels
    └── reactionroles.json    # Reaction role messages
```

---

## ⚙️ Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure `.env`

Copy the example file and fill in your values:
```bash
cp .env.example .env
```

```env
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_application_id_here
GUILD_ID=your_guild_id_here
```

- Get your token from [Discord Developer Portal](https://discord.com/developers/applications)
- `CLIENT_ID` = Your Application ID
- `GUILD_ID` = Right-click your server → Copy Server ID

> ⚠️ **Never commit `.env` to Git!** It's already in `.gitignore`.

### 3. Enable Required Intents
In the Developer Portal → Bot tab, enable:
- ✅ **Server Members Intent**
- ✅ **Message Content Intent**
- ✅ **Presence Intent**

### 4. Deploy slash commands
```bash
npm run deploy
```

### 5. Start the bot
```bash
npm start
```

---

## 🧠 Commands

### 📣 Messaging

| Command | Description | Permission |
|---|---|---|
| `/say` | Interactive embed announcement with color, channel & ping | Manage Messages |
| `/pm` | Send a DM to a user (with anonymous option) | Manage Messages |
| `/buttonsay` | Send a message with custom styled buttons | Manage Messages |
| `/timermsg` | Schedule a message to be sent after a delay | Manage Messages |
| `/autosay create` | Set up a repeating message on an interval | Manage Messages |
| `/autosay list` | View active repeating messages | Manage Messages |
| `/autosay stop` | Stop a repeating message by ID | Manage Messages |
| `/poll` | Create a button-based or reaction-based poll | Manage Messages |

### 🛡️ Moderation

| Command | Description | Permission |
|---|---|---|
| `/lock add` | Lock a channel — future messages are auto-deleted | Manage Channels |
| `/lock remove` | Unlock a channel | Manage Channels |
| `/lock list` | View all locked channels | Manage Channels |

### ⚙️ Automation

| Command | Description | Permission |
|---|---|---|
| `/reactionrole` | Create a reaction role message | Manage Channels |

### 🔑 Permissions

| Command | Description | Permission |
|---|---|---|
| `/permission add` | Grant a user/role access to commands | Administrator |
| `/permission remove` | Revoke access from a user/role | Administrator |
| `/permission view` | View all granted permissions | Administrator |

---

## 🔒 Permission System

### How it works

By default, only **Administrators** can use bot commands.

Admins can grant access to specific users or roles using `/permission add`:

```
/permission add type:user user:@someuser commands:say,pm,poll
/permission add type:role role:@Moderators commands:all
```

- Use `commands:all` to grant access to every command
- Use comma-separated names for specific commands: `say,pm,lock`
- Administrators **always** bypass all restrictions

### Revoking access

```
/permission remove type:user user:@someuser commands:say
/permission remove type:role role:@Moderators commands:all
```

---

## 🎭 Reaction Roles

1. Run `/reactionrole`
2. Select the channel for the message
3. Enter a title and description
4. Add emoji ↔ role pairs (right-click roles to get their ID)
5. Click **Publish**

Users react to receive their role, and un-react to remove it.

---

## 🔄 Autosay

Repeating messages survive bot restarts — intervals are restored from `data/autosay.json` on startup.

To stop a repeating message:
```
/autosay stop id:as_1234567890
```
The ID is shown when you create the autosay, and in `/autosay list`.

---

## 📝 Adding New Commands

1. Create `commands/mycommand.js` with:
```js
module.exports = {
  data: new SlashCommandBuilder().setName('mycommand')...,
  async execute(interaction) { ... },
  // Optional:
  async handleButton(interaction) { ... },
  async handleModal(interaction) { ... },
  async handleSelect(interaction) { ... },
};
```

2. Register the customId prefix in `events/interactionCreate.js`:
```js
const HANDLER_MAP = {
  ...
  'mycommand_': require('../commands/mycommand'),
};
```

3. Add the command name to `ALL_COMMANDS` in `commands/permission.js`

4. Re-run `npm run deploy`

---

## 🎨 Embed Colors

The bot uses a consistent color scheme:
- 🔵 **Blue** (`0x5865F2`) — Info / Default
- 🟢 **Green** (`0x57F287`) — Success
- 🔴 **Red** (`0xED4245`) — Error / Lock
- 🟡 **Yellow** (`0xFEE75C`) — Warning

---

## 📦 Dependencies

- [discord.js v14](https://discord.js.org/) — Discord API wrapper

---

## 📄 License

MIT
