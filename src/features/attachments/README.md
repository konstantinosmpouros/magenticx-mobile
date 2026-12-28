# attachments

The plus in the bar: photos, the camera and files, chosen with the phone's own pickers; research and the agent's commands; the connectors; how long the agent thinks; and how freely it works.

- `pick.ts` opens a picker and answers with what was chosen. Nothing else knows the pickers.
- The chosen files wait in `shared/attachments`, because the dock draws them and the chat sends them. It holds the platform's limits too.
- What is chosen from a few (how long the agent thinks, how freely it works) has a page of its own in the panel, as the connectors have. The first page says how it stands.
- A connector is any MCP server the person has set up. It is on for every agent, or for none (`shared/servers`). New ones are added on the computer.
- The levels of thinking are those of the agent's model (`shared/workspace/effort.ts`). A model without levels has no such line.
- What a message is for (a command, going on with a research) is decided in `shared/commands`. The panel only shows and changes it.
