#!/usr/bin/env node
/**
 * ui-audit — پیدا می‌کند کجاها هنوز با کامپوننت‌های مشترک UI نوشته نشده‌اند.
 *
 *   npm run ui:audit                 خلاصه + ۱۵ فایل پرمشکل
 *   npm run ui:audit -- --verbose    شماره‌ی خط همه‌ی موارد
 *   npm run ui:audit -- --file members   فقط فایل‌هایی که اسمشان شامل این متن است
 *   npm run ui:audit -- --json       خروجی ماشینی
 *
 * برای نادیده گرفتن یک مورد (مثلاً دکمه‌ی آکاردئونی که عمداً خاص است)
 * کامنت  ui-audit-ignore  را در همان خط یا خط قبلش بنویس.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const verbose = args.includes("--verbose");
const asJson = args.includes("--json");
const fileFilter = args.includes("--file") ? args[args.indexOf("--file") + 1] : null;

const ROOT = process.cwd();
const SRC = path.join(ROOT, "src");
const SKIP_DIRS = new Set(["node_modules", ".next", "api", "ui", "print"]);
function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(p, out); }
    else if (/\.(jsx?|tsx?)$/.test(name)) out.push(p);
  }
  return out;
}

// پیدا کردن انتهای تگ بازشونده (با رد کردن رشته‌ها و {}های تو در تو)
function tagEnd(s, i) {
  let j = i + 1, depth = 0;
  while (j < s.length) {
    const c = s[j];
    if (c === '"' || c === "'") { const q = c; j++; while (j < s.length && s[j] !== q) { if (s[j] === "\\") j++; j++; } }
    else if (c === "`") {
      j++;
      while (j < s.length && s[j] !== "`") {
        if (s[j] === "\\") { j += 2; continue; }
        if (s[j] === "$" && s[j + 1] === "{") { let d = 1; j += 2; while (j < s.length && d) { if (s[j] === "{") d++; else if (s[j] === "}") d--; j++; } continue; }
        j++;
      }
    } else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0 && s[j - 1] !== "=") return j + 1;
    j++;
  }
  return -1;
}

const RULES = {
  button: "دکمه‌ی خام — از <Button> یا کلاس ui-btn استفاده کن",
  field: "فیلد فرم خام — از <Input/Select/Textarea> یا کلاس ui-field استفاده کن",
  table: "جدول خام — کلاس ui-table یا کامپوننت Table",
  card: "باکس کارت‌مانند دستی — از <Card> یا کلاس ui-card استفاده کن",
  color: "رنگ ثابت (hex / پالت تیلویند) — با تم عوض نمی‌شود؛ از متغیرهای تم استفاده کن",
};
const SEMANTIC = /\b(?:bg|text|border|ring|from|to|via|fill|stroke)-(?:emerald|green|red|rose|amber|sky)-\d{2,3}/g;       // رنگ وضعیت (موفق/خطا/هشدار) — کم‌اهمیت
const HARD = /\b(?:bg|text|border|ring|from|to|via|fill|stroke)-(?:indigo|violet|purple|pink|fuchsia|blue|cyan|teal|lime|orange|yellow|slate|gray|zinc|stone|white|black)(?:-\d{2,3})?\b/g;
const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;

const results = [];
function add(file, line, kind, snippet, level = "warn") { results.push({ file, line, kind, level, snippet: snippet.replace(/\s+/g, " ").slice(0, 110) }); }

for (const file of walk(path.join(SRC, "app")).concat(walk(path.join(SRC, "components")))) {
  const rel = path.relative(ROOT, file);
  if (fileFilter && !rel.includes(fileFilter)) continue;
  const s = fs.readFileSync(file, "utf8");
  const lines = s.split("\n");
  const lineOf = (idx) => s.slice(0, idx).split("\n").length;
  const ignored = (ln) => /ui-audit-ignore/.test(lines[ln - 1] || "") || /ui-audit-ignore/.test(lines[ln - 2] || "");

  const re = /<(input|select|textarea|button|table|div|section|article|aside|form|header|li)(?=[\s>/])/g;
  let m;
  while ((m = re.exec(s))) {
    const e = tagEnd(s, m.index); if (e < 0) continue;
    const tag = m[1], text = s.slice(m.index, e), ln = lineOf(m.index);
    if (ignored(ln)) continue;
    const cm = text.match(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{([A-Za-z_][\w.]*)\})/);
    const cls = cm ? (cm[1] ?? cm[2] ?? "") : "";
    const ident = cm && cm[3];
    const has = (x) => cls.includes(x);

    if (tag === "button") {
      if (!has("ui-btn") && !(ident && /btn|button/i.test(ident))) add(rel, ln, "button", text.slice(0, 120));
    } else if (["input", "select", "textarea"].includes(tag)) {
      const t = (text.match(/type="([^"]+)"/) || [])[1];
      if (["checkbox", "radio", "file", "hidden", "range", "color", "submit", "button"].includes(t)) continue;
      if (has("hidden") || has("sr-only")) continue;
      if (!has("ui-field") && !(ident && /input|field|control|select/i.test(ident))) add(rel, ln, "field", text.slice(0, 120));
    } else if (tag === "table") {
      if (!has("ui-table")) add(rel, ln, "table", text.slice(0, 120));
    } else if (/rounded-(lg|xl|2xl|3xl)/.test(cls) && /\bborder\b/.test(cls) && /\bbg-/.test(cls) && !/ui-card|ui-field|ui-btn/.test(cls) && !/print:/.test(cls)) {
      add(rel, ln, "card", cls);
    }
  }

  // رنگ‌های ثابت
  lines.forEach((l, i) => {
    if (ignored(i + 1) || /^\s*(\/\/|\*|\/\*)/.test(l)) return;
    const isStyleOrClass = /className|style=|backgroundColor|color:|bg-|text-|border-/.test(l);
    if (!isStyleOrClass) return;
    const hard = l.match(HARD)?.filter((x) => !/^(?:bg|text|border|ring|fill|stroke)-(?:white|black)$/.test(x));
    const hex = l.match(HEX);
    if (hard?.length || hex?.length) add(rel, i + 1, "color", l.trim());
    else if (l.match(SEMANTIC)) add(rel, i + 1, "color", l.trim(), "info");
  });
}

if (asJson) { console.log(JSON.stringify(results, null, 2)); process.exit(0); }

const warn = results.filter((r) => r.level === "warn");
const info = results.filter((r) => r.level === "info");
const by = (arr, k) => arr.reduce((a, r) => ((a[r[k]] = (a[r[k]] || 0) + 1), a), {});
const kinds = by(warn, "kind");

console.log("\n=== ui-audit ===");
console.log(`موارد نیازمند بررسی: ${warn.length}   (رنگ‌های وضعیتی کم‌اهمیت: ${info.length})\n`);
for (const k of Object.keys(RULES)) console.log(`  ${String(kinds[k] || 0).padStart(4)}  ${k.padEnd(7)} ${RULES[k]}`);

const perFile = by(warn, "file");
const top = Object.entries(perFile).sort((a, b) => b[1] - a[1]);
console.log(`\nفایل‌ها (${top.length} فایل) — بیشترین مورد اول:`);
for (const [f, n] of top.slice(0, verbose ? top.length : 15)) console.log(`  ${String(n).padStart(4)}  ${f}`);
if (!verbose && top.length > 15) console.log(`  … و ${top.length - 15} فایل دیگر   (با --verbose همه را ببین)`);

if (verbose || fileFilter) {
  console.log("\nجزئیات:");
  for (const r of warn) console.log(`  ${r.file}:${r.line}  [${r.kind}]  ${r.snippet}`);
}
console.log("\nنکته: مواردی که عمداً خاص‌اند را با کامنت  ui-audit-ignore  کنار آن خط نادیده بگیر.\n");
