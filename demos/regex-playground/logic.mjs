/* Regex playground — matching and highlighting without the DOM.

   The demo imports this file; `tests/features.test.mjs` imports the same one.
   No dependency, and every guard below exists for a case that can be produced
   with a textarea. */

/* JavaScript has no way to interrupt a running regex, so the only defence
   against a catastrophic pattern is to keep the input small and the match list
   short. Both limits are visible in the UI rather than silent. */
export const MAX_TEXT = 100_000;
export const MAX_MATCHES = 500;
export const ALLOWED_FLAGS = ["g", "i", "m", "s", "u", "y"];

export const PRESETS = [
  {
    id: "email",
    label: "Email addresses",
    pattern: "[\\w.+-]+@[\\w-]+\\.[\\w.-]+",
    flags: "gi",
    sample: "Write to hello@mio.dev or support@studio.example.co — the first one is faster.",
    replacement: "<$&>",
    note: "Deliberately loose: it matches what people type, not what RFC 5322 allows.",
  },
  {
    id: "hashtag",
    label: "Hashtags",
    pattern: "#([A-Za-z0-9_]+)",
    flags: "g",
    sample: "Notes from #frontend and #css, filed under #accessibility.",
    replacement: '<a href="/tag/$1">#$1</a>',
    note: "Group 1 is the tag without the hash, so the replacement can build a link.",
  },
  {
    id: "date",
    label: "ISO dates",
    pattern: "(\\d{4})-(\\d{2})-(\\d{2})",
    flags: "g",
    sample: "Sprint 41 runs 2026-11-30 to 2026-12-11, review on 2026-12-12.",
    replacement: "$3/$2/$1",
    note: "Named and numbered groups both appear in the match list.",
  },
  {
    id: "html",
    label: "HTML tags",
    pattern: "</?([a-z][a-z0-9-]*)\\b[^>]*>",
    flags: "gi",
    sample: '<section class="card"><h2>Title</h2><p>Body copy.</p></section>',
    replacement: "[$1]",
    note: "Not a parser — good enough to find tags in a snippet, not to rewrite markup.",
  },
  {
    id: "duplicate",
    label: "Repeated words",
    pattern: "\\b(\\w+)\\s+\\1\\b",
    flags: "gi",
    sample: "The the quick brown fox jumped over the the lazy dog.",
    replacement: "$1",
    note: "Backreferences catch a word typed twice in a row.",
  },
  {
    id: "phone",
    label: "Phone groups",
    pattern: "\\+?(\\d{1,3})[\\s-]?(\\d{3})[\\s-]?(\\d{3})[\\s-]?(\\d{3})",
    flags: "g",
    sample: "Call +44 770 900 1234 or 1 555 010 9999 before Friday.",
    replacement: "+$1 ($2) $3-$4",
    note: "Optional separators keep one pattern working for several formats.",
  },
  {
    id: "empty",
    label: "Word boundaries",
    pattern: "\\b",
    flags: "g",
    sample: "Zero-length matches still have a position.",
    replacement: "|",
    note: "A zero-width pattern is the classic way to freeze a naive match loop.",
  },
];

/* Flags are deduplicated and put in a fixed order so the read-only `/…/flags`
   readout cannot flicker between `gi` and `ig` depending on click order. */
export function normalizeFlags(flags) {
  const unique = new Set(String(flags || "").replace(/[^gimsuy]/g, ""));
  return ALLOWED_FLAGS.filter(flag => unique.has(flag)).join("");
}

function cleanError(error) {
  return String(error && error.message ? error.message : error)
    .replace(/^Invalid regular expression: \/.*?\/[a-z]*: /i, "")
    .replace(/^Invalid flags supplied to RegExp constructor.*$/i, "That flag combination is not supported by this browser.");
}

export function buildRegex(pattern, flags) {
  const normalized = normalizeFlags(flags);
  try {
    // `g` is added for iteration even when the visitor did not ask for it; the
    // result is truncated to one match afterwards if they did not. Adding it
    // when it is already present would be a duplicate flag — a SyntaxError —
    // and a sticky `y` already iterates, so neither case gets a second `g`.
    const internal = normalized.includes("g") || normalized.includes("y")
      ? normalized
      : `${normalized}g`;
    return { ok: true, regex: new RegExp(String(pattern ?? ""), internal), flags: normalized };
  } catch (error) {
    return { ok: false, error: cleanError(error), flags: normalized };
  }
}

export function runRegex(pattern, flags, text, options = {}) {
  const limit = options.maxMatches || MAX_MATCHES;
  const source = String(text ?? "");

  if (source.length > MAX_TEXT) {
    return { ok: false, error: `The subject is ${source.length.toLocaleString()} characters. Keep it under ${MAX_TEXT.toLocaleString()} so a slow pattern cannot freeze the tab.` };
  }

  const built = buildRegex(pattern, flags);
  if (!built.ok) return built;

  const { regex, flags: normalized } = built;
  const matches = [];
  let truncated = false;
  let guard = 0;

  regex.lastIndex = 0;
  let match = regex.exec(source);
  while (match) {
    matches.push({
      index: match.index,
      end: match.index + match[0].length,
      value: match[0],
      groups: match.slice(1).map((value, position) => ({ position: position + 1, value: value ?? null })),
      named: match.groups ? { ...match.groups } : {},
    });

    // A zero-length match never advances lastIndex on its own. Without this
    // line `/a*/g` on "bbb" loops forever — the same trap as `\b` above.
    if (match[0] === "") regex.lastIndex = match.index + 1;

    if (matches.length >= limit) {
      truncated = regex.exec(source) !== null;
      break;
    }
    // A belt-and-braces cap: a sticky pattern that keeps failing would exit on
    // null anyway, but a pathological one should never hold the frame.
    guard += 1;
    if (guard > limit * 4 + 10) break;

    match = regex.exec(source);
  }

  const wanted = normalized.includes("g") || normalized.includes("y") ? matches : matches.slice(0, 1);
  return {
    ok: true,
    matches: wanted,
    truncated,
    flags: normalized,
    total: wanted.length,
  };
}

/* Splits the subject into plain and matched runs so the page can build <mark>
   elements instead of injecting HTML. Adjacent matches share no gap, so the
   segments concatenate back to exactly the original text. */
export function highlightSegments(text, matches) {
  const source = String(text ?? "");
  const segments = [];
  let cursor = 0;

  for (const match of matches) {
    if (match.index > cursor) segments.push({ text: source.slice(cursor, match.index), match: false });
    if (match.end > match.index) segments.push({ text: source.slice(match.index, match.end), match: true });
    // Zero-length matches produce no visible run but are still counted in the
    // list; skipping them here keeps the highlight from gaining phantom gaps.
    cursor = Math.max(cursor, match.end);
  }

  if (cursor < source.length) segments.push({ text: source.slice(cursor), match: false });
  return segments;
}

export function replacePreview(pattern, flags, text, replacement) {
  const source = String(text ?? "");
  if (source.length > MAX_TEXT) {
    return { ok: false, error: `The subject is too long to replace — keep it under ${MAX_TEXT.toLocaleString()} characters.` };
  }

  const built = buildRegex(pattern, flags);
  if (!built.ok) return built;

  try {
    /* The internal regex always carries `g` so the match loop can iterate;
       using it here would silently replace every occurrence even when the
       visitor left `g` off. Compile the replacement with exactly the flags
       that were asked for, so `replace` means what the readout says. */
    const replacer = new RegExp(String(pattern ?? ""), built.flags);
    const output = source.replace(replacer, String(replacement ?? ""));
    const counted = runRegex(pattern, flags, source);
    return { ok: true, output, count: counted.ok ? counted.total : 0 };
  } catch (error) {
    return { ok: false, error: cleanError(error) };
  }
}

/* A replacement can legitimately contain `$` for dollars (`$1,299`); the page
   offers this so a literal `$` can be escaped into `$$` without the visitor
   having to know that rule. */
export function escapeDollars(text) {
  return String(text ?? "").replace(/\$/g, "$$$$");
}

export function escapeRegex(text) {
  return String(text ?? "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/* Group names are not available without the `d` flag in every browser, so the
   page labels numbered groups and lists named ones separately. */
export function describeMatch(match, limit = 40) {
  const value = match.value === "" ? "(zero-length)" : match.value;
  return value.length > limit ? `${value.slice(0, limit)}…` : value;
}
