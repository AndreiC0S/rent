# Rent Desk

Backendul rulează pe Node.js 22.16+ și MySQL 8 cu InnoDB. Frontendul Next.js se exportă static.

## Pornire din rădăcina proiectului

1. Rulează `npm ci`. Comanda instalează și dependențele locale ale fiecărui serviciu și ale frontendului.
2. Creează baza MySQL și configurează conexiunile în `Backend/backend-auth/.env`, `Backend/backend-rent/.env` și `Backend/backend-client/.env`. Folosește `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE` și `DB_SSL`. Cu `DB_SSL=true`, conexiunea TLS verifică certificatul serverului. Utilizatorii MySQL trebuie să poată crea tabele și referințe și să citească și să modifice date. La o clonare nouă, copiază fișierul `.env.example` din fiecare serviciu în `.env`.
3. În primul terminal, rulează `npm run start:backend`. Backendul compilează și pornește cele patru microservicii. Gateway-ul răspunde la http://localhost:4300/health.
4. În al doilea terminal, rulează `npm run start:frontend` și deschide http://localhost:3000. Frontendul folosește API-ul configurat în `Frontend/.env.development`. Dacă schimbi portul interfeței, actualizează și `FRONTEND_ORIGIN` în gateway. Fiecare terminal își oprește propriul proces cu Ctrl+C.

Contul inițial este `master@master.ro`, cu parola `master`. Poți seta `MASTER_INITIAL_PASSWORD` în backend-users înainte de prima pornire.

## Servicii

- `Backend/backend-apiGateway/` rutează cererile API. Aplică rate limiting general și limite separate pentru autentificare și înregistrare.
- `Backend/backend-auth/` (port 4311) se ocupă doar de autentificare: login, logout, înregistrare, `/auth/me`, sesiuni și resetarea parolei prin link. Deține tabelele `sessions` și `password_reset_tokens`. Citește `users` și `role_definitions` prin SQL direct. Expune rute interne `/internal/*` (neexpuse prin gateway) pentru backend-users.
- `Backend/backend-users/` (port 4317) gestionează utilizatorii, rolurile, permisiunile, cererile de schimbare a parolei, pagina „Contul meu” și citirea jurnalului de audit (rute `/users/*`). Deține tabelele `users`, `role_definitions`, `password_change_requests` și `audit_log`. Creează rolurile de sistem și contul master la pornire. Are nevoie de `IDENTITY_PORT` pentru apelurile interne către backend-auth.
- `Backend/backend-client/` gestionează fișele de persoane fizice și juridice, adresele și conturile bancare. Portul implicit este 4313. Folosește aceeași bază MySQL ca serviciul de închirieri pentru istoricul rezervărilor și asocierea clienților existenți prin ID.
- `Backend/backend-rent/` (port 4312) gestionează resursele închiriabile (vehicule, apartamente, utilaje), locațiile, tarifele și rezervările. Tabela `cars` conține toate resursele (coloana `kind`); `/rent/cars` rămâne alias doar pentru vehicule, iar API-ul general e `/rent/resources`. Rezervările au început și sfârșit exacte (`start_at`, `end_at`), deci merg și închirierile pe ore. Tarifele (`price_rules`, `duration_discounts`, `rental_extras`) se aplică prin `/rent/quote` și la rezervare. `/rent/calendar` alimentează vederea de calendar, iar `/rent/bookings/:id/reschedule` mută o rezervare confirmată. O tranzacție blochează resursa la confirmare, ca să nu apară suprapuneri.
- `Backend/backend-finance/` (port 4319) înregistrează încasări, restituiri și garanții (`payments`) și cursurile BNR (`exchange_rates`, preluate de la curs.bnr.ro). Calculează soldurile, restanțele și rapoartele (venit, grad de ocupare, costuri), toate în RON. Valute acceptate: RON, EUR, USD, GBP.
- `Backend/backend-notify/` (port 4320) trimite emailuri: confirmări, reamintiri la preluare și returnare, confirmări de plată și un rezumat zilnic al documentelor care expiră. Datele SMTP stau doar în `Backend/backend-notify/.env` (vezi `.env.example`; pentru Gmail folosește o parolă de aplicație). Fără SMTP, emailurile doar se scriu în jurnal. Notificările se activează prin `PATCH /api/notify/settings` (`enabled: true`).
- `Backend/backend-company/` (port 4315) ține datele firmei și opțiunile ei: tipurile de resurse închiriate (`enabled_kinds`: vehicule, apartamente, utilaje) și dacă se folosește eFactura (`efactura_enabled`). `GET /company/features` le dă oricărui utilizator autentificat; backend-rent ascunde resursele tipurilor dezactivate și refuză resurse sau rezervări noi pentru ele. Un tip nu se poate dezactiva cât are rezervări confirmate sau în derulare.
- `Backend/backend-efactura/` (port 4318) conectează aplicația la ANAF prin OAuth și preia din SPV facturile primite și trimise (RO e-Factura). Conexiunea (mediul Test sau Producție, Client ID, OAuth) se configurează din pagina Companie; pagina eFactura arată doar facturile și apare numai dacă modulul e activat în Companie → Activitate. Deține tabelele `efactura_settings` și `efactura_invoices`. Are nevoie de `EFACTURA_SECRET_KEY`. Vezi `Backend/backend-efactura/README.md`.

Fiecare folder este un proiect NestJS independent, cu `src/`, `dist/`, `.env`, `.env.example`, configurații TypeScript, `nest-cli.json`, `package.json`, `package-lock.json` și `node_modules/` local. În folderul oricărui serviciu poți rula `npm ci`, `npm run build` și `npm start`. La pornire individuală, setează aceeași valoare secretă `INTERNAL_KEY` în cele patru servicii și configurează porturile interne și în gateway. La pornirea comună, lansatorul preia automat porturile serviciilor și generează o cheie temporară dacă nu ai configurat una. Variabilele mediului procesului au prioritate față de fișierele locale.

Din `Backend/` poți folosi `npm run install:services` și `npm start` pentru a instala și porni doar backendul. Lansatorul (`Backend/scripts/services.mjs`) pornește serviciile în ordine și așteaptă să răspundă fiecare.

`backend-finance` și `backend-notify` pot rula fără `.env` propriu: dacă lipsesc variabilele `DB_*`, preiau conexiunea din `Backend/backend-rent/.env`.

Permisiuni noi: `finance.view`, `finance.write`, `reports.view` și `notifications.manage`. Administratorul le primește automat la pornire; celelalte roluri trebuie actualizate din pagina Utilizatori.

## Frontend static și verificări

- `npm run build:web` exportă frontendul în `Frontend/out/`. Încarcă pe hosting întregul conținut și configurează ruta `/api` spre gateway.
- Pentru un API pe un subdomeniu separat, setează `NEXT_PUBLIC_API_URL` la build și `FRONTEND_ORIGIN` în gateway. Folosește `COOKIE_SECURE=true` la servirea prin HTTPS.
- `npm run build` compilează backendul și frontendul.
- `npm run test:unit` verifică motorul de preț (sezoane, reduceri, extra-uri, TVA, unități); nu are nevoie de bază de date.
- `npm test` verifică pornirea comună și rezervările concurente. Furnizează în mediul de test `DB_USERNAME`, `DB_PASSWORD` și, după caz, `DB_HOST`, `DB_PORT` sau `DB_SOCKET`. Testul creează și șterge o bază temporară proprie.
