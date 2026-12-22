/**
 * Sample work, until the app signs in to the platform and loads the real one.
 *
 * The answer is a real event log folded by the platform's own reducer, so the
 * chat draws exactly what it will draw for a live conversation.
 */
import { createTimeline, finalizeTimeline, reduceTimelineEvents } from "@/core";

import type {
  AgentSummary,
  Conversation,
  ConversationSummary,
  RunningJob,
  VoiceLines,
  WaitingItem,
} from "./types";

export type SampleWork = {
  waiting: WaitingItem[];
  running: RunningJob[];
  recent: ConversationSummary[];
  agents: AgentSummary[];
  conversation: Omit<Conversation, "id">;
  voice: VoiceLines;
  /** The answer to the suggested step, and to anything else. */
  replies: { suggested: string; other: string };
};

type Bill = { month: string; kwh: number; file: string };

/** The event log of the sample answer: three files read, then text, a chart and text. */
function answerEvents(bills: Bill[], before: string, chartTitle: string, after: string) {
  const start = Date.UTC(2026, 11, 22, 8, 0, 0);
  const reads = bills.flatMap((bill, index) => {
    const call = { toolCallId: `bill-${index}`, timestamp: start + index * 4000 };
    return [
      { ...call, type: "TOOL_CALL_START", toolCallName: "read_file" },
      { ...call, type: "TOOL_CALL_ARGS", delta: JSON.stringify({ file_path: bill.file }) },
      { ...call, type: "TOOL_CALL_END" },
      {
        ...call,
        type: "TOOL_CALL_RESULT",
        content: `${bill.kwh} kWh`,
        timestamp: call.timestamp + 3500,
      },
    ];
  });
  return [
    { type: "THINKING_START", timestamp: start },
    ...reads,
    { type: "THINKING_END", timestamp: start + 12000 },
    { type: "TEXT_MESSAGE_CHUNK", delta: before },
    {
      type: "CUSTOM",
      name: "RENDER_CHART",
      value: {
        chart_id: "bills",
        type: "bar",
        title: chartTitle,
        x_key: "month",
        series: [{ key: "kwh", label: "kWh" }],
        data: bills.map(({ month, kwh }) => ({ month, kwh })),
      },
    },
    { type: "TEXT_MESSAGE_CHUNK", delta: after },
  ];
}

function conversationOf(question: string, events: ReturnType<typeof answerEvents>, next: string) {
  const timeline = finalizeTimeline(reduceTimelineEvents(createTimeline(), events), "completed");
  return {
    agent: "Omni",
    suggestion: next,
    messages: [
      { id: "question", role: "user" as const, text: question },
      { id: "answer", role: "assistant" as const, timeline, running: false },
    ],
  };
}

const english = (): SampleWork => ({
  waiting: [
    {
      kind: "approval",
      id: "offer",
      agent: "Omni",
      ask: "Send the offer to Maria Lekka?",
      ago: "2 min",
      fields: [
        { label: "To", value: "maria.lekka@example.com" },
        { label: "Subject", value: "Offer for the terrace solar panels" },
      ],
      body: "Hello Maria,\n\nHere is the offer we discussed: 12 panels, 5.4 kW, €7,900 with installation. It is valid until 15 January.\n\nShall we set a visit for next week?",
      file: "offer-lekka.pdf",
      confirmation: "Sent to Maria.",
    },
    {
      kind: "question",
      id: "scope",
      agent: "Deep Research",
      ask: "Only Athens, or all of Greece?",
      ago: "10 min",
      options: ["Only Athens", "All of Greece"],
    },
  ],
  running: [
    {
      id: "solar",
      title: "Solar panels in apartment blocks",
      step: "Reading source 9 of 14",
      done: 9,
      total: 14,
    },
  ],
  recent: [
    { id: "brief", agent: "Omni", title: "Morning brief", when: "7:30", unread: true },
    {
      id: "trip",
      agent: "Omni",
      title: "Three days in Ioannina",
      when: "Yesterday",
      unread: false,
    },
    {
      id: "invoices",
      agent: "Invoices",
      title: "November invoices",
      when: "Yesterday",
      unread: false,
    },
    { id: "menu", agent: "Omni", title: "Christmas menu for ten", when: "Sunday", unread: false },
  ],
  agents: [
    { id: "omni", name: "Omni", purpose: "Anything" },
    { id: "research", name: "Deep Research", purpose: "Long searches with sources" },
    { id: "invoices", name: "Invoices", purpose: "Your own agent" },
  ],
  conversation: conversationOf(
    "Why was my electricity bill so high in November?",
    answerEvents(
      [
        { month: "Sep", kwh: 254, file: "bill-sep.pdf" },
        { month: "Oct", kwh: 268, file: "bill-oct.pdf" },
        { month: "Nov", kwh: 412, file: "bill-nov.pdf" },
      ],
      "## The water heater. It accounts for almost all of the increase.\n\nYou used **412 kWh**, against 268 in October. The extra use falls between 6 and 9 in the morning, every day.",
      "Electricity per month",
      "Set a timer for 5 to 6:30 and you should save about €25 a month.",
    ),
    "Remind me to buy a timer",
  ),
  voice: {
    agent: "Omni",
    question: "What do I have tomorrow?",
    reply: "Two things. The dentist at ten, and Maria's visit at five.",
  },
  replies: {
    suggested: "Done. I'll remind you tomorrow at 10.",
    other: "This is a sample answer. Real ones come once the app is connected to the platform.",
  },
});

const greek = (): SampleWork => ({
  waiting: [
    {
      kind: "approval",
      id: "offer",
      agent: "Omni",
      ask: "Να στείλω την προσφορά στη Μαρία Λέκκα;",
      ago: "2 λεπτά",
      fields: [
        { label: "Προς", value: "maria.lekka@example.com" },
        { label: "Θέμα", value: "Προσφορά για τα φωτοβολταϊκά της ταράτσας" },
      ],
      body: "Καλησπέρα Μαρία,\n\nΣου στέλνω την προσφορά που είπαμε: 12 πάνελ, 5,4 kW, 7.900 € με την τοποθέτηση. Ισχύει μέχρι 15 Ιανουαρίου.\n\nΝα κλείσουμε επίσκεψη για την άλλη εβδομάδα;",
      file: "prosfora-lekka.pdf",
      confirmation: "Στάλθηκε στη Μαρία.",
    },
    {
      kind: "question",
      id: "scope",
      agent: "Deep Research",
      ask: "Μόνο Αθήνα ή όλη την Ελλάδα;",
      ago: "10 λεπτά",
      options: ["Μόνο Αθήνα", "Όλη η Ελλάδα"],
    },
  ],
  running: [
    {
      id: "solar",
      title: "Φωτοβολταϊκά σε πολυκατοικίες",
      step: "Διαβάζει την πηγή 9 από 14",
      done: 9,
      total: 14,
    },
  ],
  recent: [
    { id: "brief", agent: "Omni", title: "Πρωινή σύνοψη", when: "7:30", unread: true },
    { id: "trip", agent: "Omni", title: "Τριήμερο στα Γιάννενα", when: "Χθες", unread: false },
    {
      id: "invoices",
      agent: "Invoices",
      title: "Τιμολόγια Νοεμβρίου",
      when: "Χθες",
      unread: false,
    },
    {
      id: "menu",
      agent: "Omni",
      title: "Χριστουγεννιάτικο μενού για δέκα",
      when: "Κυριακή",
      unread: false,
    },
  ],
  agents: [
    { id: "omni", name: "Omni", purpose: "Για τα πάντα" },
    { id: "research", name: "Deep Research", purpose: "Μεγάλες έρευνες με πηγές" },
    { id: "invoices", name: "Invoices", purpose: "Ο δικός σου agent" },
  ],
  conversation: conversationOf(
    "Γιατί ήρθε τόσο ψηλά ο λογαριασμός ρεύματος τον Νοέμβριο;",
    answerEvents(
      [
        { month: "Σεπ", kwh: 254, file: "logariasmos-sep.pdf" },
        { month: "Οκτ", kwh: 268, file: "logariasmos-okt.pdf" },
        { month: "Νοε", kwh: 412, file: "logariasmos-noe.pdf" },
      ],
      "## Ο θερμοσίφωνας. Από εκεί βγαίνει σχεδόν όλη η αύξηση.\n\nΈκαψες **412 kWh**, ενώ τον Οκτώβριο 268. Η επιπλέον κατανάλωση πέφτει κάθε μέρα από τις 6 ως τις 9 το πρωί.",
      "Ρεύμα ανά μήνα",
      "Με χρονοδιακόπτη από τις 5 ως τις 6:30 θα γλιτώνεις περίπου 25 € τον μήνα.",
    ),
    "Θύμισέ μου να πάρω χρονοδιακόπτη",
  ),
  voice: {
    agent: "Omni",
    question: "Τι έχω αύριο;",
    reply: "Δύο πράγματα. Οδοντίατρο στις δέκα και την επίσκεψη της Μαρίας στις πέντε.",
  },
  replies: {
    suggested: "Έγινε. Θα σου το θυμίσω αύριο στις 10.",
    other:
      "Αυτή είναι μια δοκιμαστική απάντηση. Οι αληθινές έρχονται όταν η εφαρμογή συνδεθεί με την πλατφόρμα.",
  },
});

export function sampleWork(language: string): SampleWork {
  return language === "el" ? greek() : english();
}
