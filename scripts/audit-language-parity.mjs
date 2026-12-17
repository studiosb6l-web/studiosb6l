// Run from the repository root: node scripts/audit-language-parity.mjs
import {readFileSync} from "node:fs";
const languages = ["en","es","fr","de","pt","ja","zh","ar","ru","uk"];
const load = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasId = (html,id) => new RegExp('\\bid=["\\\']'+escape(id)+'["\\\']').test(html);
const home = load("index.html");
const sections = ["b6l-find", "b6l-hero-access", "b6l-professional-directory", "b6l-listening-lab", "b6l-public-count-display", "b6l-support-robot"];
const founder = ["biography", "start-listening", "film-festival-submissions", "keep-exploring", "interview", "history", "contact"];
const routes = new Set((home.match(/\[\s*'ja'\s*,\s*'zh'\s*,\s*'ar'\s*,\s*'ru'\s*,\s*'uk'\s*\]\.includes\(preferred\)/) ? ["ja","zh","ar","ru","uk"] : []));
const matrix = languages.map(language => {
  const localHome = routes.has(language) ? load(language+".html") : home;
  const founderPath = (language === "en" ? "" : language + "/") + "benvindo-da-silva/index.html";
  const localFounder = load(founderPath);
  return { language, legacyHome:routes.has(language), missingHome:sections.filter(id=>!hasId(localHome,id)), missingFounder:founder.filter(id=>!hasId(localFounder,id)) };
});
console.table(matrix.map(r=>({...r,missingHome:r.missingHome.join(", "),missingFounder:r.missingFounder.join(", ")})));
console.log("Source-structure audit only. Browser smoke tests, translated copy, right-to-left layout and private tools must be validated separately.");
if(process.argv.includes("--strict") && matrix.some(r=>r.legacyHome||r.missingHome.length||r.missingFounder.length))process.exitCode=1;
