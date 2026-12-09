const collapse = (text: string): string => text.replace(/\s+/g, " ").trim();

// Conta por code point: cortar por unidade UTF-16 pode deixar metade de um
// emoji, que o banco recusa.
const truncate = (text: string, max: number): string => {
  const chars = Array.from(text);
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : text;
};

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
