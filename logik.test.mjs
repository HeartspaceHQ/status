import assert from "node:assert/strict";
import { test } from "node:test";
import { bedom, rita, uppdatera } from "./logik.mjs";

const portal = { typ: "halsa" }, webb = { typ: "sida", innehaller: "Heartspace" };
const T = [{ id: "webb", namn: "Webb", beskrivning: "", lank: "x" }, { id: "portal", namn: "Portal", beskrivning: "", lank: "x" }];
const nu = new Date("2026-12-28T20:00:00Z"), sen = (m) => new Date(nu.getTime() + m * 6e4);

test("lägen bedöms rätt", () => {
  assert.equal(bedom(portal, { kod: 200, text: '{"lage":"uppe"}' }), "fungerar");
  assert.equal(bedom(portal, { kod: 503, text: '{"lage":"nere"}' }), "storning");
  assert.equal(bedom(portal, { kod: 502, text: "<html>" }), "nere");
  assert.equal(bedom(portal, { kod: 200, text: "<html>" }), "nere");
  assert.equal(bedom(webb, { kod: 200, text: "Heartspace" }), "fungerar");
  assert.equal(bedom(webb, { kod: 200, text: "Annat" }), "storning");
  assert.equal(bedom(webb, { kod: 403, text: "" }), "okand");
  assert.equal(bedom(webb, null), "nere");
});

test("ett avbrott öppnas en gång, förvärras och stängs", () => {
  let h = uppdatera(null, { portal: "storning" }, nu);
  h = uppdatera(h, { portal: "nere" }, sen(10));
  h = uppdatera(h, { portal: "okand" }, sen(20));
  assert.equal(h.handelser.length, 1);
  assert.equal(h.handelser[0].lage, "nere");
  assert.equal(h.handelser[0].slut, undefined);
  h = uppdatera(h, { portal: "fungerar" }, sen(30));
  assert.equal(h.handelser[0].slut, sen(30).toISOString());
  assert.deepEqual(h.tjanster.portal.dagar["2026-12-28"], { ok: 1, storning: 1, nere: 1 });
});

test("gammal historik städas, pågående avbrott står kvar", () => {
  let h = uppdatera(null, { webb: "nere", portal: "fungerar" }, nu);
  h = uppdatera(h, { portal: "fungerar" }, sen(60 * 24 * 40));
  assert.equal(h.handelser.length, 1);
  assert.deepEqual(Object.keys(h.tjanster.portal.dagar), ["2027-02-06"]);
});

test("rubriken följer det värsta läget och meddelandet är ofarligt", () => {
  const h = uppdatera(null, { webb: "fungerar", portal: "nere" }, nu);
  const html = rita(T, h, { text: "<script>x" }, nu);
  assert.match(html, /<h1>En tjänst ligger nere<\/h1>/);
  assert.match(html, /&lt;script&gt;x/);
  assert.match(rita(T, uppdatera(null, { webb: "fungerar", portal: "fungerar" }, nu), { text: "" }, nu), /<h1>Allt fungerar<\/h1>/);
  assert.match(rita(T, uppdatera(null, { webb: "nere", portal: "nere" }, nu), null, nu), /Våra tjänster ligger nere/);
});
