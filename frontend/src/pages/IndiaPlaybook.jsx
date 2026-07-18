import { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import playbookMd from "../content/india-mbbs-counselling-playbook.md?raw";

// Split the doc into sections on `## ` headings so the sidebar can jump around.
function splitSections(md) {
  const lines = md.split("\n");
  const sections = [];
  let current = { title: "Overview", body: [] };
  for (const line of lines) {
    if (line.startsWith("## ")) {
      if (current.body.length) sections.push(current);
      current = { title: line.replace(/^## /, "").trim(), body: [line] };
    } else {
      current.body.push(line);
    }
  }
  if (current.body.length) sections.push(current);
  return sections
    .map((s) => ({ ...s, body: s.body.join("\n").trim() }))
    .filter((s) => s.body);
}

// Shorten "⚡ SECTION 0: THE 30-SECOND CHEAT CARD" → "⚡ 30-Second Cheat Card"
function shortTitle(t) {
  const m = t.match(/^(\S*)\s*SECTION \d+:\s*(.+)$/i);
  if (!m) return t;
  const emoji = m[1] || "";
  const rest = m[2]
    .toLowerCase()
    .replace(/(^|\s|\/|-)\S/g, (c) => c.toUpperCase());
  return `${emoji} ${rest}`.trim();
}

const mdComponents = {
  h1: (p) => <h1 className="text-xl font-bold text-gray-800 mt-2 mb-3" {...p} />,
  h2: (p) => (
    <h2
      className="text-lg font-bold text-gray-800 mt-6 mb-3 pb-2 border-b border-gray-200"
      {...p}
    />
  ),
  h3: (p) => <h3 className="text-base font-semibold text-gray-800 mt-5 mb-2" {...p} />,
  h4: (p) => <h4 className="text-sm font-semibold text-gray-700 mt-4 mb-1.5" {...p} />,
  p: (p) => <p className="text-sm text-gray-700 leading-relaxed mb-3" {...p} />,
  ul: (p) => <ul className="list-disc pl-5 mb-3 space-y-1 text-sm text-gray-700" {...p} />,
  ol: (p) => <ol className="list-decimal pl-5 mb-3 space-y-1 text-sm text-gray-700" {...p} />,
  li: (p) => <li className="leading-relaxed" {...p} />,
  strong: (p) => <strong className="font-semibold text-gray-900" {...p} />,
  a: (p) => <a className="text-indigo-600 hover:underline" {...p} />,
  blockquote: (p) => (
    <blockquote
      className="border-l-4 border-[#C9A227] bg-amber-50/60 rounded-r-lg px-4 py-2.5 mb-3 text-sm text-gray-700 [&_p]:mb-0"
      {...p}
    />
  ),
  code: ({ inline, ...p }) =>
    inline ? (
      <code className="bg-gray-100 rounded px-1 py-0.5 text-[13px] text-gray-800" {...p} />
    ) : (
      <code className="text-xs text-gray-700" {...p} />
    ),
  pre: (p) => (
    <pre
      className="bg-slate-50 border border-slate-200 rounded-lg p-3 mb-3 overflow-x-auto text-xs leading-relaxed"
      {...p}
    />
  ),
  table: (p) => (
    <div className="overflow-x-auto mb-4 border border-gray-200 rounded-lg">
      <table className="w-full text-sm" {...p} />
    </div>
  ),
  thead: (p) => <thead className="bg-slate-50 text-gray-600" {...p} />,
  th: (p) => (
    <th className="text-left px-3 py-2 font-semibold border-b border-gray-200 whitespace-nowrap" {...p} />
  ),
  td: (p) => <td className="px-3 py-2 border-b border-gray-100 align-top" {...p} />,
  hr: () => <hr className="border-gray-200 my-5" />,
};

export default function IndiaPlaybook() {
  const sections = useMemo(() => splitSections(playbookMd), []);
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const matches = q
    ? sections
        .map((s, i) => ({ i, hit: s.body.toLowerCase().includes(q) }))
        .filter((x) => x.hit)
        .map((x) => x.i)
    : null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-gray-800">
            🇮🇳 India Counselling Playbook
          </h1>
          <p className="text-sm text-gray-500">
            On-call quick reference — process, costs, rounds, quotas, cutoffs
          </p>
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the playbook…"
          className="border rounded-md px-3 py-2 text-sm w-64"
        />
      </div>

      <div className="flex gap-5 items-start">
        {/* Section nav */}
        <div className="hidden md:block w-60 shrink-0 bg-white rounded-xl shadow p-2 sticky top-4 max-h-[85vh] overflow-y-auto">
          {sections.map((s, i) => {
            const dim = matches && !matches.includes(i);
            return (
              <button
                key={i}
                onClick={() => setActive(i)}
                className={`w-full text-left text-[13px] rounded-lg px-3 py-2 mb-0.5 transition ${
                  active === i
                    ? "bg-gradient-to-r from-[#E9C767] to-[#C9A227] text-slate-900 font-semibold"
                    : dim
                    ? "text-gray-300"
                    : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {shortTitle(s.title)}
                {matches && matches.includes(i) && active !== i && (
                  <span className="ml-1.5 text-[10px] text-indigo-600 font-semibold">
                    match
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Mobile section picker */}
        <div className="md:hidden w-full mb-3">
          <select
            value={active}
            onChange={(e) => setActive(Number(e.target.value))}
            className="w-full border rounded-md px-3 py-2 text-sm bg-white"
          >
            {sections.map((s, i) => (
              <option key={i} value={i}>
                {shortTitle(s.title)}
              </option>
            ))}
          </select>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 bg-white rounded-xl shadow p-6">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
            {sections[active]?.body || ""}
          </ReactMarkdown>

          <div className="flex justify-between mt-6 pt-4 border-t border-gray-100">
            <button
              onClick={() => setActive((a) => Math.max(0, a - 1))}
              disabled={active === 0}
              className="text-sm text-gray-500 hover:text-indigo-600 disabled:opacity-30"
            >
              ← {active > 0 ? shortTitle(sections[active - 1].title) : ""}
            </button>
            <button
              onClick={() => setActive((a) => Math.min(sections.length - 1, a + 1))}
              disabled={active === sections.length - 1}
              className="text-sm text-gray-500 hover:text-indigo-600 disabled:opacity-30 text-right"
            >
              {active < sections.length - 1
                ? shortTitle(sections[active + 1].title)
                : ""}{" "}
              →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
