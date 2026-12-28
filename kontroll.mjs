// Kontrollerar tjänsterna, uppdaterar historiken och bygger sidan i ut/.
// node kontroll.mjs <historikfil>
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as vanta } from "node:timers/promises";
import { bedom, rita, uppdatera } from "./logik.mjs";

const TJANSTER = [
  { id: "webb", namn: "heartspace.ai", beskrivning: "Vår webbplats", lank: "https://heartspace.ai", url: "https://heartspace.ai/", typ: "sida", innehaller: "Heartspace" },
  { id: "portal", namn: "Kundportalen", beskrivning: "portal.heartspace.ai", lank: "https://portal.heartspace.ai", url: "https://portal.heartspace.ai/api/halsa", typ: "halsa" },
];

async function hamta(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20_000), headers: { "user-agent": "heartspace-status" } });
    return { kod: r.status, text: await r.text() };
  } catch { return null; }
}

async function kontrollera(t) {
  let lage = bedom(t, await hamta(t.url));
  if (lage !== "fungerar") { await vanta(20_000); lage = bedom(t, await hamta(t.url)); }
  return lage;
}

const fil = process.argv[2] ?? "historik.json";
const lagen = await Promise.all(TJANSTER.map(kontrollera));
// Når kontrollen inte heller en oberoende sida är det kontrollens nät som är trasigt.
if (lagen.every((l) => l === "nere") && !(await hamta("https://www.wikipedia.org/"))) lagen.fill("okand");

const nu = new Date();
const historik = uppdatera(existsSync(fil) ? JSON.parse(readFileSync(fil, "utf8")) : null, Object.fromEntries(TJANSTER.map((t, i) => [t.id, lagen[i]])), nu);
let meddelande = null;
try { meddelande = JSON.parse(readFileSync("meddelande.json", "utf8")); } catch (e) { console.log(`::warning::meddelande.json går inte att läsa: ${e.message}`); }
writeFileSync(fil, JSON.stringify(historik, null, 1));
mkdirSync("ut", { recursive: true });
cpSync("sida", "ut", { recursive: true });
writeFileSync("ut/index.html", rita(TJANSTER, historik, meddelande, nu));
console.log(TJANSTER.map((t, i) => `${t.namn}: ${lagen[i]}`).join("\n"));
