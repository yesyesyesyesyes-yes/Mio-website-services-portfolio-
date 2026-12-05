/* JSON workbench — the parts that do not touch the DOM.

   Kept in a module so `node --test` can exercise them directly: the same file
   the page imports is the file the tests import, so a passing test really does
   describe what a visitor runs. No dependencies, no build step. */

/* --------------------------------------------------------------------------
   Parsing and errors
   -------------------------------------------------------------------------- */

/* V8 words a syntax error in one of several ways depending on the version and
   the mistake: `Unexpected token } in JSON at position 42`,
   `Expected property name or '}' in JSON at position 37 (line 3 column 5)`,
   `Unexpected end of JSON input`. Position is the only part worth trusting, so
   the line is recomputed from it instead of parsed out of the message. */
export function describeParseError(error, text) {
  const message = String(error && error.message ? error.message : error);
  const position = /position (\d+)/.exec(message);
  const line = /line (\d+)/.exec(message);
  const column = /column (\d+)/.exec(message);

  let offset = position ? Number(position[1]) : -1;
  let lineNumber = line ? Number(line[1]) : null;
  let columnNumber = column ? Number(column[1]) : null;

  /* V8's newer "Unexpected token 'x', …is not valid JSON" form carries no
     position at all — it quotes the character and shows ten characters of
     context. The quoted character is the one that broke the parse, and the
     last occurrence is the one inside that context window: in
     `[1,2,]` the `]` at the end, not a bracket from an earlier array.
     A message that does carry a position is left alone. */
  if (offset < 0) {
    const token = /Unexpected token '(.+?)'/.exec(message);
    if (token) {
      const raw = token[1].replace(/^\\(.)$/, "$1");
      offset = raw ? text.lastIndexOf(raw) : -1;
    }
  }

  // `"undefined" is not valid JSON` names the value but no place.
  if (offset < 0) {
    const literal = /^"(.+?)" is not valid JSON$/.exec(message);
    if (literal) offset = text.indexOf(literal[1]);
  }

  if (lineNumber === null && offset >= 0) {
    const before = text.slice(0, offset).split("\n");
    lineNumber = before.length;
    columnNumber = before[before.length - 1].length + 1;
  }

  return {
    message: humanize(message),
    position: offset >= 0 ? offset : null,
    line: lineNumber,
    column: columnNumber,
  };
}

/* The raw V8 text leaks implementation detail ("in JSON at position 42") and
   repeats what the line/column already says. Keep the diagnosis, drop the
   housekeeping. */
function humanize(message) {
  return message
    .replace(/ in JSON at position \d+( \(line \d+ column \d+\))?/i, "")
    .replace(/^Unexpected end of JSON input$/i, "The JSON ends too early — a bracket or quote is unclosed")
    .replace(/^Expected ',' or '\}' after property value/i, "Expected a comma between properties")
    .replace(/^Expected double-quoted property name/i, "Property names need double quotes");
}

export function parseInput(text) {
  if (typeof text !== "string") {
    return { ok: false, error: { message: "Expected text to parse.", line: null, column: null, position: null } };
  }
  if (!text.trim()) {
    return { ok: false, error: { message: "Nothing to parse yet.", line: null, column: null, position: null } };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (error) {
    return { ok: false, error: describeParseError(error, text) };
  }
}

/* A UTF-8 byte count, not a character count: "café" is 4 characters and 5
   bytes, and the number people care about is the one that travels. */
export function byteLength(text) {
  return new TextEncoder().encode(String(text)).length;
}

/* --------------------------------------------------------------------------
   Shaping
   -------------------------------------------------------------------------- */

function sortValue(value) {
  if (Array.isArray(value)) return value.map(sortValue);
  if (value && typeof value === "object") {
    /* A plain `out[key] = …` assignment would treat a key called __proto__ as a
       prototype setter rather than a property: the key would disappear from
       the output and the object's prototype would change. JSON is untrusted
       input, so every key is defined explicitly instead. */
    const out = {};
    // Object.keys is insertion-ordered; sorting makes two documents with the
    // same content diff cleanly, which is the point of the button.
    for (const key of Object.keys(value).sort()) {
      Object.defineProperty(out, key, {
        value: sortValue(value[key]),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return out;
  }
  return value;
}

export function formatJson(text, { indent = 2, sort = false } = {}) {
  const parsed = parseInput(text);
  if (!parsed.ok) return parsed;

  const value = sort ? sortValue(parsed.value) : parsed.value;
  const output = JSON.stringify(value, null, indent === "tab" ? "\t" : Number(indent) || 2);
  return { ok: true, output, value, stats: statsOf(value) };
}

export function minifyJson(text, { sort = false } = {}) {
  const parsed = parseInput(text);
  if (!parsed.ok) return parsed;

  const value = sort ? sortValue(parsed.value) : parsed.value;
  return { ok: true, output: JSON.stringify(value), value, stats: statsOf(value) };
}

/* --------------------------------------------------------------------------
   Structure
   -------------------------------------------------------------------------- */

const TYPE_NAMES = {
  object: "object",
  array: "array",
  string: "string",
  number: "number",
  boolean: "boolean",
  null: "null",
};

export function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return TYPE_NAMES[typeof value] || typeof value;
}

/* Iterative on purpose: a 20 000-deep document would blow the call stack long
   before the visitor saw a number, and JSON.parse itself survives deeper
   nesting than recursion does. */
export function statsOf(value) {
  const counts = { object: 0, array: 0, string: 0, number: 0, boolean: 0, null: 0 };
  const keys = new Set();
  let nodes = 1;
  let depth = 1;

  const stack = [{ value, depth: 1 }];
  while (stack.length) {
    const item = stack.pop();
    const type = typeOf(item.value);
    counts[type] += 1;
    if (item.depth > depth) depth = item.depth;
    if (type === "object") {
      for (const key of Object.keys(item.value)) {
        keys.add(key);
        nodes += 1;
        stack.push({ value: item.value[key], depth: item.depth + 1 });
      }
    } else if (type === "array") {
      for (const entry of item.value) {
        nodes += 1;
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    }
  }

  // `nodes` counts every value including the root, so a flat `{"a":1}` is 2.
  return { ...counts, keys: keys.size, nodes, depth };
}

/* --------------------------------------------------------------------------
   Path queries
   -------------------------------------------------------------------------- */

/* Supports `a.b`, `[0]`, `a["odd key"]`, an optional leading `$` or `$.`, and
   a bare `[0][1]`. Deliberately not JSONPath: no filters, no wildcards, no
   expressions, because a half-implemented query language is worse than a small
   one that behaves exactly as documented. */
export function parsePath(path) {
  const source = String(path == null ? "" : path).trim();
  const cleaned = source.replace(/^\$\.?/, "");
  const tokens = [];
  let index = 0;

  while (index < cleaned.length) {
    const char = cleaned[index];

    if (char === ".") {
      index += 1;
      continue;
    }

    if (char === "[") {
      const close = cleaned.indexOf("]", index);
      if (close < 0) return { ok: false, error: "A bracket is never closed." };
      const inner = cleaned.slice(index + 1, close).trim();
      if (!inner) return { ok: false, error: "Empty brackets." };

      const quoted = /^"(.*)"$|^'(.*)'$/.exec(inner);
      if (quoted) tokens.push({ type: "key", value: quoted[1] ?? quoted[2] });
      else if (/^\d+$/.test(inner)) tokens.push({ type: "index", value: Number(inner) });
      else return { ok: false, error: `[${inner}] is neither a number nor a quoted key.` };

      index = close + 1;
      continue;
    }

    const match = /^[^.[\]]+/.exec(cleaned.slice(index));
    if (!match) return { ok: false, error: `Unexpected character “${char}”.` };
    tokens.push({ type: "key", value: match[0] });
    index += match[0].length;
  }

  return { ok: true, tokens };
}

export function queryPath(value, path) {
  const parsed = parsePath(path);
  if (!parsed.ok) return parsed;

  if (!parsed.tokens.length) return { ok: true, found: true, value, path: "" };

  let current = value;
  for (let position = 0; position < parsed.tokens.length; position += 1) {
    const token = parsed.tokens[position];
    const label = token.type === "index" ? `[${token.value}]` : `.${token.value}`;

    if (token.type === "index") {
      if (!Array.isArray(current)) return { ok: true, found: false, missingAt: label, reason: "That part is not an array." };
      if (token.value >= current.length) return { ok: true, found: false, missingAt: label, reason: `Only ${current.length} item${current.length === 1 ? "" : "s"} here.` };
      current = current[token.value];
      continue;
    }

    if (current === null || typeof current !== "object" || Array.isArray(current)) {
      return { ok: true, found: false, missingAt: label, reason: "That part is not an object." };
    }
    if (!Object.prototype.hasOwnProperty.call(current, token.value)) {
      return { ok: true, found: false, missingAt: label, reason: "No such key." };
    }
    current = current[token.value];
  }

  return { ok: true, found: true, value: current, path: parsed.tokens.map(token => token.type === "index" ? `[${token.value}]` : `.${token.value}`).join("") };
}

/* --------------------------------------------------------------------------
   CSV export for flat data
   -------------------------------------------------------------------------- */

/* RFC 4180 quoting. Only flat rows are exported: nested objects would need a
   flattening policy the visitor did not ask for, so the button explains itself
   instead of inventing column names. */
export function toCsv(value) {
  if (!Array.isArray(value) || !value.length) {
    return { ok: false, error: "CSV export needs a non-empty array." };
  }

  const flat = value.every(row => row && typeof row === "object" && !Array.isArray(row));
  if (flat) {
    for (const row of value) {
      for (const [key, entry] of Object.entries(row)) {
        if (entry !== null && typeof entry === "object") {
          return { ok: false, error: `“${key}” holds a nested ${typeOf(entry)}; CSV needs flat rows.` };
        }
      }
    }
    const columns = [...new Set(value.flatMap(row => Object.keys(row)))];
    const lines = [columns.map(quote).join(",")];
    for (const row of value) {
      lines.push(columns.map(column => quote(row[column])).join(","));
    }
    return { ok: true, output: lines.join("\r\n"), columns: columns.length, rows: value.length };
  }

  const rows = Array.isArray(value[0]) ? value : value.map(entry => [entry]);
  const width = Math.max(...rows.map(row => (Array.isArray(row) ? row.length : 1)));
  const lines = rows.map(row => {
    const cells = Array.isArray(row) ? row : [row];
    return Array.from({ length: width }, (_, column) => quote(cells[column])).join(",");
  });
  return { ok: true, output: lines.join("\r\n"), columns: width, rows: rows.length };
}

function quote(value) {
  if (value === undefined || value === null) return "";
  const text = typeof value === "object" ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/* --------------------------------------------------------------------------
   Formatting a value for display
   -------------------------------------------------------------------------- */

/* JSON.parse turns every number into a double, so an identifier such as a
   64-bit database key silently changes value on the way through. There is no
   way to keep the digits intact without a big-number parser, so the honest
   move is to say so before someone copies the result back. */
export function findUnsafeNumbers(value) {
  const risks = [];
  const stack = [value];
  let seen = 0;

  while (stack.length && seen < 200000 && risks.length < 4) {
    const entry = stack.pop();
    seen += 1;
    if (typeof entry === "number") {
      // A value that is an integer but outside the safe range has already been
      // rounded by JSON.parse, so the digits on screen are not the digits in
      // the source. That is the case worth warning about.
      if (Number.isInteger(entry) && !Number.isSafeInteger(entry)) risks.push(entry);
      continue;
    }
    if (entry && typeof entry === "object") {
      stack.push(...Object.values(entry));
    }
  }

  return risks;
}

export function previewOf(value, limit = 60) {
  if (typeof value === "string") {
    const shown = value.length > limit ? `${value.slice(0, limit)}…` : value;
    return JSON.stringify(shown);
  }
  if (value && typeof value === "object") {
    return Array.isArray(value) ? `array (${value.length})` : `object (${Object.keys(value).length})`;
  }
  return String(value);
}
