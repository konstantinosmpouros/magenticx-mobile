/**
 * What the next message is for, when it is not just words to the agent: a command the person
 * chose, or going on with a research or a workflow.
 */
import { useTranslation } from "react-i18next";

import { findCommand, type SlashCommand } from "@/core";
import { useWorkspace, type Manner } from "@/shared/workspace";

import { useCommands } from "./catalogue";
import { followUpOf } from "./followUp";
import { RESEARCHES, SIDE, WORKFLOW } from "./names";
import { useDraftCommand } from "./useDraftCommand";
import { aboutOf, lookOf, type CommandLook } from "./words";

export type Aim = CommandLook & {
  command: string;
  placeholder: string;
  /** Back to plain words, to the agent of the conversation. */
  leave: () => void;
};

/** A command written in the text, as on the web: `/name` where a word can start. */
export function readCommand(text: string, commands: SlashCommand[]): { text: string } & Manner {
  const found = findCommand(text, commands);
  if (!found) return { text };
  const around = [text.slice(0, found.start), text.slice(found.end)].map((part) => part.trim());
  return { text: around.filter(Boolean).join(" "), command: found.command.name };
}

/** Of a conversation, or of the one that begins with the next message. */
export function useAim(conversationId?: string) {
  const { t } = useTranslation();
  const conversation = useWorkspace((work) =>
    conversationId ? work.conversations[conversationId] : undefined,
  );
  const next = useWorkspace((work) => work.agent);
  const listed = useCommands(conversation?.agent.id || next);
  // On the side of what? There has to be a conversation, and the platform has to know it.
  const known = Boolean(conversation?.tree.length);
  const written = known ? listed : listed.filter(({ name }) => name !== SIDE);
  // Beside one that is itself on the side it is shown with the reason why not.
  const commands = written.map((command) =>
    command.name === SIDE && conversation?.parentId
      ? { ...command, available: false, unavailableReason: t("commands.alreadyAside") }
      : command,
  );
  const { chosen, left } = useDraftCommand();
  const follow = conversation ? followUpOf(conversation) : null;
  const going = follow && follow.messageId !== left ? follow : null;
  const command = chosen?.name ?? going?.command;

  const placeholder = (name: string) => {
    // Still at work, or it only answered: there is nothing to change yet.
    if (!chosen) return t(going?.made ? "commands.change" : "chat.message");
    if (name === WORKFLOW) return t("commands.ask.workflow");
    if (RESEARCHES.includes(name)) return t("commands.ask.research");
    if (name === SIDE) return t("commands.ask.side");
    const found = commands.find((item) => item.name === name);
    return found ? aboutOf(found, t) : t("chat.message");
  };
  const leave = () =>
    useDraftCommand.setState(chosen ? { chosen: null } : { left: follow?.messageId ?? null });
  const aim: Aim | null = command
    ? { ...lookOf(command, t), command, placeholder: placeholder(command), leave }
    : null;
  // Beside the plus there is less room than in the sheet.
  if (aim && command === SIDE) aim.label = t("commands.sideShort");

  /** Choose a command for the next message, or leave it when it is the one that is on. */
  const toggle = ({ name, kind }: Pick<SlashCommand, "name" | "kind">) => {
    if (command === name) return leave();
    // Back to the answer that was left, not a new one beside it.
    if (follow?.command === name) return useDraftCommand.setState({ chosen: null, left: null });
    useDraftCommand.setState({
      chosen: { name, alone: kind === "prompt" },
      left: follow?.messageId ?? null,
    });
  };
  /** How these words go. */
  const direct = (text: string): { text: string } & Manner => {
    if (chosen) return { text, command: chosen.name };
    const read = readCommand(text, written);
    return read.command || !going ? read : { text, to: going.agentId };
  };
  return { aim, commands, toggle, direct };
}
