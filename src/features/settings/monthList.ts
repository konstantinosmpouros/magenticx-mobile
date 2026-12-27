/**
 * A long list in months that fold. Each month says how many it holds, and its rows are brought
 * once it is open. It is kept outside its page, so that whoever opens a row and comes back finds
 * the page as they left it. `start` makes it new.
 */
import { create } from "zustand";

import type { MonthPage } from "@/core";
import type { Loading, Outcome } from "@/shared/workspace";

const PAGE = 20;
/** While looking for a title the answer is in the first few months, so these are open. */
const OPEN_WHILE_LOOKING = 5;
/** A letter is not a question yet. */
const TYPING_MS = 250;

export type Brought<Row> = { rows: Row[]; state: Loading; more: boolean };
export type MonthListState<Months, Row> = {
  /** What the months below were asked for with. */
  query: string;
  state: Loading;
  months?: Months;
  /** The ones the person opened or closed. The rest are as they begin. */
  turned: Record<string, boolean>;
  brought: Record<string, Brought<Row>>;
};

type Asks<Months, Row> = {
  months: (query: string) => Promise<Outcome<Months>>;
  /** `group`: the list a month belongs to, where the page holds more than one. */
  rows: (page: MonthPage, group: string) => Promise<Outcome<Row[]>>;
};

export const keyOf = (month: string, group = ""): string => `${group} ${month}`;

/** Whether a month is open: as the person left it, or else the newest one. */
export const isOpen = (
  { query, turned }: Pick<MonthListState<unknown, unknown>, "query" | "turned">,
  key: string,
  place: number,
): boolean => turned[key] ?? place < (query ? OPEN_WHILE_LOOKING : 1);

export function monthList<Months, Row extends { id: string }>(ask: Asks<Months, Row>) {
  const fresh = (): MonthListState<Months, Row> => ({
    ...{ query: "", state: "loading", turned: {}, brought: {} },
  });
  const useNow = create<MonthListState<Months, Row>>()(fresh);
  /** An answer to an older question is not shown. */
  let question = 0;
  let typing: ReturnType<typeof setTimeout> | undefined;

  const put = (key: string, edit: Partial<Brought<Row>>) =>
    useNow.setState(({ brought }) => {
      const now = brought[key] ?? { rows: [], state: "loading", more: false };
      return { brought: { ...brought, [key]: { ...now, ...edit } } };
    });
  const look = async (query: string) => {
    const mine = (question += 1);
    const { done, problem } = await ask.months(query);
    if (mine !== question) return;
    useNow.setState({
      ...{ ...fresh(), query, months: done },
      state: done ? "ready" : problem === "offline" ? "offline" : "failed",
    });
  };
  return {
    // Its whole name matters: called only `use`, the React Compiler would not take it for a hook.
    useNow,
    /** From its beginning, as it is on the platform now. */
    start: () => {
      clearTimeout(typing);
      useNow.setState(fresh(), true);
      void look("");
    },
    /** Until the answer is here, the page stays as it was. */
    search: (text: string) => {
      clearTimeout(typing);
      typing = setTimeout(() => void look(text.trim()), TYPING_MS);
    },
    again: () => {
      useNow.setState({ state: "loading" });
      void look(useNow.getState().query);
    },
    turn: (key: string, open: boolean) =>
      useNow.setState(({ turned }) => ({ turned: { ...turned, [key]: open } })),
    /** The first rows of a month, or the ones after those that are here. */
    bring: async (month: string, group = "") => {
      const key = keyOf(month, group);
      const { query, brought } = useNow.getState();
      const mine = question;
      const known = brought[key]?.rows ?? [];
      put(key, { state: "loading" });
      // What left the list moved the rest, so some may come twice, or a whole page of them.
      for (let page = Math.floor(known.length / PAGE) + 1; ; page += 1) {
        const { done, problem } = await ask.rows({ month, query, page, size: PAGE }, group);
        if (mine !== question) return;
        if (!done) return put(key, { state: problem === "offline" ? "offline" : "failed" });
        const more = done.length === PAGE;
        const others = done.filter(({ id }) => !known.some((row) => row.id === id));
        if (others.length > 0 || !more)
          return put(key, { rows: [...known, ...others], state: "ready", more });
      }
    },
    /** One left its month. The numbers are asked again; `forget` are groups it may have gone to. */
    drop: async (id: string, forget?: string) => {
      useNow.setState(({ brought }) => ({
        brought: Object.fromEntries(
          Object.entries(brought)
            .filter(([key]) => forget === undefined || !key.startsWith(`${forget} `))
            .map(([key, now]) => [key, { ...now, rows: now.rows.filter((row) => row.id !== id) }]),
        ),
      }));
      const mine = question;
      const { done } = await ask.months(useNow.getState().query);
      if (done && mine === question) useNow.setState({ months: done });
    },
  };
}
export type MonthList<Months, Row extends { id: string }> = ReturnType<
  typeof monthList<Months, Row>
>;
