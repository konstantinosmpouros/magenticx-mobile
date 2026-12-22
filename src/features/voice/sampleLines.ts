/** What the voice screen plays until it is connected to the platform. */
const ENGLISH = {
  question: "What do I have tomorrow?",
  reply: "Two things. The dentist at ten, and Maria's visit at five.",
};
const GREEK = {
  question: "Τι έχω αύριο;",
  reply: "Δύο πράγματα. Οδοντίατρο στις δέκα και την επίσκεψη της Μαρίας στις πέντε.",
};

export const sampleLines = (language: string) => (language === "el" ? GREEK : ENGLISH);
