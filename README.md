# sheetautoedit

A terminal app that lets you edit any Google Spreadsheet using natural language. Paste a sheet link, type what you want to change, and the AI handles the rest.

```
sheets> read the first 10 rows from https://docs.google.com/spreadsheets/d/1hBz.../edit
sheets> delete row 11, Erwin cancelled
sheets> add a SUM formula in E1 for A1:D1
sheets> make the header row bold with a blue background
```

## How It Works

```
You type in terminal
  -> TUI chat loop
    -> Claude Agent SDK (Sonnet)
      -> In-process MCP server
        -> Google Sheets API (OAuth2)
```

Built with **Effect TS** for the functional core, **Claude Agent SDK** for the AI layer, and **googleapis** for Sheets/Drive access. Supports multi-line paste (WhatsApp exports, lists, tables).

## What It Can Do

- **Read** spreadsheet data, tabs, and metadata
- **Write** values and formulas (formulas like `=SUM()` just work)
- **Append** rows to existing data
- **Clear** ranges
- **Create** new tabs
- **Format** cells (bold, colors, borders, number formats)
- **List** your recent spreadsheets
- **Compare** pasted data against sheet contents

## Prerequisites

- [Bun](https://bun.sh) v1.0+
- A Google Cloud project with OAuth credentials
- An [Anthropic API key](https://console.anthropic.com/)

## Setup

### 1. Clone and install

```bash
git clone git@github.com:indraakkk/sheetautoedit.git
cd sheetautoedit
bun install
```

### 2. Set up Google Cloud OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or select an existing one)
3. Enable these APIs:
   - **Google Sheets API**
   - **Google Drive API**
4. Go to **APIs & Services** > **OAuth consent screen**
   - Set User Type to **External**
   - Fill in the app name (e.g. "sheetautoedit")
   - Add your email as a **Test user**
5. Go to **APIs & Services** > **Credentials**
   - Click **Create Credentials** > **OAuth 2.0 Client ID**
   - Application type: **Desktop App**
   - Copy the **Client ID** and **Client Secret**

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` with your values:

```
ANTHROPIC_API_KEY=sk-ant-...
GOOGLE_CLIENT_ID=xxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxxxx
```

### 4. Run

```bash
bun run src/index.ts
```

On first run, your browser will open for Google sign-in. After authenticating, the token is cached at `~/.sheetautoedit/token.json` — you won't need to log in again.

> When you see the "Google hasn't verified this app" warning, click **Continue**. This is normal for personal/test apps.

## Usage

```
sheets> list my spreadsheets
sheets> read Sheet1!A1:D10 from <spreadsheet-id>
sheets> write "Hello" to A1
sheets> compare with this data:
        1. Alice - present
        2. Bob - absent
sheets> /help
sheets> /quit
```

You can paste a full Google Sheets URL — the app extracts the spreadsheet ID automatically.

## Project Structure

```
src/
  index.ts                         # Entry point: OAuth then TUI
  lib/
    errors/                        # Schema.TaggedError definitions
    services/
      GoogleAuthService.ts         # OAuth flow, token cache, refresh
      GoogleSheetsService.ts       # Read/write/append/clear/format
      AgentService.ts              # Claude Agent SDK wrapper
    layers/
      AppLive.ts                   # Effect Layer composition
  agent/
    tools.ts                       # MCP tool definitions
    system-prompt.ts               # Agent system prompt
  tui/
    chat-loop.ts                   # readline chat loop (multi-line paste)
    display.ts                     # Terminal formatting
```

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Bun |
| Functional core | Effect TS |
| AI | Claude Agent SDK (Sonnet) |
| Google APIs | googleapis (Sheets v4 + Drive v3) |
| TUI | readline + picocolors |

## License

MIT
