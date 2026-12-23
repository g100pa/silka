# Siłka (dawniej GREG Gym) — dziennik siłowy na iPhone'a
_Od v2.0 (2026-12-10) aplikacja nazywa się **Siłka**; adres od 2026-12-11: https://g100pa.github.io/silka/ (repozytorium `silka`); folder, klucz danych `greggym.v1`, i pliki kopii zostają „greg-gym” (bezpieczeństwo danych); Skróty od 2.0.6: „Zrzuty ze Stravy i Fitatu”, „Kopia zapasowa” (wybór Grega)._
_Projekt w obszarze `tech` (dziedzina: `health/` — sport) · utworzony 2026-12-08 · status: aktywny_

@STATUS.md
@MEMORY.md

## Brief (z ankiety startowej)
- **Cel:** własna aplikacja na iPhone'a do zapisywania wyników siłowych z dowolnych ćwiczeń — funkcjami w duchu Gravitusa, ale własna nazwa i wygląd (Apple HIG), bez kont, reklam i płatnych funkcji.
- **Dlaczego:** Greg trenuje nieregularnie (grafik zmian) — aplikacja pamięta, co było ostatnio, łapie rekordy i pokazuje postęp mimo chaosu w grafiku.
- **Sukces / definicja ukończenia:** przez 2 tygodnie wszystkie treningi zapisywane tylko w GREG Gym, nic nie ginie, kopia zapasowa ląduje w `data/`.
- **Termin i kamienie milowe:** v1 2026-12-08 (budowa + test na Macu) → publikacja na GitHub Pages i instalacja na iPhonie (Greg) → 2 tygodnie używania → ocena przy przeglądzie.
- **Stan wyjściowy:** start od zera (bez historii do przeniesienia). Greg ma konto GitHub.
- **Ograniczenia:** do 2.6.0 bez Xcode (PWA); 2026-12-19 rozważana natywna Siłka 3.0 (Xcode), Greg zdecydował: zostajemy przy PWA (MEMORY); działa offline; MacBook Air M1 8 GB; zero zależności z internetu (czysty HTML/CSS/JS).
- **Rezultat i forma:** PWA „GREG Gym” — strona dodana do ekranu głównego iPhone'a, zawsze ciemny motyw.
- **Dane wrażliwe:** brak (ciężary, powtórzenia, waga ciała). Dane żyją w telefonie (localStorage), kopie w `data/`.

## Zakres (stan 2.6.0, 2026-12-14)
- Ćwiczenia: ciężar × powtórzenia, masa ciała (z dociążeniem/asystą), czas, dystans, bieg, pływanie; ok. 150 gotowych (po polsku, z jednostronnymi) + własne; sprzęt przypisany do ćwiczenia (talerze, hantle, kettla, szafa).
- Trening: plany A/B/C z „Na dziś” wg regeneracji, rozgrzewka, superserie, „poprzednio”, RIR, progresja z „Wpisz”, timer przerwy, dyktowanie, notatki, ustawienia maszyny.
- Rekordy i cele: puchary, rekordy na powtórzenia, siła ogólna, cele z paskiem i prognozą, rekordy tygodnia, wykresy postępu.
- Ciało: sylwetka 3D z regeneracją partii, pomiary obwodów, waga ciała; jedzenie z Fitatu i bieg ze Stravy (zrzut ekranu → Wklej).
- Historia z kalendarzem (do 2050), kopia zapasowa do `data/`, powiadomienie o nowej wersji, gesty (okno w dół, wstecz od krawędzi, przenoszenie, przesunięcie = usuń).
- Wersje po kolei: `docs/versions.md`. Zasady i decyzje: `MEMORY.md`; pełna historia: `docs/history.md`.
- **Później:** sylwetka wg wymiarów porzucona (2026-12-12); eksport CSV niewybrany.

## Zasady dla Claude w tym projekcie
- Kod w `src/` — bez bibliotek i CDN (offline, bezpieczeństwo). Każda zmiana plików aplikacji → podbij `VERSION` w `src/sw.js` i `src/app.js`, inaczej iPhone nie pobierze nowej wersji. **Gdy numer ma zostać** (Greg: bez dopisków do wersji) — podbij ukryty `BUILD` (w obu plikach); bez zmiany `sw.js` iPhone zostaje na starych plikach.
- Publikację robi Greg na swoim koncie GitHub (wgranie plików z `src/` przez przeglądarkę) — instrukcja `docs/deploy.md`. Claude nie loguje się i nie wypycha kodu.
- Przegląd tygodniowy: przeczytaj najnowszy plik `data/greg-gym-backup-*.json` i podsumuj tydzień (liczba treningów, nowe rekordy, waga ciała) — bez oceniania, krótko. Brak świeżej kopii (>7 dni) → przypomnij.
- Nie jestem trenerem: przy bólu i kontuzjach — lekarz/fizjoterapeuta.
- **Elementy interfejsu nigdy nie zachodzą na siebie** (prośba Grega, 2026-12-08) — dymki, przyciski, sylwetka, paski. Przy każdym teście sprawdź zrzutem na widoku iPhone'a (375×812), także po przybliżeniu sylwetki i z wierszem partii pod modelem.
- Format danych kopii: `docs/data-format.md`.
- **Dokumenty = stan bieżący (2026-12-12, po przeglądzie):** STATUS nadpisuję przy każdej zmianie — jedna lista plików do wgrania (porównana z `curl` strony), historia BUILD-ów tylko w LOG/MEMORY. `docs/guide.md` opisuje, jak aplikacja działa teraz (bez sekcji „Nowe w…”); każdą zmianę zachowania poprawiam w ściądze od razu i wysyłam ją Gregowi.
- Test w przeglądarce Claude: patrz MEMORY (podgląd przez scratchpad). Po teście usuń dane testowe z localStorage podglądu.

## Pliki
- `src/` — aplikacja (index.html, app.css, app.js, exercises.js, body.js, body3d.js, figure.bin (sylwetka od 2.8.0; `body.bin` = stara, nieużywana), profile.js, share.js (obrazki do udostępnienia, 2.7.0), strength.js (porównanie siły, 2.9.0), medal.js (talerze kamieni, 3.0.0), eggs.js (ukryte osiągnięcia, 3.0.0), voice.js, `gear.bin` (obrazy sprzętu 3D; źródło `gear/`, `tools/export_web_gear.sh` → `tools/pack_gear.py`), sw.js, manifest, ikony, `shortcuts/` — Skróty do pobrania, podpisane „dla każdego”; po zmianie skryptu Skrótu podpisz od nowa za zgodą Grega)
- `tools/` — `strength_table.py` (OpenPowerlifting → progi do `strength.js`); `make_backup_shortcut.py`, `make_run_shortcut.py`, `make_food_shortcut.py` (zapas: Zdrowie), `make_screen_shortcut.py` (Skróty jako gotowe pliki; wzorcowe zrzuty Fitatu i Stravy w `tools/fixtures/`); `shot.swift` (zrzuty strony 393×852 @2× do wysłania Gregowi, 2026-12-20); `bp3d_index.py` + `convert_bodyparts3d.py` (v1.7): BodyParts3D (OBJ) → `src/body.bin` (na Macu, ok. 3–4 min, 0,9 GB pamięci, argument siatki 6; potrzebny model w `~/Quarantine/bodyparts3d-2026-12-08/`; próby samej warstwy: `GGCACHE`/`GGFROM`, ok. 15 s)
- Rzeźba sylwetki (natywna): `tools/export_body_pieces.py`, `sculpt_body.swift`, `bake_body_ao.swift`, `body_preview.swift`, źródła `tools/sculpt-src/` → `native/Silka/Resources/figure.bin`
- `native/` — natywna Siłka (Xcode); logika JS kopiowana przez `swift tools/export_native_data.swift`
- `docs/` — `history.md` (pełna historia decyzji), `versions.md` (wersje), `action-plan.md` (co teraz zrobić: publikacja → test → trening, dla Grega), `deploy.md` (publikacja i instalacja), `guide.md` (ściąga na iPhone'a), `backup-shortcut.md` (Skrót kopii), `data-format.md`, `research-app-reviews.md`
- `data/` — kopie zapasowe z iPhone'a
