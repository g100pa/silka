# Status: Siłka (dawniej GREG Gym)
_Ostatnia aktualizacja: 2026-12-23 wieczór (BUILD 25: ruch, rower, schody, „Stratosfera”, dni przy osiągnięciach; czeka na wgranie)_

## Teraz (2026-12-23)
- ✅ **3.0.0 BUILD 19 wgrane przez Grega** (animacja startu; `sw.js` online = 19, `curl` 2026-12-23).
- **BUILD 25 gotowe do wgrania (zastępuje 21–24):** `gear.bin`, `app.css`, `app.js`, `body.js`, `profile.js`, `eggs.js`, `exercises.js`, `voice.js`, na końcu `sw.js`.
  - **Nowe w obu wersjach:** mocniejszy ruch (przyciski wciskają się, jeden zestaw animacji), Rower (typ, rekordy, kamienie), Schody (piętra + czas), ukryte „Stratosfera” (39 km po schodach, razem 22), dni do zdobycia przy każdym osiągnięciu. Niższe progi treningów (800) i objętości (5000 t).
  - **Tylko natywna:** Rower z GPS, talerze wjeżdżają po kolei i dobijają, odliczanie 3-2-1, puchar spada na rekord, mięśnie zapalają się na koniec treningu; tętno na żywo z pasa jest główne, tętno ze Stravy schowane jako zapas.
  - **Sprawdzone:** strona 393×852: 68 ekranów, 0 błędów; symulator: ✓ → przerwa → talerze, koniec przerwy, rekord, podsumowanie, start z planu, Rower z GPS na próbnej trasie, Schody, kamienie, Profil.
  - **Niesprawdzone:** iPhone (wibracje, płynność), „Ogranicz ruch”, Safari, rower ze Zdrowia, ekran blokady po zmianach, zapis tętna ze Stravy (sam wygląd okna obejrzany).
  - **Do sprawdzenia na iPhonie:** po „Rozpocznij” i „Zakończ trening” w symulatorze jest ok. 1 s pauzy, zanim ruszy animacja.
  - **Dlaczego:** sprzęt w jednym pliku, bo po 21 Greg miał „Nie udało się sprawdzić wersji”; GitHub odpowiadał kodem 429 (limit pobrań) także mnie (ok. 13:00). Prawdopodobna przyczyna: 109 plików naraz przy każdej próbie; teraz 19. Nie wiadomo, który BUILD jest online — sprawdzić jednym `curl`, gdy limit puści (bez serii zapytań).
  - **Cały sprzęt na stronie z modeli 3D natywnej** (Greg: „masz zrobić wszystko”): gryf, stojak, hantle (1 i 2), kettle, pas, gumy, szafa, miniatury w siatkach. Stare rysunki usunięte z kodu. Podgląd: `docs/previews/2026-12-23-strona-sprzet-3d.jpg`.
  - Sprawdzone: 375×812 (bez przewijania), dotyk i − / +, komplet plików offline, ruch szafy, pasa i hantli w Safari w symulatorze, 0 błędów. **Niesprawdzone:** prawdziwy iPhone, „Ogranicz ruch”.
  - Natywna: napisy na pasie obrócone, żeby łańcuch ich nie zasłaniał (obejrzane w symulatorze).
- **Natywna „na maksa” (kierunek zatwierdzony przez Grega 2026-12-22):** większość pakietów 1–6 z [planu](docs/native-visual-plan.md) gotowa w symulatorze (tam lista, co zostało). Podgląd `docs/previews/2026-12-22-native-studio.png`. Nowe: sprzęt 3D bieżącej serii u góry treningu, podsumowanie z zapalającymi się mięśniami, rekord na gryfie (palec po wykresie zmienia talerze), srebrne wykresy, sylwetki w Historii, pas partii w Ćwiczeniach, rok w dwóch połowach.
  - ✅ 2026-12-23: płynne wejście „Rozpocznij” → trening, jedna drabinka pisma, talerz dobija i ugina gryf, odjazd kamery z partii, narastająca wibracja przy przytrzymaniu pola kg, zamiana gryf ↔ szafa bez pustej sceny (było 4–8 s).
  - Zostało (drobne): szeroka cyfra 0, spokojny zegar, łamiące się nazwy, listy bez ramek, nieruchomy obrazek sceny po 3 s (bateria).
  - **Do sprawdzenia na iPhonie:** w symulatorze okna sprzętu otwarte w trakcie treningu przez ok. 5 s są bez sprzętu; przyczyna nieustalona (pewnie symulator). Jeśli tak samo jest na iPhonie → jedna wspólna scena 3D zamiast nowej w każdym oknie.
  - Niesprawdzone: iPhone (wibracje, płynność, bateria: scena treningu to ok. 20% procesora w symulatorze), ekran 375×812, „Ogranicz ruch”, przytrzymanie pola kg palcem, cofnięcie z partii gestem od krawędzi, wysokość okien „Cel tygodnia” i „Nazwa planu” po zmianie.
- ✅ **Bieg z GPS w natywnej** (Greg: „tak, tylko w natywnej”; sprawdzony w symulatorze na próbnej trasie): przycisk „Bieg” pod „Rozpocznij”, mapa, dystans, tempo, tętno, pauza także z ekranu blokady, Dynamic Island, pasek na innych kartach; po biegu trasa, czas każdego kilometra, rekordy na 1/5/10 km, półmaratonie i maratonie (najszybszy odcinek, postoje wliczone). Zabicie apki nie gubi biegu. Ten sam bieg ze Stravy się nie dubluje. Kod: `Core/RunTracker.swift`, `Features/RunScreen.swift`.
  - **Niesprawdzone (tylko iPhone):** prawdziwy GPS w ruchu, bateria, działanie bez internetu, wibracje przy kilometrze, bieg w trakcie treningu siłowego (przycisk „Nagraj z GPS”).
- **Waga Bluetooth w natywnej** (Greg potwierdził model, 2026-12-23): na karcie Ciało świeże ważenie otwiera okno z wynikiem → Zapisz; włącznik: Ustawienia → Waga Xiaomi albo „Połącz z wagą” w oknie wagi. Sprawdzone w symulatorze na pakietach z prawdziwej wagi tego modelu (DEBUG `-scale 1 -scaleOn YES`). **Niesprawdzone:** prawdziwa waga i iPhone, zgoda na Bluetooth, funty. Podgląd `docs/previews/2026-12-23-native-waga.png`.
- **Tkanka tłuszczowa w natywnej** (2026-12-23): ekran Waga → zakres z 14 dni, z wagi i z talii, badanie DXA; w oknie wagi przełącznik „Po śnie, na czczo”; wzrost w Profilu. Testy wzorów 16/16, w symulatorze sprawdzone: zapis, brak danych, 3 z 5, wynik, DXA, usuwanie i „Cofnij”. **Niesprawdzone:** prawdziwa waga (czy opór tej wagi pasuje do wzoru), usunięcie badania DXA, zapis wzrostu z klawiatury. Podgląd `docs/previews/2026-12-23-native-tkanka.png`.
  - Greg: wzrost i data urodzenia w Profilu, talia mierzona nad kością biodrową, 5 ważeń po śnie w 14 dni.
- **Następne w natywnej: iPhone kablem** (test listy „niesprawdzone”), potem drobne z planu i „Nagraj z GPS” w treningu siłowym.
- Poprawione w całej natywnej: góra i dół ekranu bez prześwitów, „Porównaj lata” (było puste), pierścień celu „W zasięgu”, ucięte dłonie. Niesprawdzone: iPhone (wibracja ✓, płynność), puchar przy rekordzie, „Ogranicz ruch”.
- **Zadanie na później (Greg, 2026-12-22):** ten sam stan zapisu zawsze na stronie i w natywnej, nawet gdy zapomni — najpierw sprawdzić możliwe drogi i dać mu wybór.
- **Audyt:** 31 pozycji sprawdzonych i odhaczonych; reszta poprawiona w kodzie, ale **nieklikana** ([lista](docs/audit-2026-12-22.md), znak `[ ]`).
- **Niesprawdzone:** −/+ i ✓ na ekranie blokady po ostatnich zmianach; odcień znaku przy starcie natywnej (w symulatorze ekran systemowy jest bardziej zielony niż apka, zmiana pliku nic nie daje → obejrzeć na iPhonie); start natywnej w symulatorze ok. 2,1 s (Release).
- **Następny krok:** Greg wgrywa BUILD 25 i ogląda sprzęt na iPhonie → natywna na iPhone kablem.

## Gdzie jesteśmy
- **Na stronie:** 3.0.0 BUILD 19 albo 21 (niesprawdzone, limit GitHuba).
- **Lokalnie: 3.0.0 BUILD 25** (lista do wgrania wyżej).
- **Niesprawdzone na iPhonie:** wibracje, przechylenie, pas, mikrofon, Zdrowie.
- **GSiłka = natywna Siłka 3.0.0 (Xcode, `native/`)** — dane osobne od strony; treningi zapisywać tylko na stronie, dopóki nie zdecydujemy o przejściu — zakres z ankiety „po bandzie” (MEMORY → Natywna Siłka). Darmowe Apple ID sprawdzone: wszystko wybrane działa.
  - ✅ **N1 szkielet:** projekt (apka + rozszerzenie widżetów, App Group), model = format kopii (7 kopii z `data/` wraca 1:1), magazyn w pliku, 5 kart (systemowe szkło iOS 26), Ćwiczenia (lista + szukanie), Profil: Zrób kopię / Przywróć, szkic Live Activity. Buduje się w symulatorze (iPhone 18 Pro).
  - **Rdzeń wspólny ze stroną:** logika strony (`app.js`, `body.js`, `profile.js`, `voice.js`, `exercises.js`, `share.js`) liczy w apce przez JavaScriptCore (`Silka/Core/SilkaCore.swift`, atrapa przeglądarki `Web/native-stub.js`, dane dla ekranów `Web/native-api.js`). Podpowiedzi, rekordy, ✓, pytania (Zakończ, menu serii) — 1:1 ze stroną. Kopie JS odświeża `swift tools/export_native_data.swift` (po każdej zmianie strony).
  - ✅ **Wszystkie ekrany gotowe w symulatorze:** Trening (tydzień, plany, cele, trening w toku, podsumowanie, kamienie, obrazek), Historia, Ćwiczenia, Ciało (własna sylwetka 3D, Miarka, partia z kadrem na mięsień, waga, obwody, jedzenie), Profil (okresy, kafelki, ciekawostki, lata, rekordy), Ustawienia (kopia, przywracanie, kopia codzienna do folderu). Sprzęt w 3D: talerze stalowe / bumpery, pas, hantel, kettla.
  - **Sylwetka:** `native/Silka/Resources/figure.bin` (własna rzeźba, 256 tys. wierzchołków), silnik Metal `Features/Body{Mesh,Renderer,Stage,Screen}.swift`. Źródła do przebudowy w `tools/sculpt-src/` (kolejność i parametry: nagłówek `tools/sculpt_body.swift`; podgląd na Macu: `tools/body_preview.swift`).
  - Zrzuty: `docs/previews/2026-12-21-native-{cialo,przeglad}.png`.
  - **Test klikany w symulatorze zaliczony 2026-12-22** (lista w LOG). **Nie sprawdzone:** notatka przy serii i treningu, usunięcie celu przesunięciem, obrazek z arkusza udostępniania w natywnej. Na iPhonie — nic (pas, mikrofon, wibracje, prawdziwe Zdrowie).
  - ✅ **2026-12-21 noc (dokończenie, zbudowane i obejrzane w symulatorze):** pasek trwającego treningu z przerwą na każdej karcie, własny pasek nad klawiaturą (−/+, Dalej, ✓), pytanie o trening zostawiony na noc („Zakończ o HH:MM”), sylwetka z pracującymi mięśniami (ekran ćwiczenia, trening, podsumowanie — `Features/MuscleMap.swift`), rok w kratkach w dwóch półroczach. Szafa (`Gear3DStack.swift`, kołek prowadzony palcem) i guma (`Gear3DBand.swift`) w 3D ✅ — rysunki 2D (`GearDrawings.swift`) usunięte z projektu (są w git, commit a62fc3f).
  - **Funkcje iPhone'a (N6):** ekran blokady — następna seria, przerwa odliczana przez system, −/+ powtórzeń, ✓, +30 s, Pomiń (`Shared/RestActivity.swift`, `Core/LiveWorkout.swift`, `SilkaWidgets/WorkoutLiveActivity.swift`): −/+, ✓ i Pomiń kliknięte na zablokowanym symulatorze ✅. Widżety (obejrzane w galerii), Zdrowie (próbny bieg z tętnem i waga wczytane w symulatorze), dyktowanie i tętno (sprawdzone na danych udawanych) — zbudowane. Niesprawdzone: prawdziwy pas i mikrofon, wibracje, przypomnienie, kopia codzienna, uzupełnianie tętna treningu ze Zdrowia.

## Przegląd 2.7.0 (2026-12-20, BUILD 12)
- Automat: 66 ekranów (5 kart, Profil × 4 okresy z wszystkimi kafelkami, Ciekawostki, Porównaj lata, Ustawienia, Rekordy, Waga, Jedzenie, Pomiary, 6 treningów, 16 ćwiczeń, trening w toku, mini-pasek) × 2 rozmiary (375×812, 393×852) — **0 błędów konsoli, 0 nakładań, nic poza ekranem**. Zgłoszenia tylko celowe: kółko i puchar w kalendarzu; mały tytuł u góry z „…” przy długiej nazwie (jak w iOS, pełna nazwa w dużym tytule).
- Kod: składnia OK; usunięte 3 nieużywane fragmenty po przebudowie Profilu (`recordsSection`, `prCount`, `measSection`). Sprawdzone wejścia: Wszystkie rekordy / Siła ogólna (kafelki Siła i Rekordy), pomiary (taśmy na Ciele), nowe pliki w pamięci offline (`sw.js`).
- Wcześniej w tej wersji: 7a przegląd tekstów (BUILD 10), 7b zastój (BUILD 11) — szczegóły w LOG.
- **Później:** natywna apka (Xcode) — decyzja Grega 2026-12-19: po 2.7.0.
- Źródło makiet: `tools/mockup_build.py` + `tools/mockup_cialo_profil_v2.html` / `_v3.html`. Test: serwer `greg-gym` (scratchpad), kopia `/rN/`, dane `seed.js`, automat ekranów `sweep.js` (scratchpad sesji 2026-12-20).

## Następne kroki
0. **Całość zatwierdzona przez Grega (2026-12-21: „działamy ze wszystkim na maksa”, ma być zadowolony największy krytyk) — w tej kolejności:**
   1. ✅ (2026-12-21) Dokończenie: start bez czarnego ekranu (pierwszy start w symulatorze > 5 s), pasek trwającego treningu i przerwy na każdej karcie (dziś tylko Trening), trening zostawiony na noc → pytanie o zakończenie z godziną ostatniej serii (zegar pokazywał 24:16:01), szafa i guma w 3D, sylwetka z pracującymi mięśniami na ekranie ćwiczenia i w podsumowaniu, większe kratki roku.
   2. iPhone: ekran blokady i Dynamic Island z ✓, widżety, wibracje, dyktowanie serii, tętno z pasa, Zdrowie (Fitatu, Strava, waga), kopia codzienna, przypomnienie w dzień wolny.
   2b. **Jeden standard premium (Greg, 2026-12-21):** wspólne karty, przyciski, pierścienie i sprężyny ruchu wdrożone (`UI/Components.swift`, `Motion` w `Theme.swift`). Logo: **C3 — talerz z trzema uchwytami od czoła (wybór Grega 2026-12-21)** w ikonie, podsumowaniu i obrazku (`BrandMark`). Okna formularzy pełne (bez prześwitów), słupki płaskie; przejście Historia → trening nagrane i płynne. Reszta ekranów obejrzana i ujednolicona 2026-12-22; nieobejrzane w ruchu: przejścia Siła i Ustawienia.
   3. Pełny test (lista „Nie sprawdzone”) → iPhone.
   3b. ✅ (2026-12-22) Przegląd ekranów, test klikany, strona 2.8.0.
   4. **Następne: instalacja natywnej na iPhonie Grega (kabel)** i test pasa, mikrofonu, wibracji, Zdrowia.
- **Audyt natywnej** (7 agentów, pełna jakość) — pakiet 3.0 gotowy, można zaczynać; przed iPhonem; start na słowo Grega: [plan](docs/audit-plan.md).
1. Greg: wgrać BUILD 25 (lista na górze); ikony na ekranie nie usuwać (kasuje dane).
2. Greg: test 3.0.0 na iPhonie (ostatnia kopia w `data/`: 2026-12-23).
- Budowa: `xcodebuild -project native/Silka.xcodeproj -scheme Silka -destination 'platform=iOS Simulator,name=iPhone 18 Pro' -derivedDataPath <scratchpad>/silka-dd build`. Ekrany bez klikania (DEBUG): `-tab …`, `-route …`, `-sheet …`, `-per …` (`UI/Desk.swift` → `DebugRoute`). Dane symulatora przywrócone.

## Czeka / poza kolejką
- **Progi platyny i diamentu — do rozmowy z Gregiem** (nie zatwierdził liczb): platyna = 95%, 25 podciągnięć, 52 tyg., 750 treningów, 2000 t, 1000 km; diament = 99%, 30, 104 tyg., 1500, 5000 t, 2000 km (`MS_CUT` w `src/profile.js`). Pytanie: ile Greg biega.
- Kwarantanna `~/Quarantine/openpowerlifting-2026-12-22/` (172 MB) — progi wieku gotowe, do usunięcia za zgodą Grega.
- Dźwięki: 2 rundy odrzucone — potrzebny wzór od Grega albo zgoda na paczkę CC0.
- Kwarantanna `~/Quarantine/bodyparts3d-2026-12-08/` (608 MB) — do usunięcia za zgodą Grega (rzeźba ma źródła w `tools/sculpt-src/`).
- Stare pliki Skrótów w `docs/` (`Bieg do GREG Gym`, `GREG Gym kopia`, `Zrzut do GREG Gym`) — nieużywane; do archiwum za zgodą Grega.
- `src/body.bin` (3,5 MB, stara sylwetka) — do usunięcia za zgodą Grega.
- Skrót „Bieg do GREG Gym” na iPhonie niepotrzebny — Greg może go usunąć.
