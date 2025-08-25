# API Engineer

Test APIs without leaving VS Code. A lightweight, fast, and clean webview experience—think mini Postman/Thunder Client inside your editor.

## Features

- Methods: GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS
- Params, Headers, Body (JSON / Text / Form)
- Bearer Authorization
- Response viewer with status, headers, size, and timing
- Collections and History to save and reuse requests
- Environment variables to templatize URLs/headers/body
- Export/Import data (history, collections, envs)

## Installation

- From VS Code: Extensions view → search for "API Engineer" → Install
- Or install the packaged VSIX: Extensions view → … menu → Install from VSIX…

## Usage

1. Open the side view: View → Appearance → Activity Bar → API Engineer
2. Or run the command: API Engineer: Open
3. Enter the URL, select the method, set headers/body as needed, and Send
4. Save requests to Collections and organize them
5. Manage environments in the sidebar and reference them in requests

### Commands

- API Engineer: Open (command id: `apiTester.open`)

### Views

- Side panel: "API Engineer" (view id: `apiTester.view`)

## Data handling

- All data (history, collections, environments) is stored locally in VS Code global state on your machine.
- Requests are sent using VS Code’s extension host runtime (Node 18+ `fetch`). No external services are used.

## Requirements

- VS Code 1.85.0 or newer

## Development

Prereqs: pnpm 9+, Node 18+

1. Install deps: `pnpm install`
2. Build: `pnpm run compile`
3. Launch: Press F5 to open an Extension Development Host and run "API Engineer: Open"

Packaging:

- Create a VSIX: `pnpm run package`
- Publish (Marketplace): set `VSCE_PAT` then `pnpm run publish`

## Release Notes

See [CHANGELOG.md](./CHANGELOG.md).

## License

MIT ©
