/**
 * What a tool brought, on a page of its own. Nothing when the line of the step has said
 * it all: then the step does not open.
 */
import type { ReactNode } from "react";

import {
  DISCOVER_TOOLS,
  failureText,
  foundSources,
  humanReason,
  isPartialSuccess,
  isRoutineSuccess,
  LOAD_TOOLS,
  mcpFailure,
  parseCommentListing,
  parseCommentToolResult,
  parseConversationChange,
  parseConversationList,
  parseGrep,
  parsePastChats,
  parsePathList,
  parseSuggestionReviewResult,
  parseTaskCheck,
  parseTaskList,
  parseToolResultImages,
  undoDoubleEscaping,
  type TimelineToolExecution,
} from "@/core";
import { Markdown } from "@/shared/ui/markdown";

import { sentenceOf } from "../../shape";
import { argsOf, isOwnTool, readOf, type ServerOf } from "../../steps";
import { SourceRows } from "../SourceRows";
import { Quiet, Trouble } from "./bits";
import { Command } from "./Command";
import { Change, Files, FileText, NotChanged, Searched, SkillParts } from "./files";
import { Pictures, uriOf } from "./Pictures";
import { Request, Result } from "./Result";
import {
  Comment,
  Comments,
  ConversationList,
  ConversationsChanged,
  FoundTools,
  NotCommented,
  PastChats,
  TaskAnswer,
  TaskList,
} from "./words";

/** A failure a line cannot hold. */
const LONG_FAILURE = 120;
/** `Tool 'x' failed: ToolException: …`: words for the agent. */
const PREFIX = /^Tool '[^']+' failed:\s*(?:[A-Za-z]+:\s*)?/;

export function toolPage(tool: TimelineToolExecution, serverOf: ServerOf): ReactNode {
  const args = argsOf(tool);
  const text = (name: string) => (typeof args[name] === "string" ? (args[name] as string) : "");
  const failed = failureText(tool);
  if (tool.name === "execute") return <Command tool={tool} />;
  if (tool.name === "create_skill" && (failed === null || isPartialSuccess(tool)))
    return <SkillParts args={args} />;
  if (!isOwnTool(tool.name)) return serverPage(tool, failed);
  if (failed !== null)
    return tool.name === "edit_file" && text("old_string") ? (
      <NotChanged why={humanReason(failed)} from={text("old_string")} to={text("new_string")} />
    ) : null;

  const result = tool.result?.trim() ?? "";
  switch (tool.name) {
    case "write_file":
      return <FileText path={text("file_path")} text={text("content")} />;
    case "edit_file":
      return <Change from={text("old_string")} to={text("new_string")} />;
    case "ls":
    case "glob": {
      const paths = parsePathList(result)?.paths ?? [];
      return paths.length ? <Files paths={paths} from={text("path") || "/"} /> : null;
    }
    case "grep": {
      const found = parseGrep(result, args.output_mode);
      if (!found || !(found.mode === "count" ? found.counts : found.files).length) return null;
      return <Searched found={found} from={text("path") || "/"} words={text("pattern")} />;
    }
    case "view_image":
    case "read_file": {
      const uris = (tool.resultImages ?? parseToolResultImages(result)).flatMap(uriOf);
      const name = (text("path") || text("file_path")).split("/").at(-1);
      return uris.length ? <Pictures uris={uris} name={name} /> : null;
    }
    case "search_past_conversations": {
      const hits = parsePastChats(result);
      return hits?.length ? <PastChats hits={hits} /> : null;
    }
    case "rename_conversations":
    case "pin_conversations":
    case "archive_conversations": {
      const change = parseConversationChange(result);
      if (!change) return null;
      const { done, skipped } = change;
      // The step names a single one itself.
      const said = skipped.length === 0 && done.length < 2 && !done[0]?.was;
      return said ? null : <ConversationsChanged {...change} />;
    }
    case "list_conversations": {
      const rows = parseConversationList(result)?.rows;
      return rows?.length ? <ConversationList rows={rows} /> : null;
    }
    case "remember": {
      const kept = undoDoubleEscaping(text("content") || text("summary"));
      return kept ? <Markdown text={kept} /> : null;
    }
    case "check_async_task": {
      const check = parseTaskCheck(result);
      return check?.answer ? <TaskAnswer {...check} /> : null;
    }
    case "list_async_tasks": {
      const tasks = parseTaskList(result);
      return tasks?.length ? <TaskList tasks={tasks} /> : null;
    }
    case "list_comments": {
      const threads = parseCommentListing(result)?.threads;
      return threads?.length ? <Comments threads={threads} /> : null;
    }
    case "add_comment":
    case "reply_to_comment": {
      const outcome = parseCommentToolResult(result);
      const said = { about: text("quote"), text: text("body") };
      return outcome?.ok === false ? (
        <NotCommented why={outcome.reason} {...said} />
      ) : (
        <Comment {...said} />
      );
    }
    case "review_suggestions": {
      const outcome = parseSuggestionReviewResult(result);
      return outcome?.ok === false ? <Quiet>{outcome.reason}</Quiet> : null;
    }
    // Written by the platform as short lists: what the person has set up.
    case "user_setup":
      return result ? <Markdown text={result} /> : null;
    case DISCOVER_TOOLS: {
      const sources = foundSources(result, serverOf);
      return sources.length > 1 ? <FoundTools sources={sources} /> : null;
    }
    case "user_guide":
    case LOAD_TOOLS:
    case "forget":
    case "start_conversation":
    case "cancel_async_task":
      return null;
    default:
      return result && !isRoutineSuccess(tool.name, result) ? <Result read={readOf(tool)} /> : null;
  }
}

/** Another's tool: what it was asked, then whatever came back. */
function serverPage(tool: TimelineToolExecution, failed: string | null): ReactNode {
  const args = argsOf(tool);
  if (failed !== null)
    return mcpFailure(failed).kind === "other" && failed.length > LONG_FAILURE ? (
      <>
        <Trouble why={failed.replace(PREFIX, "")} />
        <Request args={args} />
      </>
    ) : null;
  const uris = (tool.resultImages ?? []).flatMap(uriOf);
  const read = readOf(tool);
  const said = read.shape.kind === "nothing" || sentenceOf(read) !== null;
  if (said && !tool.sources?.length && !uris.length) return null;
  const file = [args.path, args.file_path, args.filename].find((name) => typeof name === "string");
  return (
    <>
      <Request args={args} />
      {tool.sources?.length ? (
        <SourceRows sources={tool.sources} />
      ) : (
        <>
          <Pictures uris={uris} />
          {read.shape.kind === "nothing" ? null : <Result read={read} file={file as string} />}
        </>
      )}
    </>
  );
}
