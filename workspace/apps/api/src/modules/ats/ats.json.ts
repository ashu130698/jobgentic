/**
 * Extracts a JSON object from an LLM completion that may be wrapped in
 * markdown code fences or surrounded by stray prose.
 * Returns `null` when no `{...}` object is found.
 */
export function extractJsonObject(content: string): unknown | null {
  let text = content.trim();
  // Strip markdown code fences.
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;

  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}
