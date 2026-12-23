# attachments

The plus in the bar: photos, the camera and files, chosen with the phone's own pickers; research and the agent's commands; and how freely the agent works.

- `pick.ts` opens a picker and answers with what was chosen. Nothing else knows the pickers.
- The chosen files wait in `shared/attachments`, because the dock draws them and the chat sends them. It holds the platform's limits too.
- What a message is for (a command, going on with a research) is decided in `shared/commands`. The panel only shows and changes it.
