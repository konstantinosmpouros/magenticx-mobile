/** Work as the platform would give it, for the tests that only look at screens. */
import { createTimeline, finalizeTimeline, reduceTimelineEvents } from "@/core";
import { useWorkspace, type Conversation, type ConversationSummary } from "@/shared/workspace";

const OMNI = { id: "omni", name: "Omni" };

const fold = (events: Record<string, unknown>[]) =>
  finalizeTimeline(reduceTimelineEvents(createTimeline(), events), "completed");
const START = Date.UTC(2026, 11, 22, 8, 0, 0);

const READS = ["bill-sep.pdf", "bill-oct.pdf", "bill-nov.pdf"].flatMap((file, index) => {
  const call = { toolCallId: file, timestamp: START + index * 4000 };
  return [
    { ...call, type: "TOOL_CALL_START", toolCallName: "read_file" },
    { ...call, type: "TOOL_CALL_ARGS", delta: JSON.stringify({ file_path: file }) },
    { ...call, type: "TOOL_CALL_END" },
    { ...call, type: "TOOL_CALL_RESULT", content: "ok", timestamp: call.timestamp + 3500 },
  ];
});

const CHART = {
  ...{ chart_id: "bills", type: "bar", title: "Electricity per month", x_key: "month" },
  series: [{ key: "kwh", label: "kWh" }],
  data: [
    { month: "Sep", kwh: 254 },
    { month: "Oct", kwh: 268 },
    { month: "Nov", kwh: 412 },
  ],
};

const talk = (id: string, ask: string, timeline: ReturnType<typeof fold>): Conversation => ({
  ...{ id, agent: OMNI, state: "ready", saved: true, tree: [] },
  messages: [
    { id: `${id}-question`, role: "user", text: ask },
    { id: `${id}-answer`, role: "assistant", timeline, running: false },
  ],
});

const row = (id: string, title: string, more: Partial<ConversationSummary> = {}) => ({
  ...{ id, title, agent: "Omni", at: Date.now(), pinned: false, unread: false, running: false },
  began: 0,
  ...more,
});

const paused = (conversationId: string) => ({
  ...{
    conversationId,
    runId: `${conversationId}-answer`,
    interruptId: "pause",
    threadId: "thread",
  },
});
const ASK = { options: [], multiple: false, required: false };

/** Put it in place, as if it had just been loaded. */
export function showSample(): void {
  useWorkspace.getState().forget();
  useWorkspace.setState({
    state: "ready",
    agent: "omni",
    agents: [
      { ...OMNI, purpose: "Anything" },
      { id: "research", name: "Deep Research", purpose: "Long searches with sources" },
      { id: "invoices", name: "Invoices", purpose: "Your own agent" },
    ],
    recent: [
      row("solar", "Solar panels in apartment blocks", { running: true }),
      row("brief", "Morning brief", { unread: true }),
      row("bill", "Electricity bill"),
      row("invoices", "November invoices", { agent: "Invoices" }),
    ],
    conversations: {
      brief: talk(
        "brief",
        "What does the day have?",
        fold([{ type: "TEXT_MESSAGE_CHUNK", delta: "Rain." }]),
      ),
      bill: talk(
        "bill",
        "Why was my electricity bill so high in November?",
        fold([
          { type: "THINKING_START", timestamp: START },
          ...READS,
          { type: "THINKING_END", timestamp: START + 12000 },
          { type: "TEXT_MESSAGE_CHUNK", delta: "The water heater [src:3fa2c1]." },
          { type: "CUSTOM", name: "RENDER_CHART", value: CHART },
        ]),
      ),
    },
    waiting: [
      {
        ...{ kind: "approval", id: "offer", ...paused("bill") },
        content: {
          value: {
            action_requests: [
              {
                name: "gmail/send_email",
                args: { to: "maria.lekka@example.com", body: "12 panels, €7,900" },
              },
              { name: "execute", args: { command: "rm -r drafts" } },
            ],
          },
        },
      },
      {
        ...{ kind: "question", id: "scope", ...paused("solar"), given: [] },
        questions: [
          { ...ASK, id: "q1", question: "Only Athens?", options: ["Only Athens", "All of Greece"] },
          { ...ASK, id: "q2", question: "Which years?", options: ["2025", "2026"], multiple: true },
        ],
      },
    ],
  });
}
