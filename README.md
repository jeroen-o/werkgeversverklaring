# werkgeversverklaring.nl

Statische site om de NHG model werkgeversverklaring online in te vullen en als ingevulde pdf te downloaden. Ook het blanco model is te downloaden.

- `index.html` – de pagina (HTML, CSS en JS in één bestand, geen build-stap)
- `assets/werkgeversverklaring-nhg-2027.pdf` – het invulbare NHG-model (AcroForm, 60 velden), met links onderaan de regel "Model werkgeversverklaring NHG 2027 – bijlage 4 Voorwaarden & Normen 2027"
- `adviseurs.html` – pdf met kantoorkop en HTML-export voor adviseurs
- `assets/wgv-lib.js`, `assets/wgv.css` – gedeelde pdf-logica en stijl
- `llms.txt`, `llms-full.txt`, `sitemap.xml`, `robots.txt` – SEO en GEO
- `vendor/pdf-lib.min.js` – pdf-lib 1.17.1 (MIT), lokaal meegeleverd

De pdf wordt in de browser gevuld; er gaat geen data naar een server en er wordt niets opgeslagen.

## Lokaal draaien

De pagina laadt het pdf-model met `fetch`, dus open hem via een webserver en niet als `file://`:

```bash
python3 -m http.server 8000
```

## Nieuw NHG-model plaatsen

Vervang `assets/werkgeversverklaring-nhg-2027.pdf`. Controleer of de veldnamen gelijk zijn gebleven: de koppeling staat in de `data-pdf`-attributen en in `collect()` in `index.html`.
