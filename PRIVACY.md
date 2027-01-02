# Data flow

Slovo JSON export → local Node.js process → MCP client over standard input and output → any model selected by that client.

The file reader, search and demo work without network access. Installing dependencies or launching with `npx` can contact npm. For an offline start, [build once](README.md#set-up-from-source) and run the installed entry point directly with Node.

The operator selects one file at launch. The process keeps a parsed snapshot in memory. Transcript pages and search results use separate single-use cursors. While more matches are available, the search cursor also holds the query in memory.

There is no telemetry, listening HTTP port or history database. The server does not include file paths in tool responses. Local configuration, shell history and process listings can reveal a path to other local software.

The client can request all pages of an attached file. Limit the choice of client and input accordingly. Browser controls apply to the page, independently of exported copies. Ending the process stops new reads but cannot recall data already sent. The client controls its own retention and cloud transfer.

## Experimental browser mode

A browser companion sends selected results to a local native host. A Unix socket connects the host to a single running server. The server validates and projects the reply for each call. The browser is responsible for consent and invalidation on each document or permission change. The native host trusts the operating system account, the registered launcher and the allowed extension. File permissions do not isolate malicious software running as the same OS user. Do not share the socket name, browser profile or launcher with an untrusted client.
