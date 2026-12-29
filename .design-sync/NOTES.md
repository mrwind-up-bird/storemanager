# Design-Sync: Notizen

Ziel: siehe `artifact.json`. Übertragen werden die 17 Bausteine aus `src/components/ui`.

## Ablauf

- Das Repo ist eine Next-App ohne Bibliotheks-Build. `build-lib.mjs` baut JS, Typen und CSS nach `.design-sync/.cache/lib/`.
- `build-lib.mjs` braucht `esbuild` aus `.ds-sync/`. Also zuerst die Skripte und ihre Pakete dort einrichten, dann `buildCmd`.
- Konverter-Eingang: `--entry .design-sync/.cache/lib/index.js --node-modules .ds-sync/react18/node_modules`.
- `.ds-sync/react18/` enthält `react@18.3.1`, `react-dom@18.3.1` und `@types/react@18` (`npm i --ignore-scripts`). Die Artefakt-Seite bringt React 18 mit. Mit dem React 19 der App kämen 1,1 MB dazu.
- Prüfbrowser: `playwright@1.61.1` in `.ds-sync/` (gleiche Version wie im Repo, Chromium 1228).

## Besonderheiten

- `.cache/lib/package.json` macht diesen Ordner zur Paketwurzel. Sonst wäre es das Repo, und `docs/` mit dem Server-Runbook könnte ins Artefakt gelangen. `guidelinesGlob` bleibt deshalb leer.
- `fonts.css` ersetzt `next/font` durch `@font-face` mit denselben Dateien.
- `dtsPropsFor`: Der Konverter lässt geerbte HTML-Eigenschaften weg (`value`, `placeholder`, `onChange`). Sie sind für sechs Bausteine von Hand eingetragen, bei `SegmentedControl` der Typ der Optionen.
- Beispiele in den READMEs zeigen nur den Export selbst. Konstanten außerhalb fehlen dort, deshalb stehen Styles in den Vorschauen direkt am Element.
- `tokens.json` erkennt `--s*`, `--r-*`, `--dur-*`, `--tap` und `--warn` nicht. Sie stehen nur in `bundle.css`, `conventions.md` nennt das.
- Die Warnungen `[THEME_SKIPPED]` für die Akzente im dunklen Schema sind harmlos.
- `groups/*.md` enthalten nur die Gruppe für die Komponentenseite.
- `Sheet` ist `position: fixed`. Die Vorschau setzt es in einen Rahmen mit `transform`, sonst bleibt die Karte leer.
- Nicht als Vorschau gezeigt: Hover und Tastaturfokus. Der Ring am Schließen-Knopf von Modal und Sheet ist echt, beide setzen dort den Fokus.

## Bekannte Prüfwarnungen

- Keine.

## Risiken beim nächsten Sync

- Neue Eigenschaften an Input, SearchField, Textarea, Select, Card oder Surface: `dtsPropsFor` in `config.json` nachziehen.
- Neue Variablen in `src/styles/tokens.css`: Tabelle in `conventions.md` prüfen.
- Die App nutzt React 19, der Sync React 18. Ein Baustein mit Funktionen nur aus React 19 (`use`, `useActionState`, `ref` als Prop) bricht hier.
- Dunkles Schema und die Akzente indigo und forest wurden nicht einzeln geprüft.
