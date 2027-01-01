# Data flow

Slovo JSON export → local Node.js process → MCP client over standard input and output → any model selected by that client.

The operator selects one file at launch. The process keeps a parsed snapshot and one pagination cursor in memory. There is no telemetry, listening HTTP port or history database. The server does not include file paths in tool responses. Local configuration, shell history and process listings can reveal a path to other local software.

The client can request all pages of an attached file. Limit the choice of client and input accordingly. Browser controls apply to the page, independently of exported copies. Ending the process stops new reads but cannot recall data already sent. The client controls its own retention and cloud transfer.
