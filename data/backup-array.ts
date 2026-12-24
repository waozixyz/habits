import { parseJson } from "ziran";

// Find complete values with a bounded scan, regardless of whitespace,
// nested objects and strings. JSON parsing validates each complete value.
function whitespace(text: string): string {
  let first = 0,
    last = text.length;
  function space(code: number): boolean {
    return code === 32 || code === 9 || code === 10 || code === 13;
  }
  while (first < last && space(text.charCodeAt(first))) first++;
  while (last > first && space(text.charCodeAt(last - 1))) last--;
  return first === 0 && last === text.length ? text : text.slice(first, last);
}

export function backupArray(input: string) {
  const text = whitespace(input);
  let afterComma = false;
  let at = 1,
    start = 1,
    depth = 0,
    quoted = false,
    escaped = false,
    done = false;
  return {
    scanned: () => at,
    step: (accept: (value: unknown) => boolean): "working" | "done" | "failed" => {
      if (done) return "done";
      if (text.charAt(0) !== "[") return "failed";
      let left = 32768,
        rows = 100;
      while (at < text.length) {
        if (left-- === 0) return "working";
        const code = text.charCodeAt(at++);
        if (quoted) {
          if (escaped) escaped = false;
          else if (code === 92) escaped = true;
          else if (code === 34) quoted = false;
          continue;
        }
        if (code === 34) quoted = true;
        else if (depth === 0 && (code === 44 || code === 93)) {
          const value = text.slice(start, at - 1);
          if (code !== 93 || whitespace(value) !== "" || afterComma) {
            const parsed = parseJson(value);
            if (!parsed.ok || !accept(parsed.value)) return "failed";
            rows--;
          }
          start = at;
          afterComma = code === 44;
          if (code === 93) {
            if (at !== text.length) return "failed";
            done = true;
            return "done";
          }
          if (rows === 0) return "working";
        } else if (code === 123 || code === 91) depth++;
        else if (code === 125 || code === 93) depth--;
      }
      return "failed";
    }
  };
}

/** Read the object envelope without parsing any large collection at once. */
export function backupObject(input: string) {
  const text = whitespace(input),
    fields: Record<string, string> = {};
  let at = 1,
    start = 1,
    colon = -1,
    depth = 0,
    quoted = false,
    escaped = false,
    afterComma = false;
  return {
    fields,
    scanned: () => at,
    step: (): "working" | "done" | "failed" => {
      if (text.charAt(0) !== "{") return "failed";
      let left = 32768;
      while (at < text.length) {
        if (left-- === 0) return "working";
        const code = text.charCodeAt(at++);
        if (quoted) {
          if (escaped) escaped = false;
          else if (code === 92) escaped = true;
          else if (code === 34) quoted = false;
          continue;
        }
        if (code === 34) quoted = true;
        else if (depth === 0 && code === 58 && colon < 0) colon = at - 1;
        else if (depth === 0 && (code === 44 || code === 125)) {
          if (colon < 0) {
            if (
              code !== 125 ||
              afterComma ||
              whitespace(text.slice(start, at - 1)) !== ""
            )
              return "failed";
          } else {
            const name = parseJson(text.slice(start, colon));
            if (!name.ok || typeof name.value !== "string") return "failed";
            const key = "$" + name.value;
            if (fields[key] !== undefined) return "failed";
            const value = whitespace(text.slice(colon + 1, at - 1));
            // Collections are validated incrementally after the envelope.
            if (value.charAt(0) !== "[" && !parseJson(value).ok) return "failed";
            fields[key] = value;
          }
          if (code === 125) return at === text.length ? "done" : "failed";
          start = at;
          colon = -1;
          afterComma = true;
        } else if (code === 123 || code === 91) depth++;
        else if (code === 125 || code === 93) {
          if (--depth < 0) return "failed";
        }
      }
      return "failed";
    }
  };
}
