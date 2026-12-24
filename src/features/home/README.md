# home

The first screen: a new conversation, with the field ready.

- Text, voice and avatar share their top (`shared/ui/modes`), so moving between them reads as one screen.
- The mask (`PrivateSwitch`) has the next conversation be private, in text, voice and avatar, for that one only.
- The choice of agent lives here (`AgentsSheet`) and holds for text and voice. In text it opens from the bar (`shared/ui/dock/DockTextField`), in voice from the title.
