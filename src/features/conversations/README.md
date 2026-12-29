# conversations

The side panel: past conversations by day, search, a new one, and the way to the settings.

- Fifty at a time, more as the list is scrolled. Pinned ones first.
- One asked on the side of another stands under it, the oldest first (`search.ts`). Its arrow folds them away, and the phone remembers it (`useFolded`). When the other is not in the list, or does not match the search, it stands by itself.
- The search ignores capitals and accents. It looks at titles, on the phone, and brings the older ones while it looks.
- Three dots mean the agent is still working there. One dot and a bolder title mean it is unread: the platform says so, for every device, and it ends when the conversation is before the person on one of them (`shared/push/onScreen.ts`). The menu marks it unread or read by hand.
- What can be done with a conversation is one menu (`shared/ui/manage`), here with a hold and in the conversation from its title. The panels it opens are here: name, link, report, delete.
- An archived one is in the settings. A private one is in no list.
