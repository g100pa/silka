# Dziennik: Siłka (dawniej GREG Gym)
_Najnowsze na górze. Format: `## RRRR-MM-DD — temat sesji` + 2–5 linii: co zrobiliśmy, co dalej._

## 2026-12-23 (7) — ruch, rower, schody, „Stratosfera” (strona BUILD 25 i natywna)
- Greg: przejścia „premium i tuff”, obie wersje, strona prościej. Jeden zestaw ruchu, przyciski wciskają się, talerze dobijają po kolei, jedna oś czasu po ✓. Nowe: rower z kamieniami, schody, ukryte „Stratosfera”, dni przy każdym osiągnięciu.
- Poprawione przy oglądaniu nagrań klatka po klatce: mięśnie w podsumowaniu świeciły od razu zamiast się zapalać; zdejmowany talerz był ucinany na krawędzi sceny; kamienie przy zakończeniu liczyły się cztery razy zamiast dwóch.
- Raz użyci agenci (4, tylko do czytania: przegląd ruchu). Dane symulatora przywrócone.
- Dalej: Greg wgrywa BUILD 25; natywna na iPhone kablem.

## 2026-12-23 — progi odznaczeń
Szacunek czasu, potem obniżone progi (strona i kopia natywna), BUILD 23. Sprawdzona tylko składnia. Dalej: Greg wgrywa na GitHub.
Później tego dnia: Greg cofnął zmiany w ćwiczeniach; zostały tylko treningi i objętość, BUILD 24.

## 2026-12-23 (6) — natywna: wiarygodniejsza tkanka tłuszczowa
- Greg: „żeby był pomiar wiarygodniejszy”, „robimy tak, żeby było najlepiej”. Zakres z wielu ważeń po śnie + wzór z talii + opcjonalne DXA (szczegóły w MEMORY). Opór przeniesiony z listy wagi do osobnego dziennika, żeby zwykłe ważenie wieczorem ani kopia ze strony go nie kasowały.
- Poprawione w trakcie: po DXA wiersze „Z wagi” i „Z talii” pokazywały liczby sprzed kalibracji. Dane symulatora przywrócone.
- Dalej: próba z prawdziwą wagą na iPhonie.

## 2026-12-23 (5) — natywna: pomiar z wagi Xiaomi przez Bluetooth
- Nowe `Core/BodyScale.swift`, wiersz stanu w oknie „Waga ciała”, włącznik w Ustawieniach; opis zgody na Bluetooth obejmuje wagę. Test w symulatorze: ważenie → okno → zapis (78,0 kg, opór 523 Ω), to samo ważenie nie wyskakuje drugi raz; dane symulatora przywrócone.
- Dalej: próba z prawdziwą wagą przy instalacji na iPhonie kablem.

## 2026-12-23 (4) — BUILD 22: obrazy sprzętu w jednym pliku
- Greg: „Nie udało się sprawdzić wersji” → GitHub 429 (za dużo zapytań). 91 obrazów spakowane w `gear.bin` (`tools/pack_gear.py`), aktualizacja pobiera 19 plików zamiast 109; przy limicie apka pisze „Strona chwilowo zajęta”.
- Dalej: Greg wgrywa 4 pliki, odczekuje i sprawdza wersję.

## 2026-12-23 (3) — strona: cały sprzęt w jakości 3D (BUILD 21)
- Hantle, kettle, pas, gumy, szafa i miniatury z modeli natywnej; stare rysunki usunięte. Kołek szafy wychodzi, przejeżdża i wchodzi, potem unoszą się sztabki; pas się buja.
- Poprawione po drodze: łańcuch zasłaniał liczby (strona i natywna), szafa przesunięta w prawo, brak sąsiednich sztabek przy dalekim skoku, okno hantli nie mieściło się na ekranie.
- Dalej: Greg wgrywa i ogląda na iPhonie.

## 2026-12-23 (2) — strona: gryf z talerzami w jakości 3D (BUILD 20)
- Greg: „dlaczego sprzęt jest dalej starej jakości” → przyczyna: na stronie były rysunki, 3D tylko w natywnej. Teraz strona składa gryf z obrazów modeli 3D (talerz wjeżdża po tulei, dobija, gryf się ugina, cienie, kadr dojeżdża).
- Przy okazji w natywnej: pręt, kołnierz i nakładki zacisku miały ściany „na lewą stronę” (widać było wnętrze) — odwrócone.
- Dalej: Greg ocenia; potem hantel, kettla, pas, guma, szafa.

## 2026-12-23 — strona: animacja startu pod nowe logo (BUILD 19)
- Greg wgrał 3.0.0 BUILD 18, działa. Uwaga: animacja logo nie pasuje do nowego znaku. Przyczyna: na stronie została stara (rysowany pierścień), a obrót o jeden uchwyt z ankiety 2026-12-22 był tylko w natywnej.
- Teraz strona = natywna: cały talerz od razu, obrót 120° w 0,4 s, zniknięcie 0,16 s, bez napisu „Siłka”. Rdzeń natywnej odświeżony. Nowa kopia danych w `data/` (2026-12-23). Dalej: Greg wgrywa 4 pliki.

## 2026-12-23 — natywna: wejście w trening, drabinka pisma, ciężar talerza, kamera
- Zrobione 5 pozycji planu wyglądu (lista w `docs/native-visual-plan.md`). Kod: `Step` w `Theme.swift`, `Arrive` w `ActiveWorkoutView`, `flex`/`hit`/`kick` w `Gear3D`, `leave` w `BodyStage`, `ZoomSource` na sylwetce w `BodyScreen`, `hold` w `Haptics`.
- Znalezione przy teście i naprawione: po ostatniej serii scena była pusta 4–8 s przy zmianie gryf → szafa (dwie sceny 3D naraz) → stara znika przed nową, 3/3 próby od razu. Nierozwiązane: okno sprzętu w trakcie treningu puste ok. 5 s w symulatorze (próba kolejkowania scen nie pomogła, cofnięta).
- Klikane w symulatorze: start, przerwa, zamiana sprzętu, koniec, podsumowanie, partia i powrót. Dane symulatora przywrócone. Dalej: iPhone kablem.

## 2026-12-22 (10) — strona BUILD 18: wygląd z natywnej
- Przeniesione: srebrne wykresy, rok w dwóch połowach, sylwetki w Historii (`Body3D.thumb`, `btFill`), pas partii, wiersz biegu, limonkowe mięśnie treningu (też natywna). Naprawione: tytuł kalendarza przycięty przy przewijaniu (błąd z 3.0.0), przełącznik miar biegu, domyślna miara z jednym wynikiem.
- Test: 64 ekrany × 375 i 393, 0 błędów. Pliki porównane z `curl`: do wgrania 17. Dalej: Greg wgrywa; natywna — reszta planu wyglądu.

## 2026-12-22 (9) — natywna: bieg z GPS i rekordy na dystansach
- Śledzenie, ekran biegu, ekran blokady, podsumowanie z trasą, szczegóły z mapą. Rekordy biegu: najszybszy odcinek 1/5/10 km, półmaraton, maraton; samo tempo przestało być pucharem. Wspólny rdzeń: `app.js` (także strona).
- Testy: liczby trasy (pauza, stanie, skok GPS), 9 sprawdzeń rekordów i dubli ze Stravy, próbny bieg w symulatorze z zabiciem apki w trakcie. Znalezione i naprawione: trasa ginęła przy zapisie treningu, skok GPS po postoju liczył się jako bieg, pusta karta „Porównanie”. Dane symulatora przywrócone. Dalej: strona.

## 2026-12-22 (8) — natywna: nowy wygląd na pozostałych ekranach
- Po „rób resztę w tym stylu na maksa”: scena sprzętu w treningu, podsumowanie i szczegóły z sylwetką, rekord na gryfie z żywym wykresem, srebrne wykresy, Historia z sylwetkami, pas partii, Profil z rokiem w dwóch połowach, okna z jednym limonkowym przyciskiem.
- Znalezione i naprawione przy oglądaniu: ucięte pierwsze litery wierszy (przejście zoom), powtórzona liczba nad wykresem, talerz ucięty krawędzią sceny. Nagrane w ruchu: wykres, podjazd kamery, zapalanie mięśni. Dane symulatora przywrócone. Dalej: decyzja o biegu z GPS, potem iPhone.

## 2026-12-22 (7) — natywna: pilot nowego wyglądu
- 3 krytyków + weryfikacja (ok. 1,1 mln tokenów; pierwsza próba padła na limicie) → `docs/native-visual-plan.md`. Karta Trening z żywą sylwetką i wyborem dnia, nowe ✓, wspólne wygaszenie góry i dołu.
- Naprawione: „Porównaj lata” (funkcja `nativeYears` wypadła w 7cd1e13). Przewijanie, obrót, wybór dnia, start i ✓ kliknięte w symulatorze; dane symulatora przywrócone. Dalej: decyzja Grega o kierunku.

## 2026-12-22 (6) — naprawy po audycie przeklikane, 3.0.0 gotowe do wgrania
- Strona i natywna: sprawdzone naprawy krytyczne (wpisywanie serii, edycja w trakcie treningu, kopie, uszkodzony i nieczytelny plik, brak zapisu) — 31 pozycji odhaczonych w audycie.
- **Znalezione przy teście i naprawione:** ekran kamieni ważył 4,3 MB (grawery wpisane w stronę → adresy blob, 11 KB); nagłówek tabeli przy RIR się stykał (strona) i łamał (natywna); pasek „nie da się zapisać” zasłaniał tytuł i „Zakończ” (natywna); „Anuluj” w edycji treningu gubiło zmiany bez pytania (natywna).
- Automat: 64 ekrany × 2 rozmiary, 0 błędów. Dane symulatora przywrócone. Dalej: Greg wgrywa, potem natywna na iPhone.

## 2026-12-22 (5) — audyt, naprawy i wygląd premium
- Audyt (103 pozycje), poprawki w kodzie, ankiety z obrazkami „teraz / propozycja”, usunięcia zatwierdzone przez Grega, 21 grawerów, dziedziny „Dieta” i „Najdłuższy bieg”; strona dostała wygląd natywnej.
- Uwagi Grega na żywo: prześwitujący pasek kart, stare ikony, pasek bez podpisów, tytuły natywnej wyżej — zrobione.
- Zużycie agentów: ok. 5 mln tokenów (audyt 2,2, naprawy 1,9, krytycy 0,7, grawer 0,2). Dalej: przeklikać naprawy krytyczne, potem wgranie.

## 2026-12-22 (4) — 3.0.0: kamienie, ukryte osiągnięcia, animacja logo, haptyka
- Strona i natywna: kamienie jako talerze (brąz → diament, komplet), 21 ukrytych osiągnięć, potwierdzanie wyników, profil z urodzinami i tortem, krój, animacja startu; natywna: haptyka. Kilka rund uwag Grega do platyny i diamentu.
- Złapany błąd: po wpisaniu daty urodzenia strona przy następnym otwarciu pokazywała puste dane (naprawione, nigdy nie było na stronie).
- Dalej: Greg wgrywa 15 plików; rozmowa o progach platyny; audyt natywnej (`ultracode audyt Siłki`), potem iPhone kablem.

## 2026-12-22 — plan audytu natywnej
- Greg: „nie oszczędzamy na jakości” → 7 agentów, bez sufitu. Plan w `docs/audit-plan.md`; dalej: pakiet 3.0, potem audyt na słowo Grega.

## 2026-12-22 (3) — 2.9.0: porównanie siły
- Pomysł Grega (% silniejszy od innych + proporcje, krotność masy ciała, „do siebie z przeszłości”). Strona i natywna, wspólny `strength.js`; baza OpenPowerlifting pobrana za zgodą (4,1 mln startów).
- Test: liczby sprawdzone ręcznie i na skrajnych wagach, 63 ekrany × 2 rozmiary, 0 błędów; natywna w symulatorze: karta, Rekordy, zapis płci ✅, dane symulatora przywrócone. Niesprawdzone: odtworzenie `sex` z kopii klikane, prawdziwy iPhone.
- Dalej: Greg wgrywa 2.9.0; nowe kamienie milowe po jego zgodzie.

## 2026-12-22 (2) — przegląd, pełny test i strona 2.8
- Natywna: widżety i pierścień bez gradientów, ten sam kolor kafelka i jego ekranu, kafelek Siła → własny ekran, pytania o zgodę na środku ekranu (dymek iOS 26 wskazywał pustą kartę), czerwony kosz, kopia pokazuje nazwę folderu.
- Sprawdzone w symulatorze: kopia do folderu (1:1, 263 treningi), usuwanie treningu, trening zostawiony na noc, wszystkie okna sprzętu, dyktowanie, tętno na danych udawanych.
- **Naprawione błędy z testu:** duży przedmiot 3D (kettla, talerze) nie pojawiał się w 9 na 14 otwarć (19 miniatur naraz przygotowywało te same faktury) → jedno wspólne przygotowanie, 12/12; „Cofnij” przerobione na przywracanie stanu sprzed zmiany; komunikat zasłaniał mikrofon → na dole nad paskiem kart; okno pasa prześwitywało; „Wpisz” znika po ukończeniu ćwiczenia.
- Sylwetka: granice partii gładkie (siatka cięta wzdłuż linii, bez kanciastego wcięcia na udzie) — apka i strona.
- Test klikany zaliczony: obrót, szczypanie, stuknięcie w partię, edycja treningu, waga, cel, pomiar, własne ćwiczenie, usuwanie i Cofnij (pomiar, seria), +30 s, kettla, stanowisko, przywracanie kopii, przypomnienie (przyszło), odczyt zrzutu Fitatu (na Macu tym samym modułem). Zostaje na iPhone: pas, mikrofon, wibracje.
- Strona: sylwetka przepisana na nowy silnik i nowy model (`src/figure.bin`, `tools/pack_figure.py`) — działa lokalnie.
- **Strona 2.8.0 BUILD 14 gotowa lokalnie:** logo C3, płaskie kolory, sprzęt od nowa, mięśnie na sylwetce, pytanie o zostawiony trening. Test: 63 ekrany × 2 rozmiary, 0 błędów; zakończenie/kontynuacja/odrzucenie, Stalowe/Bumpery, zdejmowanie talerzy, praca offline, obrazek ✅.
- Natywna, dokończone: notatka przy ćwiczeniu, jedzenie (zapis, usunięcie, Cofnij), plan (usunięcie, Cofnij, Start), okna talerzy, szafy, pasa i gumy. Dane symulatora przywrócone.
- Dalej: Greg wgrywa 2.8.0 (lista w STATUS); instalacja natywnej na iPhonie kablem.

## 2026-12-22 — logo C3 i czyste okna
- Logo C3 (wybór Grega) w ikonie, podsumowaniu, obrazku. Okna formularzy bez prześwitów, wykresy słupkowe płaskie. Dyktowanie zajmuje następną serię (sprawdzone).
- Dalej: pełny test (lista w STATUS), potem instalacja na iPhonie Grega kablem.

## 2026-12-21 (noc) — funkcje iPhone'a i standard premium
- Zbudowane: ekran blokady i Dynamic Island, widżety, wibracje, pas tętna, Zdrowie, dyktowanie, przypomnienie. Import ze Zdrowia sprawdzony w symulatorze (bieg z tętnem, waga).
- Puchar, monety i logo 3D odrzucone przez Grega; wygląd uproszczony. Dalej: wybór logo, reszta ekranów, pełny test, iPhone.

## 2026-12-21 (5) — natywna Siłka: wszystkie ekrany + własna sylwetka 3D
- Wszystkie karty natywnie (Historia, Ćwiczenia, Ciało, Profil, Ustawienia, formularze, plany, partia, waga, obwody, jedzenie, rekordy, porównanie lat, ciekawostki).
- Greg: „nie cringe'owo, tylko profesjonalnie”, „zrób własną sylwetkę, dopieszczoną”, potem „postarałbyś się bardziej z sylwetką” → druga wersja rzeźby: każdy mięsień osobną bryłą (`tools/export_body_pieces.py` → `tools/sculpt_body.swift` → `tools/bake_body_ao.swift` → `figure.bin`), brzuch wzorem, równe granice partii; na ekranie partii kadr na mięsień (`GroupHero`).
- Przegląd zrzutów: nagłówki jak w iOS 26, promień kart 20, krawędzie wykresów, skala kalorii, ciekawostki w jednej karcie, spokojniejsze kolory w treningu, „Rozgrzewka” w jednej linii, „Zapisz” nieaktywne przy pustym celu i pomiarze.
- Sprawdzone palcem w symulatorze: start planu, przytrzymanie KG → talerze (Stalowe / Bumpery, +2,5), Gotowe, ✓ z rekordem i przerwą.
- Dalej: propozycja całości dla Grega (STATUS → Następne kroki), po jego „tak” — dokończenie.

## 2026-12-21 (3) — natywna Siłka: nowa zasada wyglądu
- Greg: „mając Xcode dalej ograniczamy się do możliwości strony” — słusznie (kopiowałem układ i rysunki 2D). Ankieta: liczenie wspólne (JS), wygląd i ruch od nowa natywnie; pierwszy pokaz: sprzęt w 3D (RealityKit).
- Zbudowane: `Gear3D.swift` — talerze na gryfie w 3D (RealityKit), podpięte w oknie talerzy; po własnym przeglądzie zrzutów: jaśniejsze studio (chrom był czarny), zacisk z ramionami na krzyż w dół, dłuższy gryf. Test w symulatorze: dokładanie, zdejmowanie stuknięciem, powrót po obrocie ✅.
- Greg: bumpery tylko do martwego ciągu, przy wyciskaniu żeliwne „w tej kolorystyce” → kalibrowane talerze stalowe (wymiary wg Eleiko IPF), przełącznik Stalowe / Bumpery pamiętany dla ćwiczenia, ikony siatki zgodne; kadr zawsze z całą tuleją, światło od strony widza. Test w oknie (przysiad → Stalowe, przełączenie ✅).
- Dalej: szybszy start sceny, pas, hantel, kettla w 3D.

## 2026-12-21 (4) — natywna Siłka: cały sprzęt w 3D
- Hantel i kettla przebudowane (kula płynnie przechodzi w rączkę, stalowa rączka zawodniczej, gumowe głowice o miękkich krawędziach), nowe studio HDR, pas z łańcuchem z ogniw i wahadłem, miniatury w siatkach z tych samych modeli.
- Greg: napisy na talerzach za małe → większe, po łuku; „zmieniłbym czcionkę” → 4 wersje na talerzach, wybrał C (wąska techniczna).
- Przegląd własny: ściany głowic na odwrót, prostokąt wokół nadruku, prześwietlenie, studio obrócone o 180°, uchwyt zacisku w gumie, zgubiona liczba na 0,5 kg — poprawione.
- Dalej: okna pasa/kettli/hantla w treningu, szafa i guma w 3D.

## 2026-12-21 — natywna Siłka: okna sprzętu (talerze, szafa, hantel, kettla, pas, guma)
- `native-api.js`: `nativeSheet`/`nativeGear`/`nativeSheetAct`/`nativeGearOpen` (logika okien strony), `textW` przez Swift `__textW`; `SheetBridge.swift`, `GearSheet.swift`, `GearDrawings.swift` (Canvas z fakturami gumy, żeliwa, stali, radełka). Zdjęcia stanowisk w App Group `photos/` (nie w kopii), `NSCameraUsageDescription`.
- Test w symulatorze: przytrzymanie KG i menu serii otwierają okno; stojak dokłada, stuknięcie talerza zdejmuje, Gotowe zamyka; szafa, pas, guma (−20 kg), kettla, hantel ✅. Poprawki po uwagach Grega: „2,5 jest zamknięte” = brak otworu → otwór z gryfem w każdym talerzu, mniejszy napis obok (najpierw źle zrozumiałem i rozsunąłem talerze — „brzydko”, cofnięte); „gryf słaby” → nowy gryf (chrom, radełko, kołnierz, tuleja, pogrubiony).
- Test logiki bez symulatora: `<scratchpad>/jsc/t <Web> skrypt.js` (Swift + JavaScriptCore, wszystkie pliki JS apki).
- Dalej: stanowisko i notatki w symulatorze, Live Activity z ✓.

## 2026-12-21 (2) — natywna Siłka: przegląd grafiki okien sprzętu + strona BUILD 13
- Greg: „masz być swoim największym krytykiem” → poprawione po kolei na zbliżeniach: zacisk (najpierw zawodniczy — „dramatycznie”, potem sprężynowy z ankiety), talerze (faza gumy, wkładka ze śrubami, toczona stal), pas (Greg: łańcuch z góry przez otwór i z powrotem do góry), guma (drążek był niemożliwy fizycznie — „komicznie” → leży płasko, bez szwów na łukach), hantel (Greg wskazał styk uchwytu: przecięta linia → podkładka, tuleja i uchwyt w dokładnej perspektywie), kettla (rogi, odblask, krawędź światła po złej stronie), siatki (kettle obcięte do ośmiokątów — błąd pola).
- Ankieta: talerze zawsze od najcięższego; zacisk sprężynowy. Greg: guma = odciążenie albo dociążenie zależnie od ćwiczenia → strona 2.7.0 BUILD 13 (`plSort`, `bandAssist`, pole serii `bd`), test JSC ✅ (25,5,2,5,10 → 25,10,5,2,5; pompki +20 „Dociążenie”, podciąganie −20 „Odciążenie”).
- Greg: uchwyty zacisku w dół i ładniejsze → ramiona stycznie z dołu sprężyny, krzyż pod tuleją, uchwyty z tulejką, prążkami i połyskiem (zrzut `docs/previews/2026-12-21-native-zacisk-zblizenie.png`).
- Greg: zacisk „dostawiony do ciężaru”, ma wyglądać na zaciśnięty → sprężyna przy czole ostatniego talerza, zwoje ciasno (r = tuleja + pół drutu), cień docisku; `nativeFanGeo` bez miejsca na zacisk z prawej (rysunek większy).
- Test lżejszych ciężarów (Greg): pusty gryf, 1 × 20, 1 × 1,25, 10 + 0,25 — bez nakładania; przy 0,5 i 0,25 na końcu napis bardzo mały (talerz mały, środek zajmuje zacisk). Dane testowe przysiadu (seria 3) zmienione na 40,5 kg.
- Dalej: Greg wgrywa `app.js` + `sw.js`; natywna: stanowisko i notatki, Live Activity; wygląd talerzy przenieść na stronę przy następnej wersji.

## 2026-12-20 — natywna Siłka: rozpoznanie okien treningu
- Przeczytane okna strony (sprzęt: talerze, hantle, szafa, kettla, pas, guma; stanowisko ze zdjęciem; notatki) + zrzuty jako wzór. Plan budowy w STATUS (krok 1). Kod jeszcze niepisany — przerwane limitem użycia.

## 2026-12-20 — natywna Siłka: podsumowanie po Zakończ
- `nativeSummary` + kamienie liczone w `nativeAskRun` (msSnapshot/msNew jak `finish()` na stronie); arkusz `SummarySheet` wisi nad kartą Trening (`store.finished`): pierścień marki rysuje się, sztanga, cel tygodnia, kafelki, jedzenie, cele, rekordy, Gotowe, Zrób kopię; kamienie kartą nad podsumowaniem (stuknięcie = następny), iskry po nich; „Ogranicz ruch” = przenikanie.
- Test skryptem JSC i w symulatorze (przejęty za zgodą Grega): Zakończ → złoty kamień „200 kg · przysiad” → podsumowanie (cel tygodnia, 4400 kg, jedzenie, rekord „było 135 kg”) → Gotowe → ekran tygodnia. Zrzuty wysłane.
- Błąd znaleziony testem: „Zakończ” nic nie robił — strona sprawdza `S.active === w`, a zegar ekranu co sekundę wgrywał świeżą kopię. Poprawka: `__askActive` (obiekt z chwili pytania). Dotyczy wszystkich pytań strony.
- Udostępnij jako obrazek: `share.js` dołączony do rdzenia (eksport + SilkaCore), `nativeShareWorkout` → `ShareWorkoutCard` (SwiftUI, 1080×1350, układ i kolory z płótna strony) → PNG do arkusza udostępniania. Test: arkusz działa (w symulatorze ~3 s), obrazek wysłany. „Zakończ” 3/3 przy poprawnym stuknięciu (nieudane próby = stuknięcie w trakcie startu apki).
- Dalej: okna strony (stanowisko, sprzęt/talerze, notatki), notatka treningu, Live Activity z ✓.

## 2026-12-20 — natywna Siłka: ankieta „po bandzie”, szkielet N1
- Darmowe Apple ID (tabela Apple): App Groups, HealthKit, tryby w tle ✅; Siri ❌ (zastępują App Intents), push ❌ (niepotrzebny).
- Ankieta: tętno z pasa, kopia sama, dyktowanie, wibracje, Zdrowie (Fitatu/Strava/waga), ekran blokady z ✓, widżety, przypomnienie; bez Siri i zapisu do Zdrowia.
- N1: `native/Silka.xcodeproj` (apka + widżety), model z zachowaniem nieznanych pól, test 7 kopii 1:1, 5 kart, Ćwiczenia, kopie w Profilu.
- Rdzeń: cała logika strony działa w JavaScriptCore (~40 ms start, 9 ms ekran treningu) → apka liczy identycznie jak strona; rysowanie strony wyłączone, pytania `ask()` → okna iOS.
- N2: ekran tygodnia + trening w toku w symulatorze (iPhone 18 Pro); ✓ uzupełnia serię z „Poprzednio” i włącza przerwę. Zrzuty `docs/previews/2026-12-20-native-trening-*.png`. Dane testowe: `seed.js` → kopia → `silka.json` w kontenerze grupy.

## 2026-12-20 — 2.7.0 online, start natywnej
- Wgranie: najpierw brakowało `index.html` i `body.js` (stara strona + nowy `sw.js` = zepsuty Profil) → Greg dograł; `curl`: wszystko zgodne.
- Ankieta natywnej Siłki: wszystko naraz, rozwijamy obie, Live Activity + Zdrowie + widżety + Siri, 3D natywnie (MEMORY). Dalej: nowy czat.

## 2026-12-20 — 2.7.0: przegląd całości i przygotowanie do wgrania
- Automat 66 ekranów × 2 rozmiary: 0 błędów, 0 nakładań (tylko celowe: kalendarz, „…” w małym tytule). Usunięte 3 nieużywane funkcje po przebudowie Profilu → BUILD 12, test ponownie OK.
- Porównanie ze stroną (`curl`): do wgrania 8 plików (w tym nowe `profile.js`, `share.js`). Ściąga przepisana na 2.7.0 (Ciało, Miarka, Profil, kopie w telefonie, obrazki, kropka, zdjęcie stanowiska), `deploy.md`, `versions.md`.
- Dalej: Greg wgrywa → sprawdzam stronę → natywna apka.

## 2026-12-20 — 2.7.0: etap 7a przegląd tekstów
- BUILD 10: ~490 napisów przejrzanych skryptem; ujednolicone „Maks.”, „Brak wyników”, „＋ Dodaj cel”, „Powtórz trening”, „ekran początkowy”; poprawione „Najcięższy ciężar” → „Największy ciężar”, komunikat błędu → Profil → Ustawienia, 2 opisy kamieni/passy. Ściąga: 3 etykiety. Dalej 7b zastój.
- BUILD 11 (7b, ankieta: 3 tygodnie bez poprawy, podpowiedź + znak): `stallOf` — rekord ≥21 dni temu i od niego ≥2 treningi; w treningu 10% lżej, więcej powtórzeń; znak „Zastój · N tyg.” przy Postęp. Test r31 OK, ściąga uzupełniona. Dalej: przegląd całości 2.7.0.

## 2026-12-20 — 2.7.0: etapy 6c–6e (przewijanie, start)
- BUILD 7: duży tytuł zwija się z osi przewijania CSS (Safari 26+, płynniej, bez JS w każdej klatce); starszy iOS — stary kod. Test (kopia `r22`): krzywa jak wcześniej, 0 błędów.
- 6d ekran startowy pominięty (Greg: przy starcie czarny ekran; działałby dopiero po ponownym dodaniu ikony).
- BUILD 8 (6e): pomiar startu → sylwetka 3D po pokazaniu ekranu, model w osobnym wątku; ekran ~0,1 s zamiast 0,4–0,7 s. Złapany i poprawiony błąd pętli odroczenia (sylwetka się nie wczytywała).
- BUILD 9 (6f): zdjęcie ustawień stanowiska (w telefonie, nie w kopii do plików); test r29 OK. Etap 6 zamknięty. Dalej 7a przegląd tekstów, 7b zastój.

## 2026-12-20 — 2.7.0: ton opisów
- Greg: opisy „na śmieszno” (Boeingi) nie mogą być. `profile.js`: zamiast porównań — średnia objętość na trening, % treningów przed 12:00, liczba biegów i średni dystans; „Najczęstsze/Najczęstszy”, „objętość” zamiast „tonażu” (jak w reszcie apki). BUILD 2. Test na danych: OK.
- Analiza, co jeszcze da się zrobić na stronie przed natywną → ankieta.
- Ankieta: przegląd tekstów, zastój, podsumowanie miesiąca (bez dostępności). Greg chciał zobaczyć Ciało przed dalszą budową → zrzuty Regeneracja i Miarka (`docs/previews/2026-12-20-cialo-*.png`, nowe narzędzie `tools/shot.swift`), wysłane. Greg: „miałeś pokazać z połyskiem; robimy wszystko”.
- Etap 4 sylwetka (BUILD 3): światło studyjne, połysk Tytan, obwódka, cień pod stopami, 3×, zatrzask obrotu co 45°, tyk na Przód/Bok/Tył. Zrzuty przód / ¾ / Miarka wysłane. Dalej etap 5.
- Etap 5 (BUILD 4): kamień milowy po treningu + złota obwódka rekordowego okresu; poprawione nakładanie napisu na wykres (napis w nagłówek). Zrzuty wysłane.
- BUILD 5: kafelek rośnie w ekran (karty Profilu, Waga, Jedzenie), animowane ikony kart. Test w podglądzie: OK, 0 błędów. Dalej etap 6.
- BUILD 6: kropka na ikonie, codzienna kopia w telefonie (7 dni) + przywracanie, obrazki do udostępnienia (`src/share.js`: trening, podsumowanie okresu — wysłane). Dalej: przewijanie CSS, ekran startowy, szybszy start, zdjęcie stanowiska, przegląd tekstów, zastój (nowy czat).

## 2026-12-19 — funkcje iPhone'a dla strony
- Sprawdzone (WebKit, kod): co PWA na iOS może, a Siłka nie używa. Greg wybrał: przewijanie Safari 26, kropka na ikonie, karta treningu jako obrazek → etap 6 budowy 2.7.0. Sygnał przy blokadzie niepotrzebny.
- Runda 2 (przegląd kodu): + ekran startowy, szybszy start, codzienna kopia w IndexedDB, zdjęcie ustawień stanowiska.

## 2026-12-19 — budowa 2.7.0: etapy 1–3 (Ciało, Profil, szkło i ruch)
- Ankieta ulepszeń: 23 z 24 pomysłów (bez połysku od przechylenia). Lokalnie VERSION 2.7.0, nowy plik `src/profile.js`.
- Ciało: jedna karta, taśmy 3D z przekroju modelu, waga z trendem, jedzenie z limitami Fitatu. Profil: okresy + lata, kamienie milowe, karty statystyk, ciekawostki, Ustawienia pod zębatką.
- Szkło i ruch: pływająca kapsuła kart, mini-pasek treningu, zwijany tytuł, poświata pod palcem, okno łapane w trakcie wjazdu (poprawiony błąd: stuknięcie zamykało okno). Test 375×812 i 393×852: 0 nakładań, 0 błędów.
- `.claude/launch.json`: serwer `greg-gym` (port 8771) podaje cały scratchpad (kopie `/rN/`).
- Greg: przegląd „kiczu” → wyrzucone pulsowanie partii, obrót przy wejściu, złoty błysk (MEMORY); serce przy tętnie bije w rytmie średniego tętna.
- Dalej: etap 4 sylwetka jak z gry → 5 kamień milowy po treningu, złoty tydzień, kafelek w ekran → przegląd → dokumenty i lista plików do wgrania.

## 2026-12-19 — przebudowa Ciała i Profilu: propozycje
- Greg (3 zrzuty): Profil jako rozbudowane statystyki roczne, pomiary/waga/Fitatu do Ciała pod ikoną miarki, bez „Rozpocznij trening” i „Dzień A” w Ciele. Makiety 3 + 3 w `docs/previews/2026-12-19-cialo-profil-propozycje.html`, sprawdzone na 393×852, wysłane.
- W `data/` nowa kopia `greg-gym-backup-2026-12-19.json` (Greg, poza rozmową): 1 trening, 1 waga, 1 plan.
- Ankieta: Greg łączy A+B (Ciało) i A+B+C (Profil). Wersja 2 (`docs/previews/2026-12-19-cialo-profil-v2.html`): taśmy krawieckie w miejscach zmierzonych na sylwetce, kolorowe makro, waga z trendem; Profil z Tydzień/Miesiąc/Rok/Wszystko i ‹ ›. Sprawdzone 393×852, bez nakładania.
- Greg: „pokaż 3 wersje z moich uwag” → `docs/previews/2026-12-19-cialo-profil-3-wersje.html` (3 × Ciało, 3 × Profil), sprawdzone 393×852. Potem Greg: kolory jedzenia jak w Fitatu + czerwony po przekroczeniu → poprawione we wszystkich wersjach (4 paski: kcal, B, T, W).
- Animacja kamienia: po zakończeniu treningu, karta z iskrami (ankieta). Wybór: Ciało 2 + przełącznik ikonkami z 1, Profil 2 (Partie po polsku) → makieta do budowy.
- Greg: „czy nie lepiej w programie jak Dom?” → porównanie PWA vs natywnie; wybór: **natywnie, darmowe konto** (7 dni). 2.7.0 w PWA wstrzymana.
- Po rozmowie o udostępnianiu (darmowe konto = tylko moje urządzenia; innym strona) Greg: **zostajemy przy stronie**, natywna na później. 2.7.0 wraca do kolejki.
- Dalej: nowy czat — budowa 2.7.0.

## 2026-12-16 — obcy plik w `data/` (zmiana poza rozmową)
- O 12:45 w `data/` pojawiła się kopia `Dom.xcodeproj` (projekt apki Dom, identyczna z `household/projects/home-app/src/`) — pewnie przypadkiem przy otwieraniu w Xcode. Siłki nie dotyczy; za zgodą Grega przeniesiona do Kosza (2026-12-16).

## 2026-12-15 — mniej tokenów
- 2026-12-15 — Greg wgrał 2.6.0; sprawdzone online (`sw.js` = lokalny). Dalej: test na iPhonie.
- Pliki ładowane przy pracy nad Siłką: 162 → 14 KB. Pełna pamięć 1:1 → `docs/history.md`, lista wersji z CLAUDE.md 1:1 → `docs/versions.md`; nowy `MEMORY.md` = trwałe fakty, zasady i preferencje; CLAUDE.md = krótki zakres 2.6.0.

## 2026-12-14 — 2.6.0: aktualizacje, pasek przerwy, super dokładny przegląd
- Greg: „powiadamiaj o aktualizacji” → komunikat, kropka na Profilu, pasek w Profilu, sprawdzanie przy powrocie z tła. W trakcie: „stuknięcie w pasek przerwy → trening” → zrobione.
- Przegląd: 200 przycisków / 14 ekranów, 2 rozmiary, pusta aplikacja, klawiatura, gesty, kopia — 0 błędów; poprawiony stary błąd 20-sekundowego czekania w „O aplikacji”.
- Dalej: Greg wgrywa `app.js`, `app.css`, `sw.js`; test na iPhonie.

## 2026-12-14 — 2.6.0: wykresy siły
- Greg pytał o wykresy siły — były (Postęp przy każdym ćwiczeniu). Ankieta: wybrał rekordy na powtórzenia i siłę ogólną.
- Zbudowane: tabelka „Na powtórzenia” na ekranie ćwiczenia, „Siła ogólna” (przysiad + ławka + martwy, szac. 1RM / max ciężar) w Profil → Rekordy. Test w podglądzie ✅, ściąga uzupełniona.
- Dalej: Greg wgrywa `app.js`, `app.css`, `sw.js` i sprawdza na iPhonie.

## 2026-12-12 — przegląd generalny (BUILD 3)
- Greg: „cały czas wyłapuję nieścisłości — generalne sprawdzenie, naprawiamy i ujednolicamy”. Automat: 11 ekranów, 60 przycisków, trening w toku z menu — 0 błędów. Ujednolicone podpowiedzi progresji, komunikaty, daty w Rekordach; ściąga, format danych, deploy i STATUS przepisane na stan bieżący.
- Ankieta: złota ikona pucharu wszędzie, „Ustawienia stanowiska” → BUILD 4. Dalej: wgranie `app.js`, `app.css`, `sw.js`, test na iPhonie.

## 2026-12-12 — 2.5.0 BUILD 2: zmiana nazwy w oknie
- Po nagraniu Grega: koniec pól w nagłówku planu. Test w przeglądarce ✅. Dalej: wgranie, test na iPhonie.

## 2026-12-12 — 2.5.0: plany i usuwanie palcem
- Kopiowanie dnia, poprawka nazw, ołówek, przesunięcie w lewo w listach. Test w przeglądarce ✅. Dalej: wgranie 3 plików, test na iPhonie.

## 2026-12-12 — 2.4.1 zamknięta
- Numer 2.4.1 na życzenie Grega. Dalej: wgranie 3 plików i test na iPhonie, potem 2 tygodnie używania.

## 2026-12-12 — BUILD 16: belka tylko obok listy
- Własna belka wzdłuż listy, systemowa ukryta. Dalej: wgranie `app.js`, `app.css`, `sw.js`, test na iPhonie.

## 2026-12-12 — BUILD 15: belka przy każdej długiej liście
- Greg w ankiecie: też Historia, rekordy i inne listy. Dalej: wgranie `app.js`, `app.css`, `sw.js`, test na iPhonie.

## 2026-12-12 — BUILD 14: belka przewijania tylko przy ćwiczeniach
- Ankieta: zostaje też w „Dodaj ćwiczenia”, na ekranie ćwiczenia i partii. Test w przeglądarce ✅. Dalej: wgranie 3 plików, test na iPhonie.

## 2026-12-12 — BUILD 13: bez zaznaczania tekstu w całej aplikacji
- Greg: „sprawdź skutki i resztę okien”. Pierwsza poprawka blokowała przewijanie i nie podbiła BUILD → zastąpiona; audyt 37 ekranów i okien ✅. Dalej: wgranie `app.js`, `app.css`, `sw.js`, test na iPhonie.

## 2026-12-12 — BUILD 12: przytrzymanie KG bez zaznaczania tekstu
- Nagranie Grega: iPhone zaznaczał tekst przy przytrzymaniu KG. Poprawka w `kgHold`, test ✅; do sprawdzenia na iPhonie.

## 2026-12-12 — BUILD 12: +20 ćwiczeń z kettlą
- Z filmiku Grega (EMOM) + podstawy kettli: swingi, zarzut, rwanie, get-up, halo, high pull, wiosłowania, wykroki goblet i inne; wszystkie z oknem Kettla. W tych samych 6 plikach do wgrania.

## 2026-12-12 — BUILD 12: pokaz i decyzje Grega
- Pokaz 10 zrzutów; Greg wybrał: przytrzymanie KG otwiera sprzęt, talerze jak stuknięte, Gotowe wpisuje pokazany ciężar, hantle co 2,5. Wdrożone i sprawdzone. Dalej: wgranie 6 plików, test na iPhonie.

## 2026-12-12 — 2.4.0 BUILD 12: jeden system sprzętu, jeden pucharek
- Talerze ze stojaka na gryf (stuknięcie w talerz na gryfie zdejmuje), hantle 1–50 w siatce, masa ciała: Dociążenie — pas z talerzami albo guma; − / + wszędzie; ciężar wpisuje się sam. Pucharek w kalendarzu = ten z serii, przyklejony do pierścienia. Test ✅. Dalej: Greg wgrywa 6 plików i testuje na iPhonie.

## 2026-12-12 — decyzja: jeden system sprzętu
- Greg: szafa faworyzuje maszyny → wybór „jeden system dla wszystkich” (talerze, hantle, pas/guma). Specyfikacja w STATUS; budowa w nowym czacie.

## 2026-12-12 — 2.4.0 BUILD 11
- Pucharek z liczbą rekordów przy dniu w kalendarzu; Profil: kafelki liczb, sekcja Rekordy + ekran „Wszystkie rekordy”, Cel tygodnia w Ustawieniach, Skróty → „Dodatki” pod „Siłka”. Test ✅.

## 2026-12-12 — 2.4.0 BUILD 10
- Usunięty przycisk „Szafa”/„Kettla” pod nazwą ćwiczenia (Greg: mało profesjonalne); kalkulator z numeru serii.

## 2026-12-12 — 2.4.0 BUILD 9: kettla, T-bar, landmine
- Kettla: rysunek i kolory wg wagi (sprawdzone u Rogue), wybór rozmiaru stuknięciem; T-bar i landmine: talerze na jednej końcówce. Test ✅.

## 2026-12-12 — 2.4.0 BUILD 8: szafa
- Wyciągi i maszyny: stos sztabek z kołkiem (wzór: zdjęcie Grega), skok 2,5/5/10, dokładka, ±2,5 kg; ciężar wpisuje się do serii. Test ✅.

## 2026-12-12 — 2.4.0 BUILD 7: talerze i hantle
- Sprzęt na stałe przy ćwiczeniu, hantle do 50 kg, hip thrust na maszynie. Test ✅. Greg wgrywa 6 plików (z `exercises.js`).

## 2026-12-12 — 2.4.0 BUILD 6: świętowanie celu
- Karta „Cel osiągnięty” po ✓. Widgety — niemożliwe. Test ✅. Greg wgrywa `app.js`, `app.css`, `body.js`, `voice.js`, `sw.js`.

## 2026-12-12 — 2.4.0 BUILD 5: odporność i przegląd ekranów
- Ochrona danych, zapomniane „Zakończ”, rekordy tygodnia, ucięte „Poprzednio”. Testy ✅. Greg wgrywa `app.js`, `app.css`, `body.js`, `sw.js`.

## 2026-12-12 — 2.4.0 BUILD 4: iskry z pucharka
- Smugi z punktu pucharu, idą za przewijaniem. Test ✅. Greg wgrywa `app.js`, `app.css`, `body.js`, `sw.js`.

## 2026-12-12 — 2.4.0 BUILD 3: 1RM to nie rekord
- Usunięty z rekordów, pucharów i kafelków; wykres bez złota. Test ✅. Greg wgrywa `app.js`, `app.css`, `body.js`, `sw.js`.

## 2026-12-12 — 2.4.0 BUILD 2: rekordy i animacja ✓
- Puchar tylko dla wyniku niepobitego ciężarem i powtórzeniami; iskry i fala po ✓. Test ✅. Greg wgrywa `app.js`, `app.css`, `sw.js`.

## 2026-12-12 — widgety, dźwięki
- Sylwetka wg wymiarów porzucona; widgety: nie (PWA). 6 próbek dźwięków odrzuconych → czekam na wzór albo zgodę na paczkę CC0.

## 2026-12-12 — Siłka 2.4.0: przejścia w stylu Apple
- Ankieta: wszystkie 4 (sprężyna z pędem, karta pod oknem, menu z przycisku, łapanie w locie). Zbudowane, test w przeglądarce ✅.
- Dalej: Greg wgrywa `app.js`, `app.css`, `sw.js` → test na iPhonie. Test „trening nie ginie” — bez decyzji.

## 2026-12-12 — co jeszcze zostało
- Pytanie Grega. Sprawdzone: strona = 2.3.0 BUILD 13 (komplet); w kopiach brak treningów. Dalej: używanie 2 tygodnie; propozycja testu „trening nie ginie”.

## 2026-12-11 — pytanie o Androida
- Odpowiedź: PWA zadziała, z różnicami (Skróty, gesty, dyktowanie) — szczegóły w MEMORY.

## 2026-12-11 — Siłka BUILD 13: przeciąganie ćwiczeń w planie
- Pliki: `app.js`, `app.css`, `sw.js`.

## 2026-12-11 — Siłka BUILD 12: tyk przy stuknięciu w wykres
- Prośba Grega „systemowo”. Pliki: `app.js`, `app.css`, `sw.js`.

## 2026-12-11 — Siłka BUILD 11: cele grupowane wg ćwiczenia
- Trening → Cele: grupa na ćwiczenie. Pliki jak wyżej: `app.js`, `app.css`, `sw.js`.

## 2026-12-11 — Siłka BUILD 10: kilka celów na ćwiczenie
- Prośba Grega: cele na różne zakresy powtórzeń / dystanse. Lista celów na ćwiczenie, „＋ Dodaj cel”, migracja starych celów. Do wgrania: `app.js`, `sw.js` (+ `body3d.js`, `app.css` jeśli jeszcze nie).

## 2026-12-11 — Siłka BUILD 9: czerwone „Anuluj” usunięte
- Greg zobaczył warianty i zrezygnował; „Anuluj” jak dawniej. Do wgrania: `app.js`, `app.css`, `sw.js`, `body3d.js`.

## 2026-12-11 — Siłka BUILD 6: wibracja przy Zakończ i potwierdzeniu
- Do wgrania: `body3d.js`, `app.js`, `app.css`, `sw.js`.

## 2026-12-11 — Siłka: wibracje działają
- Greg wgrał 2.3.0 BUILD 3 i potwierdził wibracje. Na stronie został stary `body3d.js` → BUILD 4 (sam numer), do wgrania `body3d.js`, `app.js`, `sw.js`.

## 2026-12-11 — Siłka 2.3.0 BUILD 3: wibracje też przy Start i zakładkach
- Dodane na prośbę Grega przed testem; sprawdzone w przeglądarce (jedno stuknięcie = jedna akcja). Dalej: wgranie i test na iPhonie.

## 2026-12-11 — Siłka 2.3.0 BUILD 2: próba wibracji przy ✓
- Stare „stukanie” nie działa na iPhonie Grega; ✓ ma teraz ukryty systemowy przełącznik pod palcem. Czeka na test.

## 2026-12-11 (18:20) — Siłka 2.3.0: ruch za palcem
- Ankieta: Greg wybrał wszystkie 4 — okno w dół palcem, wstecz od krawędzi, przenoszenie ćwiczeń, nazwa przelatuje w tytuł. Zbudowane i przetestowane udawanym palcem; ściąga uzupełniona.
- Dalej: Greg wgrywa `app.js`, `app.css`, `body3d.js`, `sw.js` (z resztą 2.2.3, jeśli nie wgrana) → test na iPhonie.

## 2026-12-11 (17:55) — Siłka 2.2.3: każde wpisywanie sprawdzone (BUILD 4)
- Test z udawaną klawiaturą: 12 okien od dołu i wszystkie pola na ekranach (trening, edycja, plan, szukanie), 2 rozmiary iPhone'a. Poprawione: nagłówek „Pomiarów” uciekał przy dalszych polach (teraz przyklejony), komunikaty nad klawiaturą, strzałki ∨ przewijają do pola.
- Dalej: Greg wgrywa `app.js`, `app.css`, `sw.js`.

## 2026-12-11 (17:35) — Siłka 2.2.3: okno nad klawiaturą (BUILD 4)
- Nagranie Grega: okno „Waga ciała” chowało się pod klawiaturą. Okna od dołu podnoszą się teraz nad klawiaturę (wszystkie z polami); test z udawaną klawiaturą ✅.
- Dalej: Greg wgrywa `app.js`, `app.css`, `sw.js` → test „＋ Dodaj pomiar” na iPhonie.

## 2026-12-11 (17:25 wg zegara Maca) — Siłka 2.2.3: przegląd spójności i błędów
- Automat przeszedł 48 ekranów i arkuszy (375 i 393 px, dane i pusta aplikacja): 0 błędów działania, 10 poprawek wyglądu (przyciski „＋”, Strava, Ustawienia maszyny, kółka wyboru, Pomiary bez danych, pole dyktowania w planie, ikony zamiast emoji, kafelki, odstęp, kropki). BUILD 3.
- Dalej: Greg wgrywa `app.js`, `app.css`, `body.js`, `voice.js`, `sw.js` → test na iPhonie.

## 2026-12-11 (19:45) — Siłka 2.2.3: dni tygodnia jednakowe
- Karta Trening ma kółka dni jak Ciało. BUILD 2. Greg wgrywa `app.js`, `app.css`, `sw.js`.

## 2026-12-11 (19:30) — Siłka 2.2.3: kopia bez Skrótów
- „Zrób kopię” zapisuje plik przez Zapisz w Plikach i zostaje w Siłce (wybór Grega z ankiety). Bez „Zapisz plik” i Skrótu kopii w Profilu. Greg wgrywa `app.js`, `sw.js`.

## 2026-12-11 (19:10) — Siłka 2.2.2 zamknięta
- Greg zamknął wersję. Dalej: wgranie wszystkich 7 plików, Przywróć kopię, 2 tygodnie używania, ocena przy przeglądzie. Nowe zmiany → nowy numer.

## 2026-12-11 (19:05) — Siłka 2.2.2: Ciało bez Całe ciało / Kardio
- Skróty usunięte (wybór Grega); sylwetka większa, „Na dziś” ma miejsce. BUILD 9. Greg wgrywa `app.js`, `body.js`, `sw.js` (+ `app.css`, jeśli nie wgrał poprzednio).

## 2026-12-11 (18:50) — Siłka 2.2.2: Ciało bez przewijania
- Karta Ciało dopasowana do ekranu i stała; „Najdłużej nietrenowane” przeniesione na Trening. BUILD 8. Greg wgrywa `app.js`, `app.css`, `body.js`, `sw.js`.

## 2026-12-11 (18:30) — Siłka 2.2.2: sylwetka do dołu na iPhonie, dni większe
- Pomiar bez animacji + drugi pomiar po ułożeniu ekranu; dni tygodnia 22 px. BUILD 7. Greg wgrywa `app.js`, `app.css`, `body.js`, `sw.js`.

## 2026-12-11 (18:15) — Siłka 2.2.2: dni tygodnia niżej
- Dni i „0 z 3” o 3 px niżej (optycznie na środku logo). BUILD 6. Greg wgrywa `app.css`, `app.js`, `sw.js`.

_Starsze wpisy: `LOG-archive.md`._
