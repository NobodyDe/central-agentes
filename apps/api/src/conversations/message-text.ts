const collapse = (text: string): string => text.replace(/\s+/g, " ").trim();

const truncate = (text: string, max: number): string =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;

export const textOf = (parts: unknown): string => {
  if (!Array.isArray(parts)) {
    return "";
  }
  return parts
    .map((part: unknown) => {
      if (typeof part !== "object" || part === null) {
        return "";
      }
      const { type, text } = part as { type?: unknown; text?: unknown };
      return type === "text" && typeof text === "string" ? text : "";
    })
    .join("");
};

export const titleFrom = (text: string): string => truncate(collapse(text), 60);

export const previewOf = (parts: unknown): string | null => {
  const text = collapse(textOf(parts));
  return text === "" ? null : truncate(text, 120);
};
