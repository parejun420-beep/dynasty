# DYNASTY CITY Discord Bot

Discord.js v14 bot with interactive rules tabs and a whitelist application/ticket system.

## Deploy on Railway

1. Upload this project to a GitHub repository.
2. In Railway, create a new project and choose **Deploy from GitHub Repo**.
3. Select the repository.
4. Open the service's **Variables** tab and add:
   - `DISCORD_TOKEN` = your Discord bot token
   - `CLIENT_ID` = your Discord application ID
   - `GUILD_ID` = your Dynasty City Discord server ID
5. Railway should install dependencies using `npm install` and start the bot using `npm start`.
6. To register the slash commands, run `npm run deploy` once from the Railway service shell / one-off command environment after the variables are set. If you cannot run a one-off command, run it locally with the same three environment variables.
7. Invite the bot to your Discord server with the `bot` and `applications.commands` scopes.

## Discord bot setup

In the Discord Developer Portal, enable a bot user and copy its token. Do not share the token publicly.

Bot permissions required:
- View Channels
- Send Messages
- Embed Links
- Read Message History
- Manage Channels

## Configure your server

Edit `config.json` before deploying:
- Replace the sample rule text with Dynasty City's real rules.
- Set `staffRoleId` to your staff role ID.
- Optionally set `ticketCategoryId` to the category where application tickets should be created.
- Optionally set `applicationLogChannelId` to the channel where applications should be logged.
- Customize the questions in `src/index.js` if required.

The sample rules are placeholders. Replace them before publishing.

## Commands

- `/setup-rules` — posts the rules panel. Each Rules 1, Rules 2, etc. button privately displays its matching rule.
- `/setup-whitelist` — posts the whitelist panel with two application choices.

Only administrators can run the setup commands.

## Whitelist flow

Applicants choose With Voucher or No Voucher, fill out a Discord modal, and receive a private ticket channel. No Voucher applications are marked Interview Required. Staff can close tickets; the applicant can close their own ticket too.

## Important

- Use Node.js 20 LTS or newer.
- Keep the Railway service running as a worker/service; this bot does not need a web server or public domain.
- Never commit `.env` or expose your Discord bot token.
