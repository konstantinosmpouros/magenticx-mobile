/**
 * What the demo's agent knows: three questions, and an answer to each in the platform's own
 * events. They are words of the catalogues, so they come in the person's language.
 */
import i18n, { t } from "i18next";

export const STORIES = ["bill", "trip", "email"] as const;
export type Story = (typeof STORIES)[number];

export type AgentEvent = Record<string, unknown> & { type: string };
/** `after`: the time it takes, in ms. `pause`: nothing more until the person says yes or no. */
export type Step = { after: number; event: AgentEvent; pause?: string };

/** As long as someone writes a few words. */
const WORD_MS = 45;
/** A pause is looked for by the name of what it is about. */
const OFFER = "offer";

/** `say`: a screen gives its own, so that the question changes with the language. */
export const askOf = (story: Story, say: (key: string) => string = t): string =>
  say(`demo.${story}.ask`);
export const titleOf = (story: Story): string => t(`demo.${story}.title`);
export const storyOf = (ask: string): Story | undefined =>
  STORIES.find((story) => askOf(story) === ask);

/** A text as it is written: word by word, with its spaces and lines where they were. */
const writes = (text: string): Step[] =>
  (text.match(/\s*\S+/g) ?? []).map((delta) => ({
    after: WORD_MS,
    event: { type: "TEXT_MESSAGE_CHUNK", delta },
  }));

const uses = (id: string, name: string, args: object, takes: number): Step[] => {
  const call = { toolCallId: id };
  return [
    { after: 250, event: { ...call, type: "TOOL_CALL_START", toolCallName: name } },
    { after: 0, event: { ...call, type: "TOOL_CALL_ARGS", delta: JSON.stringify(args) } },
    { after: 0, event: { ...call, type: "TOOL_CALL_END" } },
    { after: takes, event: { ...call, type: "TOOL_CALL_RESULT", content: "ok" } },
  ];
};

const thinks = (steps: Step[]): Step[] => [
  { after: 500, event: { type: "THINKING_START" } },
  ...steps,
  { after: 500, event: { type: "THINKING_END" } },
];

/** August to November. */
const USED = [231, 254, 268, 412];

function chart(): Step {
  const month = new Intl.DateTimeFormat(i18n.language, { month: "short" });
  return {
    after: 400,
    event: {
      type: "CUSTOM",
      name: "RENDER_CHART",
      value: {
        ...{ chart_id: "bill", type: "bar", title: t("demo.bill.chart"), x_key: "month" },
        series: [{ key: "kwh", label: "kWh" }],
        data: USED.map((kwh, index) => ({
          month: month.format(new Date(2026, 7 + index, 1)),
          kwh,
        })),
      },
    },
  };
}

const LETTER = "send_email";
const letter = () => ({
  to: "office@example.com",
  subject: t("demo.email.subject"),
  body: t("demo.email.body"),
});

const TELLS: Record<Story, () => Step[]> = {
  bill: () => [
    ...thinks(
      ["september", "october", "november"].flatMap((name) =>
        uses(name, "read_file", { file_path: `bill-${name}.pdf` }, 700),
      ),
    ),
    ...writes(t("demo.bill.found")),
    chart(),
    ...writes(`\n\n${t("demo.bill.advice")}`),
  ],
  trip: () => [...thinks([]), ...writes(t("demo.trip.answer"))],
  email: () => [
    ...thinks([]),
    ...writes(t("demo.email.before")),
    {
      ...{ after: 400, pause: OFFER },
      event: {
        type: "CUSTOM",
        name: "HITL_INTERRUPT",
        value: {
          thread_id: OFFER,
          interrupt: {
            id: OFFER,
            value: { action_requests: [{ name: LETTER, args: letter() }] },
          },
        },
      },
    },
  ],
};

export const tell = (story: Story): Step[] => TELLS[story]();

/** How it goes on after a yes or a no. Nothing is ever sent, and it says so. */
export const goOn = (interruptId: string, yes: boolean): Step[] => [
  {
    after: 100,
    event: {
      type: "CUSTOM",
      name: "BRIDGE_HITL_RESOLVED",
      value: { interrupt_id: interruptId, decision: yes ? "approve" : "reject" },
    },
  },
  ...(yes ? uses("letter", LETTER, letter(), 900) : []),
  ...writes(`\n\n${t(yes ? "demo.email.yes" : "demo.email.no")}`),
];
