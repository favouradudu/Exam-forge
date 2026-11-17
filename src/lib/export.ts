import type { Question, Quiz } from "./types";

function csvCell(value: string) {
  return `"${value.replace(/"/g, '""').replace(/\r?\n/g, "<br>")}"`;
}

export function quizToMarkdown(quiz: Quiz): string {
  const lines: string[] = [`# ${quiz.title}`, "", `_${quiz.questions.length} questions_`, ""];
  quiz.questions.forEach((q, i) => {
    lines.push(`## Q${i + 1}. ${q.question}${q.type === "theory" ? ` **[${q.marks} Marks]**` : ""}`);
    lines.push(`*Topic: ${q.topic}*`, "");
    if (q.type === "cbt") {
      q.options.forEach((option, oi) =>
        lines.push(`- ${String.fromCharCode(65 + oi)}. ${option}${oi === q.correctIndex ? "  ✅" : ""}`),
      );
      lines.push("", `**Answer:** ${q.options[q.correctIndex] ?? "—"}`, "", q.explanation, "");
    } else {
      (q.parts ?? []).forEach((p) =>
        lines.push(`- **(${p.label})** ${p.prompt} _[${p.marks} marks]_`),
      );
      if (q.parts?.length) lines.push("");
      lines.push("**Answer key**", "", q.modelAnswer, "");
      (q.parts ?? []).forEach((p) => lines.push(`**(${p.label})** ${p.modelAnswer}`, ""));
      if (q.keyPoints.length) {
        lines.push("**Key points**", "");
        q.keyPoints.forEach((p) => lines.push(`- ${p}`));
        lines.push("");
      }
      if (q.rubric?.length) {
        lines.push("**Grading rubric**", "");
        q.rubric.forEach((r) => lines.push(`- [${r.marks}] ${r.criterion} — ${r.descriptor}`));
        lines.push("");
      }
    }

  });
  return lines.join("\n");
}

export function quizToAnki(quiz: Quiz): string {
  return quiz.questions
    .map((q: Question) => {
      const front =
        q.type === "cbt"
          ? `${q.question}<br><br>${q.options
              .map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`)
              .join("<br>")}`
          : `${q.question} [${q.marks} Marks]`;
      const back =
        q.type === "cbt"
          ? `${q.options[q.correctIndex] ?? "—"}<br><br>${q.explanation}`
          : `${q.modelAnswer}${q.keyPoints.length ? `<br><br>Key points: ${q.keyPoints.join("; ")}` : ""}`;
      return [csvCell(front), csvCell(back), csvCell(q.topic)].join(",");
    })
    .join("\n");
}

export function downloadText(filename: string, contents: string, mime: string) {
  const blob = new Blob([contents], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "examforge";
}

/** Opens a clean printable sheet the browser can save as PDF. */
export function printQuizAsPdf(quiz: Quiz) {
  const body = quiz.questions
    .map((q, i) => {
      const head = `<h2>Q${i + 1}. ${escapeHtml(q.question)}${
        q.type === "theory" ? ` <span class="marks">[${q.marks} Marks]</span>` : ""
      }</h2><p class="topic">${escapeHtml(q.topic)}</p>`;
      if (q.type === "cbt") {
        return `${head}<ol type="A">${q.options
          .map((o, oi) => `<li${oi === q.correctIndex ? ' class="ok"' : ""}>${escapeHtml(o)}</li>`)
          .join("")}</ol><p class="ans"><b>Answer:</b> ${escapeHtml(
          q.options[q.correctIndex] ?? "—",
        )}</p><p>${escapeHtml(q.explanation)}</p>`;
      }
      const subParts = (q.parts ?? [])
        .map(
          (p) =>
            `<li><b>(${escapeHtml(p.label)})</b> ${escapeHtml(p.prompt)} <span class="marks">[${p.marks} marks]</span></li>`,
        )
        .join("");
      const partKeys = (q.parts ?? [])
        .map(
          (p) =>
            `<p class="ans"><b>(${escapeHtml(p.label)})</b> ${escapeHtml(p.modelAnswer)}</p>`,
        )
        .join("");
      const rubric = (q.rubric ?? [])
        .map(
          (r) =>
            `<li><b>[${r.marks}]</b> ${escapeHtml(r.criterion)} — ${escapeHtml(r.descriptor)}</li>`,
        )
        .join("");
      return `${head}${subParts ? `<ul>${subParts}</ul>` : ""}<p class="ans"><b>Answer key:</b> ${escapeHtml(
        q.modelAnswer,
      )}</p>${partKeys}${
        q.keyPoints.length
          ? `<ul>${q.keyPoints.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>`
          : ""
      }${rubric ? `<p class="ans"><b>Grading rubric</b></p><ul>${rubric}</ul>` : ""}`;

    })
    .join("");

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(
    quiz.title,
  )}</title><style>
    body{font-family:Georgia,serif;color:#111;max-width:760px;margin:32px auto;padding:0 20px;line-height:1.5}
    h1{font-size:24px;border-bottom:2px solid #111;padding-bottom:8px}
    h2{font-size:15px;margin:22px 0 4px}
    .topic{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#666;margin:0 0 6px}
    .marks{font-weight:normal;font-size:13px}
    li.ok{font-weight:bold}
    .ans{background:#f2f2f2;padding:6px 10px;border-left:3px solid #111}
  </style></head><body><h1>${escapeHtml(quiz.title)}</h1>${body}</body></html>`);
  win.document.close();
  win.focus();
  win.print();
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportQuizAsMarkdown(quiz: Quiz) {
  downloadText(`${slug(quiz.title)}.md`, quizToMarkdown(quiz), "text/markdown");
}

export function exportQuizAsAnkiDeck(quiz: Quiz) {
  downloadText(`${slug(quiz.title)}-anki.txt`, quizToAnki(quiz), "text/tab-separated-values");
}
