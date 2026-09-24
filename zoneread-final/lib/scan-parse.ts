// Pure, dependency-free JSON extraction for model output. Lives on its own so the
// scan-contract test can import it under plain node (no relative-import chain to
// resolve) and so scan.ts and the test always exercise the SAME parser.
export function extractJSON(text: string): any {
  const start = text.indexOf("{");
  if (start === -1) return null;
  const candidate = text.slice(start, text.lastIndexOf("}") + 1);
  try {
    return JSON.parse(candidate);
  } catch {}
  let repaired = text
    .slice(start)
    .replace(/,\s*$/, "")
    .replace(/"[^"]*$/, '""');
  const stack: string[] = [];
  let inStr = false;
  for (let i = 0; i < repaired.length; i++) {
    const ch = repaired[i];
    if (ch === '"' && repaired[i - 1] !== "\\") inStr = !inStr;
    if (inStr) continue;
    if (ch === "{" || ch === "[") stack.push(ch === "{" ? "}" : "]");
    if (ch === "}" || ch === "]") stack.pop();
  }
  while (stack.length) repaired += stack.pop();
  try {
    return JSON.parse(repaired);
  } catch {
    return null;
  }
}
