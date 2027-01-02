# Slovo MCP development

## Browser transport preview

The repository also includes an experimental [Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) host for desktop integration testing. The browser companion is not distributed with this project. The demo and file modes need no extension.

A test launcher starts the server with `--browser DIRECTORY` pointing to a dedicated, short, owner-only directory (mode 0700) on a little-endian Unix system. The server creates one randomly named socket. The launcher supplies the basename without the suffix as a one-use pairing code to the operator. Keep this directory and code private. Do not pass the code in a chat.

The registered launcher invokes `node dist/native.js DIRECTORY EXTENSION_ID CALLER_ORIGIN` with the browser-supplied caller origin. Its manifest must allow only the specific extension ID. The browser initiates the connection for the selected document. The companion shows the name supplied by the MCP client. This is a label, not proof of identity. The operator has one minute to confirm the client and scope. Until then, even status requests stay disconnected. No tool can pair, choose a tab or grant access. Disconnecting requires a fresh process and a new pairing.

## Development

Run `git config core.hooksPath .githooks` with [Gitleaks](https://github.com/gitleaks/gitleaks) installed, then `npm test` and `node scripts/check-pack.mjs`. The package check builds an npm archive, verifies its file list, installs it into a temporary directory with lifecycle scripts disabled and runs the stdio tests against the installed command. All fixtures are synthetic.

The registry manifest in `server.json` starts with no input selected. Keep its package name and release version in sync with `package.json`, the lockfile and the version returned at MCP initialization. The manifest describes the intended registry entry. The source installation remains available independently.
