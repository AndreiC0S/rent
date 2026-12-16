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
- `Backend/backend-rent/` gestionează flota, expirările documentelor și rezervările. Deține tabelele `cars` și `bookings`. O tranzacție blochează vehiculul la confirmarea rezervării pentru a evita suprapunerile.

Fiecare folder este un proiect NestJS independent, cu `src/`, `dist/`, `.env`, `.env.example`, configurații TypeScript, `nest-cli.json`, `package.json`, `package-lock.json` și `node_modules/` local. În folderul oricărui serviciu poți rula `npm ci`, `npm run build` și `npm start`. La pornire individuală, setează aceeași valoare secretă `INTERNAL_KEY` în cele patru servicii și configurează porturile interne și în gateway. La pornirea comună, lansatorul preia automat porturile serviciilor și generează o cheie temporară dacă nu ai configurat una. Variabilele mediului procesului au prioritate față de fișierele locale.

Din `Backend/` poți folosi `npm run install:services` și `npm start` pentru a instala și porni doar backendul.

## Frontend static și verificări

- `npm run build:web` exportă frontendul în `Frontend/out/`. Încarcă pe hosting întregul conținut și configurează ruta `/api` spre gateway.
- Pentru un API pe un subdomeniu separat, setează `NEXT_PUBLIC_API_URL` la build și `FRONTEND_ORIGIN` în gateway. Folosește `COOKIE_SECURE=true` la servirea prin HTTPS.
- `npm run build` compilează backendul și frontendul.
- `npm test` verifică pornirea comună și rezervările concurente. Furnizează în mediul de test `DB_USERNAME`, `DB_PASSWORD` și, după caz, `DB_HOST`, `DB_PORT` sau `DB_SOCKET`. Testul creează și șterge o bază temporară proprie.
