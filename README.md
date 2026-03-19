🤖 Discord Bot
Complete Guide — in Czech & English
discord.js v14 • Čeština / English • Slash commands • Node.js • Persistent storage

🚀 How to Run the Bot / Jak spustit bota

EN:
Download the ZIP and extract it into a folder. Rename .env.example to .env and fill in your Token, Client ID, and Guild ID from the Discord Developer Portal.
Open a terminal in the folder and run npm install to install dependencies.
Register slash commands with npm run deploy — you should see:
✅ Slash commands registered successfully.
Start the bot using npm start — you should see:
✅ Logged in as BotName#1234
Go to Discord and run /setup — choose your language.
This is the first command you must run!

⚠️ If commands don’t appear, make sure you ran npm run deploy, your GUILD_ID is correct, and Message Content Intent is enabled in the Developer Portal.

CZ:
Stáhni ZIP a rozbal ho do složky. Přejmenuj .env.example na .env a vyplň Token, Client ID a Guild ID z Discord Developer Portalu.
Otevři terminál ve složce a spusť npm install — nainstalují se závislosti.
Zaregistruj slash příkazy pomocí npm run deploy — v terminálu uvidíš:
✅ Slash commands registered successfully.
Spusť bota příkazem npm start — uvidíš:
✅ Logged in as BotName#1234
Na Discordu spusť /setup — vyber jazyk.
Tohle je první příkaz, který musíš spustit!

⚠️ Pokud se příkazy nezobrazují, zkontroluj npm run deploy, správné GUILD_ID a zapnutý Message Content Intent v Developer Portalu.

⚙️ /setup — First Step / První krok

EN:
Admin-only command. Sets the bot language (Czech or English).
Default language is Czech if not set. /help will show a warning until configured.

Run /setup → Click 🇨🇿 Czech or 🇬🇧 English → Done ✅

CZ:
Pouze pro administrátory. Nastaví jazyk bota (čeština nebo angličtina).
Výchozí jazyk je čeština. /help zobrazí varování, dokud není nastaveno.

Spusť /setup → Klikni 🇨🇿 Čeština nebo 🇬🇧 English → Hotovo ✅

📣 Message Commands / Příkazy pro zprávy

EN:
/say – Create styled announcements (color, text, channel, ping). Works in announcement channels. (Manage Messages)
/pm – Send private DM messages (optionally anonymous). (Manage Messages)
/buttonsay – Message with clickable buttons (links or interactions). (Manage Messages)
/timermsg – Schedule a message (1 min – 24 hours). (Manage Messages)
/autosay – Repeating messages with persistence (create / list / stop). (Manage Messages)
/poll – Voting system (buttons or reactions, one vote per user). (Manage Messages)

CZ:
/say – Stylizované oznámení (barva, text, kanál, ping). Funguje i v announcement kanálech. (Manage Messages)
/pm – Soukromá DM zpráva (volitelně anonymně). (Manage Messages)
/buttonsay – Zpráva s tlačítky (odkazy nebo interakce). (Manage Messages)
/timermsg – Naplánovaná zpráva (1 minuta – 24 hodin). (Manage Messages)
/autosay – Opakující se zprávy (create / list / stop). (Manage Messages)
/poll – Hlasování (tlačítka nebo reakce, jeden hlas na uživatele). (Manage Messages)

🛡️ Moderation / Moderace

EN:
/lock add – Permanently lock a channel (messages auto-deleted + warning). (Manage Channels)
/lock remove – Unlock channel. (Manage Channels)
/lock list – List all locked channels. (Manage Channels)

CZ:
/lock add – Trvale zamkne kanál (zprávy se mažou + varování). (Manage Channels)
/lock remove – Odemkne kanál. (Manage Channels)
/lock list – Seznam zamčených kanálů. (Manage Channels)

⚙️ Automation / Automatizace

EN:
/reactionrole – Create role buttons. Users can assign/remove roles automatically. (Manage Channels)

CZ:
/reactionrole – Vytvoří tlačítka pro role. Uživatelé si je mohou sami přiřadit nebo odebrat. (Manage Channels)

🔑 Permission System / Systém oprávnění

EN:
Admins always have full access. Others must be granted access via /permission.

/permission add – Grant access to a user or role

/permission remove – Remove access

/permission view – View allowed users/roles

ℹ️ If no permissions are set, only admins can use commands. Recommended: add moderator role.

CZ:
Administrátoři mají vždy plný přístup. Ostatní musí být přidáni přes /permission.

/permission add – Přidá přístup uživateli nebo roli

/permission remove – Odebere přístup

/permission view – Zobrazí seznam

ℹ️ Pokud nic nepřidáš, příkazy může používat jen admin. Doporučujeme přidat roli moderátorů.

📁 File Structure / Struktura souborů

discord-bot/
  commands/       — commands
  events/         — handlers
  utils/          — i18n, storage, permissions
  data/           — JSON storage
  .env            — secrets (DO NOT SHARE)
  .env.example    — template
  .gitignore      — ignores .env and data/

❓ Common Issues / Časté problémy

EN:
Commands not showing → Run npm run deploy, check GUILD_ID
"Application did not respond" → Bot crashed, check terminal
Cannot send messages → Check bot permissions
Roles not assigning → Bot role must be higher
DM failed → User disabled DMs or blocked bot
Autosay won’t stop → Use /autosay stop id:as_XXXX

CZ:
Příkazy nejsou vidět → Spusť npm run deploy, zkontroluj GUILD_ID
"Application did not respond" → Bot spadl, zkontroluj terminál
Bot neposílá zprávy → Zkontroluj oprávnění
Role nejdou → Role bota musí být výše
DM nejde → Uživatel má vypnuté DM nebo blokuje bota
Autosay nejde zastavit → Použij /autosay stop id:as_XXXX

Made with Claude.ai & own improvements
