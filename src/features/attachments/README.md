# attachments

The plus in the bar: photos, the camera and files, chosen with the phone's own pickers.

- `pick.ts` opens a picker and answers with what was chosen. Nothing else knows the pickers.
- The chosen files wait in `shared/attachments`, because the dock draws them and the chat sends them. It holds the platform's limits too.
- They stay on the phone for now. Uploading comes with the real conversations.
