import {
  WEB_SEARCH_TOOL,
  webSearchInputSchema,
  webSearchOutputSchema,
} from "@central-agentes/contracts";
import { getToolName, isToolUIPart, type ToolUIPart } from "ai";
import { GlobeIcon, SearchIcon, TriangleAlertIcon } from "lucide-react";
import type { ChatUIMessage } from "../types";

export function isWebSearchPart(
  part: ChatUIMessage["parts"][number],
): part is ToolUIPart {
  return isToolUIPart(part) && getToolName(part) === WEB_SEARCH_TOOL;
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

const isHttpUrl = (url: string) => /^https?:\/\//i.test(url);

export function WebSearchPart({ part }: { part: ToolUIPart }) {
  const query = webSearchInputSchema.safeParse(part.input);
  const quotedQuery = query.success ? `“${query.data.query}”` : null;

  if (part.state === "input-streaming" || part.state === "input-available") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <SearchIcon className="size-3.5 animate-pulse" />
        {quotedQuery
          ? `Pesquisando na web: ${quotedQuery}`
          : "Pesquisando na web…"}
      </p>
    );
  }

  if (part.state === "output-available") {
    const output = webSearchOutputSchema.safeParse(part.output);
    const results = output.success ? output.data.results : [];
    const count = `${results.length} ${results.length === 1 ? "fonte" : "fontes"}`;
    return (
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">
          <GlobeIcon className="mr-1.5 inline size-3.5" />
          {quotedQuery
            ? `Pesquisou na web: ${quotedQuery} · ${count}`
            : `Pesquisou na web · ${count}`}
        </summary>
        <ul className="mt-1 flex flex-col gap-1 pl-5">
          {results.map((result) => {
            const host = hostOf(result.url);
            const label = result.title || host;
            return (
              <li key={result.url}>
                {isHttpUrl(result.url) ? (
                  <a
                    href={result.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    {label}
                  </a>
                ) : (
                  label
                )}{" "}
                <span className="text-muted-foreground/70">{host}</span>
              </li>
            );
          })}
        </ul>
      </details>
    );
  }

  if (part.state === "output-error") {
    return (
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <TriangleAlertIcon className="size-3.5" />A pesquisa na web falhou.
      </p>
    );
  }

  return null;
}
