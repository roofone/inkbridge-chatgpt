# Run InkBridge for ChatGPT

Use Node.js 22.18 or newer.

```sh
npm ci
npm test
npm start
```

The HTTP server listens at `http://127.0.0.1:8787/mcp` and serves synthetic data. Connect an MCP client or the MCP Inspector and call `search_inkbridge_notes` with `{"title":"onboarding"}`. Then call `read_inkbridge_note` using the returned ID. The sample requires no tablet, Notion account or token.

## Connect a private collection later

1. Create a dedicated Notion internal connection with **Read content** capability. Share only the InkBridge notes database you want to make available. Use a test collection for the first connection.
2. Copy `.env.example` to `.env`. Fill in the connection token and the InkBridge notes **data source ID**. A database URL can contain a different ID. See [Notion’s data source guidance](https://developers.notion.com/reference/retrieve-a-data-source).
3. Configure your private MCP client to launch:

   ```sh
   node --env-file=/path/to/inkbridge-chatgpt/.env /path/to/inkbridge-chatgpt/server.mjs --stdio
   ```

For a ChatGPT workspace with private tunnel access, point [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) at that stdio command and limit the tunnel to the workspace whose members may read the collection. Follow [Connect and test your plugin](https://developers.openai.com/plugins/deploy/connect-chatgpt) to add it in ChatGPT. This prototype has no public live-notes transport.

Ask ChatGPT to find an InkBridge note by title, then ask it to read a specific result. The tool queries one configured Notion data source for InkBridge rows with a populated **Synced at** date. Before fetching any blocks, it verifies that the chosen page belongs to that source. It returns up to 6,000 characters from the first 25 top-level text blocks. Nested content, files, signed URLs, user profiles and notebook images stay outside the excerpt. Open the Notion page for complete notes.

The server does not write to Notion or connect to Drive, the tablet or the transcription model. It keeps no notebook database or transcript logs. A live excerpt is sent to the connected MCP client and may become part of a ChatGPT conversation. Keep the Notion token in your local environment and scope the integration and tunnel to the people allowed to read that collection.

## Checks

`npm test` exercises both MCP transports with synthetic notes and the Notion adapter with mock API replies. It checks data-source membership, attachment exclusion, excerpt limits and HTTP request bounds. Run `npm audit --omit=dev` to check the locked dependencies against published npm advisories.
