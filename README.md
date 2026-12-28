# Heartspace driftstatus

https://heartspacehq.github.io/status/

Sidan visar om heartspace.ai och kundportalen fungerar. Den ligger på GitHub Pages och är därför inte beroende av Vercel eller Cloudflare. Ligger GitHub nere uppdateras den inte.

- Var tionde minut kontrollerar `.github/workflows/status.yml` tjänsterna. GitHub kan köra senare än så. Ett fel räknas först när ett nytt försök efter 20 sekunder också misslyckas.
- Historiken för 30 dagar ligger i grenen `data`.
- Sidan varnar själv om den senaste kontrollen är mer än en timme gammal.

**Skriva ett meddelande vid ett avbrott:** ändra `text` i `meddelande.json` på main. Sidan uppdateras efter någon minut. Töm texten när avbrottet är över.

Repot är publikt. Skriv aldrig kundnamn, hemligheter eller tekniska detaljer här.

Prov: `node --test`
