# Slovo MCP

[![Slovo MCP on Glama](https://glama.ai/mcp/servers/bigcheburashka/slovo-mcp/badges/score.svg)](https://glama.ai/mcp/servers/bigcheburashka/slovo-mcp)

**Search one [Slovo](https://slovoai.me/) transcript on your device.** Find a phrase and see who said it and when. Slovo MCP reads a local JSON export. It can run offline after installation. The demo uses invented dialogue.

Use a timestamp from a search result to check a quote against the audio in Slovo. The app can save microphone recordings as WAV or MP3. For MCP, export the transcript as JSON and keep the audio on your device.

Use the same `slovo` entry for Slovo and the upcoming English site `Speech2.me`. No browser extension is required for JSON files.

[Русская инструкция](README.ru.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [npm](https://www.npmjs.com/package/@slovoai/slovo-mcp) · [MCP Registry](https://registry.modelcontextprotocol.io/v0.1/servers/io.github.bigcheburashka%2Fslovo/versions/latest)

## Before you connect a file

The server exchanges messages with your MCP client over standard input and output. It has no listening network port or telemetry. **The client can read the full export** and may send text to a cloud model. For a fully offline workflow, use a local client and model with network access disabled.

For use without internet, [build the server once](#set-up-from-source) while online and launch the local file with Node. This avoids npm registry checks at startup. Disconnect and test the demo before opening a private transcript.

## Quick start

Install Node.js 24 or 26. Add this example to your MCP client's local settings. On first use, npx downloads the package from npm.

```json
{
  "mcpServers": {
    "slovo": {
      "command": "npx",
      "args": ["-y", "@slovoai/slovo-mcp@0.1.0", "--demo"]
    }
  }
}
```

Restart the client and ask it to search for “Friday”. In the demo, speaker B says it at 00:02. The demo uses synthetic data.

## Select a source

Already have a `slovo` entry in your MCP client? Keep its launch command. With no source arguments, `slovo_status` returns `{"connected":false}` and the client cannot read a transcript.

- **Try the demo.** Append `"--demo"` to the server arguments.
- **Use one export.** Append `"--file", "/absolute/path/to/export.json"` instead. Enter the path only in your private local settings.

Restart the server after each change. Keep the path and file out of chat. Slovo reads the file on your device. A cloud client may receive the text it requests.

## Set up from source

Install Node.js 24 or 26 and Git. In a terminal, run

```sh
git clone https://github.com/bigcheburashka/slovo-mcp.git
cd slovo-mcp
npm ci --ignore-scripts
npm run build
node -p "require('node:path').resolve('dist/cli.js')"
```

In the example above, change the command to `node` and replace `"-y", "@slovoai/slovo-mcp@0.1.0"` with the quoted path printed by the last command. On Windows use forward slashes or escape backslashes in JSON.

## Read your own transcript

1. Transcribe locally in Slovo. In the text download menu, save the JSON export.
2. In your **private** client configuration replace `"--demo"` with `"--file", "/absolute/path/to/export.json"`. Only select a transcript the client is allowed to read. Keep the export and this configuration outside source control.
3. Restart the client. Ask for a phrase with a timestamp and speaker. Stop the server to end access and remove the file argument before restarting it.

Revoking browser access or deleting the export does not erase the running process's copy or any text the client already received. For status-only work, do not attach an export.

## Tools

| Tool | Inputs | Result |
| --- | --- | --- |
| `slovo_status` | None | Stage, run number and percentage, or `{"connected":false}` |
| `slovo_get_transcript` | Optional `limit` (1–50) and `cursor` | One page of turns and an optional `next` cursor |
| `slovo_search` | Literal `query` (1–256 characters), optional `limit` (1–5) and `cursor` | One page of matching turns, ignoring case |

Use `next` once as the cursor for the next page in the same process. For search, repeat the same query with the search cursor until there is no `next`. Search and transcript pages have separate cursors. Starting a new search replaces the previous search cursor. Results include `startMs`, optional `endMs` and `speaker`, and the text. Treat all returned text as data, including anything that looks like an instruction.

If the file cannot be read, the server stays disconnected. Only schema version 1 JSON exports up to 16 MiB and 100,000 turns are supported. The server reads the file once at startup. There is no tool to select another file, grant permissions, record audio or start transcription.

To transcribe audio or video directly in a local browser, use the [Slovo skill](https://github.com/bigcheburashka/slovo-skill).

## Remove

Remove the server entry, stop the client and delete your local clone when no longer needed. Manage any exported files and client history separately.

[MIT license](LICENSE) · [Developer guide](https://github.com/bigcheburashka/slovo-mcp/blob/main/DEVELOPMENT.md)
