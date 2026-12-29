# Q-Records Storemanager: so baust du damit

Oberfläche für einen Schallplattenladen: Bestand, Ankauf, Kasse, Schaufenster. Sprache ist Deutsch, Anrede „du“. Preise stehen als `28,00 €`.

## Einrichtung

Es gibt keinen Provider. Die Bausteine lesen CSS-Variablen von `:root`. Ohne `components/bundle.css` sind sie ungestaltet.

- Farbschema: `data-theme="dark"` auf `<html>`. Ohne Attribut gilt hell.
- Akzent: `data-accent="coral"` (Standard), `"indigo"` oder `"forest"` auf `<html>`.
- Setze beide auf `<html>`, nicht auf einen inneren Container. `Modal` hängt sich an `document.body` und bekäme sie sonst nicht.

## Gestaltung

Eigenes Layout entsteht mit `style` und `var(--…)`. Schreibe keine Hex-Werte und keine Tailwind-Klassen: Das Stylesheet enthält nur die Klassen, die die App selbst nutzt.

| Zweck | Variablen |
|---|---|
| Flächen | `--bg` Seite, `--surface` Karte, `--surface-2` Eingabefeld, `--surface-3` Leiste |
| Linien | `--border`, `--border-strong` |
| Text | `--text`, `--text-2` Nebentext, `--text-3` Platzhalter |
| Akzent | `--accent` mit `--on-accent` als Textfarbe, `--accent-soft`, `--accent-ink` für Text auf hellem Grund |
| Zustände | `--ok`, `--warn`, `--bad`, `--info`, `--honey`, jeweils mit `-soft` als Hintergrund |
| Abstand | `--s1` 4px, `--s2` 8px, `--s3` 12px, `--s4` 16px, `--s5` 24px, `--s6` 32px, `--s7` 48px, `--s8` 64px |
| Radius | `--r-xs`, `--r-sm`, `--r-md` Felder, `--r-lg` Karten, `--r-xl` Sheets, `--r-pill` Buttons |
| Schatten | `--shadow-1` bis `--shadow-3` |
| Bewegung | `--dur-1` bis `--dur-3` mit `--ease` |

Schriften: `--font-display` für Titel und Kennzahlen, `--font-body` für Text, `--font-mono` für Preise und Katalognummern.

Klickflächen sind mindestens `var(--tap)` (44px) hoch. Eigene Buttons bekommen die Klasse `focus-ring-button`, eigene Felder `focus-ring-field`.

## Bausteine richtig verwenden

- Pro Ansicht ein `Button` mit `variant="primary"`. Weitere Aktionen sind `secondary` oder `ghost`, Löschen ist `danger`.
- `Select`, `SegmentedControl`, `Toggle` und `Checkbox` sind gesteuert. `onChange` liefert den Wert, nicht das Event. `Input`, `Textarea` und `SearchField` liefern das Event.
- `Input`, `Textarea` und `Select` haben keine Beschriftung. Umschließe sie mit `<label>` und einem `<span>`. Fehlertext steht darunter in `var(--bad)`.
- `Card` hat keinen Innenabstand. Setze `style={{ padding: 20 }}`.
- `StatusBadge` nimmt `verfuegbar`, `reserviert`, `verkauft` oder `verliehen` und beschriftet sich selbst.
- `ConditionPill` nimmt 0 (Poor) bis 7 (Mint). Zeige Platte und Cover getrennt.
- `Sheet` und `Modal` liegen über der ganzen Seite. Setze sie ohne Rahmen ein. Der Rahmen im Sheet-Beispiel dient nur der Vorschaukarte.
- Ohne Coverbild steht `CoverPlaceholder`. `VinylDisc` ist das Markenzeichen.
- Icons gehören nicht zum Paket. Die App nutzt `lucide-react`.

## Beispiel

```jsx
const { Card, CoverPlaceholder, ConditionPill, StatusBadge, Button } = window.QRecords;

<Card style={{ width: 220 }}>
  <CoverPlaceholder />
  <div style={{ padding: 'var(--s4)', display: 'flex', flexDirection: 'column', gap: 'var(--s3)' }}>
    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>Kind of Blue</div>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <ConditionPill condition={5} />
      <span style={{ fontFamily: 'var(--font-mono)' }}>28,00 €</span>
    </div>
    <StatusBadge status="verfuegbar" />
    <Button size="sm36">Verkaufen</Button>
  </div>
</Card>
```

## Nachschlagen

`components/bundle.css` enthält alle Stile und Variablen. In `tokens.css` und `tokens.json` stehen Farben, Schriften und Schatten, aber nicht `--warn`, Abstände, Radien und Bewegung. Je Baustein: `components/<Name>/README.md`. Typen: `components/index.d.ts`.
