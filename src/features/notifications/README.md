# notifications

- `components/NotificationsSheet.tsx` is the panel behind the bell: approvals and questions from the agents, and nothing else. An approval opens its own screen, because it must be read before it is given. A question is answered in place, or in its conversation for words of one's own.
- `components/OfferSheet.tsx` offers the phone's own notifications once, while the person waits for an answer. Android's question comes only after a yes here.

The rest of the phone's notifications (the address, the taps, what is hidden) is `src/shared/push`, because the settings need it too. Their page is in `features/settings`.
