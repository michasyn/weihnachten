# QA-Testbericht: Weihnachtsbaum-Simulator

**Getestete URL:** https://michasyn.github.io/weihnachten/ (Version 1.7)  
**Testumfang:** Funktionalität & Gameplay, Usability & UI, Responsiveness (Desktop & Mobile `375×812`), Barrierefreiheit (WCAG), Performance & Assets, Sicherheit & Datenschutz (inkl. DSGVO) sowie SEO / Social Sharing / PWA.

---

## Gesamtfazit

Deine Weihnachts-Webapp macht einen **sehr charmanten, hochwertigen Eindruck**: das nächtliche Design ist stimmig, die `<canvas>`-Animationen laufen flüssig, die 10 versteckten „Weihnachtsgeheimnisse“ motivieren zum Ausprobieren, und Features wie Mehrsprachigkeit (5 Sprachen + Auto), persönlicher Grußlink (`?von=`), Foto-Export und PWA-Unterstützung runden das Ganze ab. Technisch gab es im gesamten Test **keine Konsolenfehler, keine Abstürze und keine XSS-Sicherheitslücken**.

Dennoch hat der Test **einen gravierenden Datenverlust-Bug**, **zwei relevante Barrierefreiheits-Hürden**, ein **DSGVO-Thema (externe Google Fonts)** sowie mehrere **UX- und Feinschliff-Punkte** aufgedeckt, die sich überwiegend mit überschaubarem Aufwand beheben lassen.

### Kurzübersicht nach Schweregrad

| Schweregrad | Anzahl | Kernpunkte |
| :--- | :---: | :--- |
| **Hoch** | 3 | Geheimnisse-Verlust beim Baum-Leeren (Wackeln/Schütteln), Zoom-Sperre (`user-scalable=no`), fehlende Tastaturbedienbarkeit im Spiel |
| **Mittel** | 6 | Papierkorb-Button leert nicht per Klick, Deko-Klicks im Himmel/Schnee, Toast überlappt Menü auf Mobile, große Audio-Dateien (~11,9 MB), fehlendes `og:image`, externe Google Fonts (DSGVO) |
| **Niedrig** | 6 | Weiße Scrollbar im dunklen Modal, Touch-Targets `< 44 px` auf Mobile, fehlende CSP, `3,4 MB` PNG-Export, Geschenk-Reaktion bei Rauch, Vollbild-Button in Webviews |

---

## 1. Funktionalität & Bugs

### Was zuverlässig funktioniert
- **Begrüßung & Personalisierung:** `?von=` / `?name=` übernimmt den Absendernamen sauber (Standard: `Michael`). Der Teilen-Dialog begrenzt Eingaben auf 40 Zeichen, deaktiviert den Kopier-Button bei leerem Feld und gibt klares Toast-Feedback.
- **Kern-Gameplay & Easter Eggs:** Alle 6 Deko-Kategorien, Zykluswechsel bei Girlanden/Lametta/Lichterkette, „Zauberbaum“-Preset, Kerzen/Stern anzünden, Mond-Interaktion (Nordlicht + Schlitten), Baumbrand inkl. Feuerwehr-Weihnachtsmann und Engel-Rettung sowie der Brief im Geschenk funktionierten stabil.
- **Mehrsprachigkeit (i18n):** Wechsel zwischen Auto, Deutsch, Englisch, Spanisch, Französisch und Russisch übersetzt UI, Dialoge, `<title>` und `<html lang>` sofort und fehlerfrei.
- **Export & PWA:** „Foto vom Baum teilen“ exportiert zuverlässig `my-christmas-tree.png`; das PWA-Manifest (`manifest.webmanifest`) und der Service Worker laden fehlerfrei (HTTP 200).

### Gefundene Fehler & Schwachstellen

> [!CAUTION]
> **[HOCH — Datenverlust-Bug] Schütteln / Maus-Wackeln zum Leeren löscht alle bisher entdeckten Geheimnisse**
> - **Beobachtung:** Nach dem Freischalten von `5 / 10` Geheimnissen wurde durch schnelles Hin- und Herwackeln mit der Maus über dem geschmückten Baum Geheimnis 8 („Elfen-Bulldozer“) ausgelöst. Dabei wurde der Baum geleert — gleichzeitig fiel der Geheimnisse-Zähler von **`5 / 10` auf `1 / 10`** zurück. Alle 5 zuvor gefundenen Geheimnisse waren sowohl in der Anzeige als auch in `localStorage` (`weihnachtsbaum-discovered-secrets-v1`) gelöscht.
> - **Ursache (im gebauten Bundle `assets/index-DKB3atzG.js`):** Der Shake-Handler überschreibt das Geheimnisse-Array komplett statt den neuen Eintrag hinzuzufügen (`let u = s ? ['shake-bulldozer'] : [];` und anschließendes Überschreiben von React-State und `localStorage`).
> - **Empfehlung:** Bestehende Einträge per Merge (`Array.from(new Set([...prev, 'shake-bulldozer']))`) erhalten. Falls ein kompletter Fortschritts-Reset gewünscht ist, sollte dieser als eigener Menüpunkt mit Sicherheitsabfrage getrennt werden.

- **[MITTEL — UX] „Baum leeren“-Button (Papierkorb) leert den Baum nicht per Klick**
  - **Beobachtung:** Ein Klick auf den aktiven Papierkorb-Button leert den Baum nicht, sondern blendet nur den Toast *„Schüttle dein Handy oder wackle mit der Maus…“* ein.
  - **Problem:** Ein anklickbarer Papierkorb, der seine Kernaktion verweigert, bricht Nutzererwartungen und sperrt Trackpad-, Tastatur- und Assistive-Tech-Nutzer aus.
  - **Empfehlung:** Schütteln/Wackeln als lustige Zusatzgeste beibehalten, aber per Klick auf den Papierkorb den Baum tatsächlich leeren (z. B. nach kurzer Bestätigung oder Doppelklick).

- **[MITTEL — Gameplay / Hit-Testing] Deko-Werkzeug platziert Schmuck auch bei Klicks in Himmel/Schnee**
  - **Beobachtung:** Wenn ein Deko-Werkzeug (z. B. Geschenke oder Kugeln) aktiv ist, löst ein Klick links im Schnee/Hintergrund trotzdem das Platzieren von Deko aus, statt Hintergrund-Interaktionen sauber abzugrenzen.
  - **Empfehlung:** Hit-Testing so abstimmen, dass Klicks auf interaktive Hintergrundelemente (Mond, Weihnachtsmann, Schnee) oder weit außerhalb der Baum-Silhouette keinen Schmuck platzieren.

- **[NIEDRIG — Edge Cases]**
  - Während der Baum nach dem Brand noch qualmt/verbrannt ist, reagiert das rote Geschenk darunter nicht auf Klicks (ohne Hinweis).
  - Der Vollbild-Button ändert in Browser-Umgebungen ohne Fullscreen-API seinen Status nicht. Mit `document.fullscreenEnabled` ließe sich der Button ausblenden, wenn Vollbild nicht unterstützt wird.

---

## 2. Usability, UI & Responsiveness (Desktop & Mobile `375×812`)

### Stärken
- **Kein horizontaler Overflow** auf Mobile (`375×812`: `scrollWidth === innerWidth`).
- **Saubere Layout-Anpassung:** Die rechte vertikale Deko-Leiste wechselt auf schmalen Bildschirmen automatisch in eine zentrierte horizontale Leiste am unteren Rand.
- **Visuelle Stimmigkeit:** Hohe gestalterische Qualität bei Farben, Beleuchtung und Dialog-Karten.

### Verbesserungsbedarf
- **[MITTEL — Z-Index / Überlappung auf Mobile]**
  - Auf `375×812` verdecken zentrierte Toast-Meldungen am oberen Rand nicht nur den Baumstern, sondern liegen im `z-index` **über dem geöffneten Menü-Drawer** und überlagern dort den ersten Menüpunkt („App mit Freunden teilen“).
  - **Empfehlung:** `z-index` von Menü und Modals über dem der Toasts ansetzen (oder Toasts beim Öffnen des Menüs ausblenden).
- **[NIEDRIG — Touch-Target-Größen auf Mobile]**
  - Die 3 Musik-Buttons messen mobil `38×38 px` (empfohlen laut WCAG / Apple HIG: mindestens `44×44 px`), die Deko-Buttons sind `40×48 px` breit. Etwas mehr Touch-Fläche (z. B. über Padding) verbessert die Treffsicherheit auf kleinen Displays.
- **[NIEDRIG — Scrollbar-Styling im Dark Mode]**
  - Im dunklen „Weihnachtsgeheimnisse“-Modal rendert der Browser eine helle weiße Standard-Scrollbar, die stark aus dem edlen Nachtblau/Gold-Design heraussticht. Mit `scrollbar-color` und `::-webkit-scrollbar` lässt sich das schnell harmonisieren.

---

## 3. Barrierefreiheit (Accessibility / WCAG)

### Stärken
- Gute Semantik für die Steuerelemente (`<main>`, `<nav aria-label>`, `role="group"`, `role="dialog"`, echte `<button>`-Elemente mit aussagekräftigen `aria-label`s und `aria-pressed`).
- Tastaturfokus (`Tab`) erreicht alle Toolbar- und Menü-Elemente mit deutlich sichtbarem goldenen `:focus-visible`-Rahmen; `Escape` schließt Dialoge zuverlässig.
- Im Teilen-Dialog ist das Textfeld korrekt über `<label>` verknüpft.

### Gefundene Barrieren

> [!WARNING]
> **[HOCH — WCAG 1.4.4] Zoom-Sperre im Viewport-Meta-Tag**
> `<meta name="viewport">` enthält `maximum-scale=1.0, user-scalable=no`. Dadurch wird Pinch-to-Zoom auf Smartphones für Nutzer mit Sehbeeinträchtigung blockiert.
> - **Lösung:** `maximum-scale=1.0, user-scalable=no` entfernen und stattdessen per CSS `touch-action: manipulation` (bzw. `touch-action: none` gezielt auf dem `<canvas>`) verwenden. So bleibt ungewolltes Doppel-Tap-Zoomen beim Spielen aus, ohne Zoom global zu verbieten.

- **[HOCH — WCAG 2.1.1] Canvas-Gameplay nicht per Tastatur bedienbar**
  - Das `<canvas>` besitzt kein `tabindex` und keine Tastatursteuerung. Tastaturnutzer können zwar die Werkzeuge auswählen, aber keinen Schmuck platzieren, keine Kerzen/Sterne schalten, kein Geschenk öffnen und den Baum nicht leeren.
  - **Empfehlung:** Mindestens grundlegende Tastatur-Aktionen ergänzen (z. B. `Leertaste`/`Enter` zum Platzieren des gewählten Schmucks, Tastenkürzel für Kerzen/Geschenk, klickbarer „Baum leeren“-Button).
- **[MITTEL — Dokumentstruktur]**
  - Nach Schließen des Start-Modals enthält die Hauptansicht keine Überschrift (`0` Headings). Eine visuell versteckte `<h1>` (`sr-only`) erleichtert Screenreader-Nutzern die Orientierung.

---

## 4. Performance & Ressourcen

### Messwerte (Netzwerk & DOM)

| Ressource | Größe (übertragen / unkomprimiert) | Bewertung |
| :--- | :--- | :--- |
| `index.html` | `852 B` (gzip) | Sehr gut |
| `assets/index-DKB3atzG.js` | `165,9 KB` gzip (`550,7 KB` roh) | Gut (React 19 + gesamte App) |
| `assets/index-BpFm9YPR.css` | `9,6 KB` gzip (`48,2 KB` roh) | Sehr gut |
| Soundeffekte (4 MP3s) | `473 KB` gesamt | Gut |
| Hintergrundmusik (3 MP3s) | **`~11,87 MB` gesamt** (`5,06 MB`, `3,79 MB`, `3,02 MB`) | **Optimierungspotenzial** |
| DOM-Größe (aktive Ansicht) | `107` Knoten | Sehr leichtgewichtig |

### Beobachtungen & Empfehlungen
- **[MITTEL] Große Audio-Dateien (~11,9 MB):** Die Musikdateien werden zwar sinnvoll per HTTP-`206`-Range-Request nachgeladen, dennoch ist ein 5-MB-Track direkt beim Start für mobile Nutzer im Mobilfunknetz recht schwer.
  - **Empfehlung:** Bitrate auf `96–128 kbps` reduzieren (ggf. Mono oder leicht gekürzte, sauber geloopte Stücke) oder zusätzlich komprimierte Formate (Opus/M4A) mit MP3-Fallback anbieten — das spart oft 50–70 % Datenvolumen.
- **[NIEDRIG] Export-Bildgröße (`3,4 MB`):** Das heruntergeladene Baumfoto `my-christmas-tree.png` ist als PNG recht groß. Ein JPEG- oder WebP-Export (z. B. Qualität `0.9`) wäre für WhatsApp/Messenger deutlich kleiner und schneller teilbar.
- **[NIEDRIG] Cache-Header:** GitHub Pages liefert statische Assets standardmäßig mit `cache-control: max-age=600` (10 Min.) aus; durch deinen PWA-Service-Worker ist das bei Wiederbesuchen aber bereits gut abgefedert.

---

## 5. Sicherheit & Datenschutz (inkl. DSGVO)

### Sicherheitsprüfung — Sehr solides Fundament
- **XSS-Schutz bestanden:** Ein Live-Test mit `?von=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E` sowie im Teilen-Eingabefeld zeigte sichere Bereinigung (Steuerzeichen entfernt, auf 40 Zeichen gekürzt) und sauberes Escaping durch React. Im App-Code gibt es kein `dangerouslySetInnerHTML`, `innerHTML`, `eval()` oder `document.write()`.
- **Externe Links abgesichert:** PayPal-Links (`target="_blank"`) verwenden konsequent `rel="noopener noreferrer"`.
- **Kein Tracking & keine Cookies:** Keine Analytics-Skripte, keine Cookies, keine fest einkodierten Secrets/API-Keys. `localStorage` speichert ausschließlich Sprache und Geheimnisse (keine personenbezogenen Daten).
- **HTTPS & HSTS:** Sauber über HTTPS mit `strict-transport-security: max-age=31536952` ausgeliefert.

### Datenschutz & Hardening

> [!IMPORTANT]
> **[MITTEL — DSGVO / Datenschutz] Externe Google Fonts**
> Die App lädt Schriftarten direkt von `fonts.googleapis.com` und `fonts.gstatic.com`. Dabei wird bei jedem Besuch automatisch die IP-Adresse der Nutzer an Google übertragen. Gerade bei einer deutschsprachigen App mit Namensnennung und PayPal-Spendenlink im Menü ist das im deutschen Rechtsraum ein bekanntes DSGVO-Thema.
> - **Lösung:** Schriftarten lokal als `.woff2` mit ins Bundle aufnehmen (z. B. über `@fontsource`). Vorteile: 100 % DSGVO-konform, funktioniert auch komplett offline in der PWA, und spart einen externen Verbindungsaufbau.

- **[NIEDRIG — Security Hardening] Keine Content-Security-Policy (CSP):** Da GitHub Pages keine eigenen HTTP-Response-Header erlaubt, empfiehlt sich ein `<meta http-equiv="Content-Security-Policy">`-Tag in der `index.html` (z. B. `default-src 'self'; img-src 'self' data: blob:; media-src 'self'; style-src 'self' 'unsafe-inline';`). Sobald Google Fonts lokal liegen, wird die CSP besonders streng und sauber.

---

## 6. SEO, Social Sharing & PWA

- **[MITTEL — Fehlendes Social-Media-Vorschaubild (`og:image`)]**
  - Im `<head>` sind zwar `og:title`, `og:description`, `og:type="website"` und `twitter:card="summary_large_image"` gesetzt, aber **`og:image` und `twitter:image` fehlen**.
  - Da die App speziell zum Weiterleiten als persönliche Weihnachtskarte per WhatsApp, Signal, iMessage & Co. gedacht ist, wird der Link aktuell ohne großes Vorschaubild geteilt.
  - **Empfehlung:** Ein stimmungsvolles Vorschaubild (`1200×630 px`) im Repo ablegen und mit absoluter URL (`https://michasyn.github.io/weihnachten/og-image.png`) als `og:image` und `twitter:image` einbinden.
- **[NIEDRIG — Statische OG-Sprache]:** Die Open-Graph-Tags sind statisch auf Deutsch — für reine SPAs normal, aber gut zu wissen beim internationalen Teilen.

---

## 7. Priorisierte Empfehlungen (Quick-Win-Plan)

| Priorität | Maßnahme | Aufwand | Nutzen |
| :---: | :--- | :---: | :--- |
| **1** | **Geheimnisse-Verlust beim Baum-Leeren fixen** (Array mergen statt überschreiben) | Sehr gering | Verhindert frustrierenden Fortschrittsverlust |
| **2** | **`og:image` & `twitter:image` (`1200×630`) ergänzen** | Sehr gering | Deutlich schönere Link-Vorschau beim Teilen per Messenger |
| **3** | **Google Fonts lokal einbinden** (`@fontsource` / lokale `.woff2`) | Gering | DSGVO-sicher, schneller & 100 % offline-fähig |
| **4** | **`user-scalable=no` aus Viewport entfernen** + `touch-action` per CSS | Sehr gering | Behebt große Barrierefreiheits-Hürde |
| **5** | **Papierkorb-Button klickbar machen** (Baum tatsächlich leeren) | Gering | Bessere Usability auf Desktop & für Tastaturnutzer |
| **6** | **Mobile Toast `z-index` unter Menü/Modals setzen** + dunkle Scrollbar stylen | Sehr gering | Poliert den mobilen & visuellen Feinschliff |
| **7** | **MP3-Musik komprimieren** (~11,9 MB → ~3–5 MB) & CSP-Meta-Tag ergänzen | Gering | Schnellere Ladezeit mobil & mehr Sicherheit |
| **8** | **Basis-Tastatursteuerung & `sr-only` `<h1>`** ergänzen | Mittel | Macht das Spiel barrierefreier |
