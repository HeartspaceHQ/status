// Ren logik utan nätverk: bedömning, historik och sidans html.

export const LAGEN = { fungerar: "Fungerar", storning: "Störning", nere: "Nere", okand: "Kunde inte kontrolleras" };
const DAGAR = 30;
const TZ = "Europe/Stockholm";

export const dag = (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, dateStyle: "short" }).format(d);
const tid = (d) => new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(d).replace("kl. ", "kl.\u00a0");

/** Ett svar blir ett läge. svar = { kod, text } eller null när inget svar kom. */
export function bedom(tjanst, svar) {
  if (!svar) return "nere";
  // Blockering av själva kontrollen säger inget om hur sidan fungerar för besökare.
  if (svar.kod === 401 || svar.kod === 403 || svar.kod === 429) return "okand";
  if (tjanst.typ === "halsa") {
    let lage;
    try { lage = JSON.parse(svar.text)?.lage; } catch { /* inte json */ }
    if (svar.kod === 200 && lage === "uppe") return "fungerar";
    return typeof lage === "string" ? "storning" : "nere";
  }
  if (svar.kod !== 200) return "nere";
  return svar.text.includes(tjanst.innehaller) ? "fungerar" : "storning";
}

/** Lägger ett mätresultat till historiken. Okända lägen räknas inte. */
export function uppdatera(historik, resultat, nu) {
  const h = structuredClone(historik ?? {});
  h.tjanster ??= {};
  h.handelser ??= [];
  h.kontrollerad = nu.toISOString();
  const aldst = dag(new Date(nu.getTime() - (DAGAR - 1) * 864e5));
  for (const [id, lage] of Object.entries(resultat)) {
    const t = (h.tjanster[id] ??= { dagar: {} });
    t.lage = lage;
    for (const d of Object.keys(t.dagar)) if (d < aldst) delete t.dagar[d];
    if (lage === "okand") continue;
    const d = (t.dagar[dag(nu)] ??= { ok: 0, storning: 0, nere: 0 });
    d[lage === "fungerar" ? "ok" : lage] += 1;
    const pagar = h.handelser.find((x) => x.tjanst === id && !x.slut);
    if (lage === "fungerar") { if (pagar) pagar.slut = nu.toISOString(); }
    else if (!pagar) h.handelser.unshift({ tjanst: id, lage, start: nu.toISOString() });
    else if (lage === "nere") pagar.lage = "nere";
  }
  h.handelser = h.handelser.filter((x) => !x.slut || dag(new Date(x.slut)) >= aldst);
  return h;
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function rubrik(lagen) {
  if (lagen.includes("nere")) return ["nere", lagen.every((l) => l === "nere") ? "Våra tjänster ligger nere" : "En tjänst ligger nere"];
  if (lagen.includes("storning")) return ["storning", "Vi har en störning"];
  if (lagen.includes("okand")) return ["okand", "Allt kunde inte kontrolleras"];
  return ["fungerar", "Allt fungerar"];
}

function langd(start, slut) {
  const m = Math.max(1, Math.round((slut - start) / 6e4));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

export function rita(tjanster, h, meddelande, nu) {
  const [ton, titel] = rubrik(tjanster.map((t) => h.tjanster[t.id]?.lage ?? "okand"));
  const datum = Array.from({ length: DAGAR }, (_, i) => dag(new Date(nu.getTime() - (DAGAR - 1 - i) * 864e5)));
  const rader = tjanster.map((t) => {
    const s = h.tjanster[t.id] ?? { lage: "okand", dagar: {} };
    let ok = 0, alla = 0;
    const staplar = datum.map((d) => {
      const v = s.dagar[d];
      if (!v) return `<i class="tom" title="${d}: ingen mätning"></i>`;
      const n = v.ok + v.storning + v.nere;
      ok += v.ok; alla += n;
      const klass = v.nere ? "nere" : v.storning ? "storning" : "fungerar";
      return `<i class="${klass}" title="${d}: ${klass === "fungerar" ? "inga problem" : `problem vid ${n - v.ok} av ${n} kontroller`}"></i>`;
    }).join("");
    // Avrundas nedåt, så att ett avbrott aldrig visas som 100 %.
    const andel = alla ? `${(Math.floor((ok / alla) * 1000) / 10).toLocaleString("sv-SE")} % av kontrollerna utan problem` : "Ingen mätning än";
    return `<li><div class="rad"><div><h2><a href="${esc(t.lank)}">${esc(t.namn)}</a></h2><p>${esc(t.beskrivning)}</p></div><span class="lage ${s.lage}">${LAGEN[s.lage]}</span></div>
<div class="staplar" role="img" aria-label="${esc(t.namn)}, senaste ${DAGAR} dagarna: ${andel}">${staplar}</div>
<div class="skala"><span>${DAGAR} dagar sedan</span><span>${andel}</span><span>I dag</span></div></li>`;
  }).join("\n");
  const namn = Object.fromEntries(tjanster.map((t) => [t.id, t.namn]));
  const handelser = h.handelser.length
    ? `<ul class="handelser">${h.handelser.map((x) => {
        const a = new Date(x.start), b = x.slut ? new Date(x.slut) : null;
        return `<li><strong>${esc(namn[x.tjanst] ?? x.tjanst)}: ${x.lage === "nere" ? "låg nere" : "störning"}</strong><span>${tid(a)}, ${b ? `cirka ${langd(a, b)}` : "pågår"}</span></li>`;
      }).join("")}</ul>`
    : `<p class="mjuk">Inga avbrott registrerade.</p>`;
  const not = meddelande?.text?.trim() ? `<div class="meddelande"><strong>Från oss</strong><p>${esc(meddelande.text.trim())}</p></div>` : "";
  return `<!doctype html>
<html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${titel} – Heartspace driftstatus</title>
<meta name="description" content="Så fungerar heartspace.ai och kundportalen just nu.">
<meta http-equiv="refresh" content="300">
<link rel="icon" href="favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="stil.css"></head>
<body><main>
<header><a href="https://heartspace.ai"><img src="logga.svg" alt="Heartspace" width="152" height="28"></a><span>Driftstatus</span></header>
<section class="topp ${ton}"><h1>${titel}</h1><p>Senast kontrollerat <time datetime="${h.kontrollerad}">${tid(new Date(h.kontrollerad))}</time></p></section>
<p id="gammal" class="meddelande" hidden>Den senaste kontrollen är mer än en timme gammal. Läget kan ha ändrats sedan dess.</p>
${not}<ul class="tjanster">
${rader}
</ul>
<section><h2>Avbrott de senaste ${DAGAR} dagarna</h2>${handelser}</section>
<footer>Kontrollerna körs automatiskt några gånger i timmen. Den här sidan ligger på en egen plats, skild från våra andra tjänster.</footer>
</main><script>
const t=new Date(document.querySelector("time").dateTime);
const k=()=>{document.getElementById("gammal").hidden=Date.now()-t<36e5};k();setInterval(k,6e4);
</script></body></html>
`;
}
