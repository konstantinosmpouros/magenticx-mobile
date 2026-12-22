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
  Day,
  RunningJob,
  VoiceLines,
  WaitingItem,
} from "./types";

export type SampleWork = {
  waiting: WaitingItem[];
  recent: ConversationSummary[];
  agents: AgentSummary[];
  conversations: Record<string, Conversation>;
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

type Talk = {
  id: string;
  title: string;
  day: Day;
  agent?: string;
  unread?: boolean;
  ask: string;
  /** The answer: plain text, or the event log of a richer one. Missing while the agent still works. */
  answer?: string | ReturnType<typeof answerEvents>;
  suggestion?: string;
  job?: RunningJob;
};

/** Turn the short form above into what the screens read: the list and the conversations behind it. */
function talks(all: Talk[]): Pick<SampleWork, "recent" | "conversations"> {
  const recent = all.map(({ id, title, day, agent = "Omni", unread = false, job }) => ({
    ...{ id, title, day, agent, unread },
    running: job !== undefined,
  }));
  const conversations = all.map(({ id, agent = "Omni", ask, answer, suggestion, job }) => {
    const events =
      typeof answer === "string" ? [{ type: "TEXT_MESSAGE_CHUNK", delta: answer }] : answer;
    const timeline =
      events && finalizeTimeline(reduceTimelineEvents(createTimeline(), events), "completed");
    const conversation: Conversation = {
      ...{ id, agent, suggestion, job },
      messages: [
        { id: "question", role: "user", text: ask },
        ...(timeline
          ? [{ id: "answer", role: "assistant" as const, timeline, running: false }]
          : []),
      ],
    };
    return [id, conversation] as const;
  });
  return { recent, conversations: Object.fromEntries(conversations) };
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
  agents: [
    { id: "omni", name: "Omni", purpose: "Anything" },
    { id: "research", name: "Deep Research", purpose: "Long searches with sources" },
    { id: "invoices", name: "Invoices", purpose: "Your own agent" },
  ],
  ...talks([
    {
      id: "solar",
      title: "Solar panels in apartment blocks",
      day: "today",
      agent: "Deep Research",
      ask: "What applies to solar panels in apartment blocks?",
      job: { step: "Reading source 9 of 14", done: 9, total: 14 },
    },
    {
      id: "brief",
      title: "Morning brief",
      day: "today",
      unread: true,
      ask: "Every morning, tell me what the day has.",
      answer: "Good morning. The dentist is at ten and Maria comes at five. Rain until noon.",
    },
    {
      id: "bill",
      title: "Electricity bill",
      day: "today",
      ask: "Why was my electricity bill so high in November?",
      answer: answerEvents(
        [
          { month: "Sep", kwh: 254, file: "bill-sep.pdf" },
          { month: "Oct", kwh: 268, file: "bill-oct.pdf" },
          { month: "Nov", kwh: 412, file: "bill-nov.pdf" },
        ],
        "## The water heater. It accounts for almost all of the increase.\n\nYou used **412 kWh**, against 268 in October. The extra use falls between 6 and 9 in the morning, every day.",
        "Electricity per month",
        "Set a timer for 5 to 6:30 and you should save about €25 a month.",
      ),
      suggestion: "Remind me to buy a timer",
    },
    {
      id: "trip",
      title: "Three days in Ioannina",
      day: "yesterday",
      ask: "Three days in Ioannina, without a car?",
      answer:
        "Yes. The old town and the island on foot and by boat, and one day in Metsovo by bus.",
    },
    {
      id: "invoices",
      title: "November invoices",
      day: "yesterday",
      agent: "Invoices",
      ask: "Which November invoices are unpaid?",
      answer: "Two, €640 in total. The older one was due on 30 November.",
    },
    {
      id: "menu",
      title: "Christmas menu for ten",
      day: "week",
      ask: "A Christmas menu for ten, most of it made the day before.",
      answer:
        "Pork with chestnuts, a potato gratin and a winter salad. Only the salad is left for the day itself.",
    },
    {
      id: "service",
      title: "Car service costs",
      day: "week",
      ask: "Is €380 a lot for the 60,000 km service?",
      answer: "A little above the usual. Ask what the parts cost on their own.",
    },
    {
      id: "meeting",
      title: "Notes from the Monday meeting",
      day: "week",
      ask: "Turn my notes into three actions.",
      answer: "Send the offer, book the visit, and ask for the building's plans.",
    },
    {
      id: "letter",
      title: "Letter to the landlord",
      day: "week",
      ask: "Write to the landlord about the damp.",
      answer: "The letter is ready. It asks for a visit within ten days.",
    },
  ]),
  voice: {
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
  agents: [
    { id: "omni", name: "Omni", purpose: "Για τα πάντα" },
    { id: "research", name: "Deep Research", purpose: "Μεγάλες έρευνες με πηγές" },
    { id: "invoices", name: "Invoices", purpose: "Ο δικός σου agent" },
  ],
  ...talks([
    {
      id: "solar",
      title: "Φωτοβολταϊκά σε πολυκατοικίες",
      day: "today",
      agent: "Deep Research",
      ask: "Τι ισχύει για φωτοβολταϊκά σε πολυκατοικίες;",
      job: { step: "Διαβάζει την πηγή 9 από 14", done: 9, total: 14 },
    },
    {
      id: "brief",
      title: "Πρωινή σύνοψη",
      day: "today",
      unread: true,
      ask: "Κάθε πρωί, πες μου τι έχει η μέρα.",
      answer:
        "Καλημέρα. Οδοντίατρος στις δέκα, και στις πέντε έρχεται η Μαρία. Βροχή ως το μεσημέρι.",
    },
    {
      id: "bill",
      title: "Λογαριασμός ρεύματος",
      day: "today",
      ask: "Γιατί ήρθε τόσο ψηλά ο λογαριασμός ρεύματος τον Νοέμβριο;",
      answer: answerEvents(
        [
          { month: "Σεπ", kwh: 254, file: "logariasmos-sep.pdf" },
          { month: "Οκτ", kwh: 268, file: "logariasmos-okt.pdf" },
          { month: "Νοε", kwh: 412, file: "logariasmos-noe.pdf" },
        ],
        "## Ο θερμοσίφωνας. Από εκεί βγαίνει σχεδόν όλη η αύξηση.\n\nΈκαψες **412 kWh**, ενώ τον Οκτώβριο 268. Η επιπλέον κατανάλωση πέφτει κάθε μέρα από τις 6 ως τις 9 το πρωί.",
        "Ρεύμα ανά μήνα",
        "Με χρονοδιακόπτη από τις 5 ως τις 6:30 θα γλιτώνεις περίπου 25 € τον μήνα.",
      ),
      suggestion: "Θύμισέ μου να πάρω χρονοδιακόπτη",
    },
    {
      id: "trip",
      title: "Τριήμερο στα Γιάννενα",
      day: "yesterday",
      ask: "Τριήμερο στα Γιάννενα χωρίς αυτοκίνητο;",
      answer:
        "Γίνεται. Παλιά πόλη και νησί με τα πόδια και το καραβάκι, και μία μέρα Μέτσοβο με το λεωφορείο.",
    },
    {
      id: "invoices",
      title: "Τιμολόγια Νοεμβρίου",
      day: "yesterday",
      agent: "Invoices",
      ask: "Ποια τιμολόγια του Νοεμβρίου δεν πληρώθηκαν;",
      answer: "Δύο, συνολικά 640 €. Το παλιότερο έληγε στις 30 Νοεμβρίου.",
    },
    {
      id: "menu",
      title: "Χριστουγεννιάτικο μενού για δέκα",
      day: "week",
      ask: "Χριστουγεννιάτικο μενού για δέκα, τα πιο πολλά από την προηγούμενη.",
      answer:
        "Χοιρινό με κάστανα, πατάτες ογκρατέν και χειμωνιάτικη σαλάτα. Ανήμερα μένει μόνο η σαλάτα.",
    },
    {
      id: "service",
      title: "Κόστος σέρβις αυτοκινήτου",
      day: "week",
      ask: "Είναι πολλά 380 € για σέρβις στα 60.000 χιλιόμετρα;",
      answer: "Λίγο πάνω από το συνηθισμένο. Ζήτα να σου γράψουν ξεχωριστά τα ανταλλακτικά.",
    },
    {
      id: "meeting",
      title: "Σημειώσεις από τη σύσκεψη της Δευτέρας",
      day: "week",
      ask: "Βγάλε από τις σημειώσεις μου τρεις ενέργειες.",
      answer:
        "Να σταλεί η προσφορά, να κλειστεί η επίσκεψη και να ζητηθούν τα σχέδια της πολυκατοικίας.",
    },
    {
      id: "letter",
      title: "Επιστολή στον ιδιοκτήτη",
      day: "week",
      ask: "Γράψε στον ιδιοκτήτη για την υγρασία.",
      answer: "Η επιστολή είναι έτοιμη. Ζητάει επίσκεψη μέσα σε δέκα μέρες.",
    },
  ]),
  voice: {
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
