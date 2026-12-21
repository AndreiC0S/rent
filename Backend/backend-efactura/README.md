# backend-efactura

Conexiunea aplicației la ANAF prin OAuth 2.0, pentru API-ul RO e-Factura. Port implicit 4318, rute `/efactura/*` expuse prin API Gateway. Citirea cere permisiunea `efactura.view`, iar setările și conectarea cer `efactura.write`.

Conectare OAuth, gestionarea token-urilor și preluarea facturilor din SPV (`POST /efactura/sync`, manual din pagina eFactura și automat la 6 ore pentru ultimele 3 zile; se oprește cu `EFACTURA_AUTO_SYNC=false`). Facturile se salvează în `efactura_invoices`, cu XML-ul original; PDF-ul se generează la cerere prin serviciul public ANAF de transformare. Arhivele ZIP se citesc cu zlib, cu limită de 15 MB pe fișier.

## Configurare

1. Copiază `.env.example` în `.env`. Folosește aceeași bază MySQL și același `INTERNAL_KEY` ca restul serviciilor.
2. Generează `EFACTURA_SECRET_KEY`. Cu ea se criptează în baza de date Client Secret-ul și token-urile.
3. În gateway, `EFACTURA_PORT` trebuie să indice portul serviciului (implicit 4318).
4. Pornește serviciul cu `npm run start:dev`.

Serviciul sincronizează doar tabelele proprii, `efactura_settings` și `efactura_invoices`.

## Înregistrarea aplicației la ANAF

Pașii urmează ghidul ANAF „Înregistrare dezvoltatori de aplicații — profil OAuth”.

1. În SPV, deschide **Servicii → Profil OAuth → Gestionare aplicații → Înregistrare aplicație nouă**. Dacă meniul lipsește, contul trebuie întâi înregistrat ca dezvoltator: pe anaf.ro, Înregistrare utilizatori → Dezvoltatori Aplicații → Înregistrare pentru API-uri.
2. Completează numele aplicației și bifează serviciul SPV **e-Factura**.
3. La **Callback URL** pune adresa publică a gateway-ului urmată de `/api/efactura/oauth/callback`, de exemplu `https://api.exemplu.ro/api/efactura/oauth/callback`. ANAF acceptă doar adrese https.
4. Apasă „Generează Client ID”. Copiază Client ID și Client Secret în pagina eFactura din aplicație, împreună cu Redirect URI (identic cu Callback URL-ul), apoi salvează.

Local, pornește un tunel https spre gateway, de exemplu `ngrok http 4300` sau `cloudflared tunnel --url http://localhost:4300`. La ANAF înregistrezi `https://<tunel>/api/efactura/oauth/callback`. O aplicație ANAF poate avea mai multe Callback URL-uri.

## Conectarea

1. **Verifică la ANAF**: confirmă fără certificat că ANAF recunoaște Client ID-ul și Redirect URI-ul.
2. **Conectează la ANAF**: browserul merge la logincert.anaf.ro. Acolo se prezintă certificatul digital calificat al unei persoane înregistrate în SPV cu drept de persoană juridică pentru firmă (reprezentant legal, desemnat sau împuternicit).
3. ANAF trimite browserul la callback, backend-ul schimbă imediat codul pe token-uri și întoarce browserul în aplicație cu `?anaf=connected` sau `?anaf=error`.
4. **Testează conexiunea**: apelează serviciul ANAF TestOauth cu token-ul și arată seria certificatului pentru care a fost emis.

Alternativ, un refresh token emis de ANAF pentru aceeași aplicație (de exemplu din POSTMAN) se poate introduce la „Conectare cu un refresh token existent”.

## Fluxul OAuth

| Pas | Cerere |
|-----|--------|
| Autorizare | `GET https://logincert.anaf.ro/anaf-oauth2/v1/authorize?response_type=code&client_id=…&redirect_uri=…&token_content_type=jwt`. Fără `scope` și fără `state`, cum cere ghidul. |
| Callback | `GET /api/efactura/oauth/callback?code=…`. Ruta e publică în gateway. E acceptată o singură dată și doar în cele 10 minute de după „Conectează la ANAF”. Cererea de consum e atomică, deci două callback-uri simultane nu pot folosi aceeași conectare. |
| Token | `POST https://logincert.anaf.ro/anaf-oauth2/v1/token`, `Authorization: Basic base64(client_id:client_secret)`, corp form-urlencoded: `grant_type=authorization_code`, `code`, `redirect_uri`, `token_content_type=jwt`. Codul e valabil 60 de secunde, așa că schimbul se face imediat. |
| Refresh | Același URL, Basic Auth, corp: `grant_type=refresh_token`, `refresh_token`. Se salvează access token-ul și refresh token-ul noi. |
| Test | `GET https://api.anaf.ro/TestOauth/jaxrs/hello?name=…`, `Authorization: Bearer <access token>`. |

- Access token-ul e valabil 90 de zile și se reînnoiește automat cu o zi înainte de expirare. Cererile simultane așteaptă același refresh.
- Refresh token-ul e valabil 365 de zile. După aceea e nevoie de o nouă conectare cu certificatul.
- Token-urile sunt emise pentru seria certificatului folosit la conectare. Dacă certificatul e reînnoit, ANAF trebuie să cunoască noul certificat.
- `access_denied` fără cod de autorizare înseamnă că ANAF a refuzat certificatul. Cererea și configurația aplicației nu au ajuns să fie folosite.

## Rute

| Rută | Permisiune | Ce face |
|------|------------|---------|
| `GET /efactura/settings` | view | Configurația și starea conexiunii (fără secrete) |
| `PUT /efactura/settings` | write | Client ID, Client Secret, Redirect URI, CIF, mediu |
| `POST /efactura/check` | write | Verificare fără certificat la ANAF |
| `POST /efactura/connect` | write | Pornește conectarea și întoarce URL-ul ANAF |
| `GET /efactura/oauth/callback` | publică | Callback-ul ANAF |
| `POST /efactura/import-token` | write | Conectare cu un refresh token existent |
| `POST /efactura/sync` | write | Preia din SPV facturile din ultimele 1–60 de zile |
| `GET /efactura/invoices`, `/invoices/:id/xml`, `/invoices/:id/pdf` | view | Lista facturilor preluate și descărcarea lor |
| `POST /efactura/test-invoice` | write | Doar în mediul test: generează o factură CIUS-RO (firma e furnizor și client), o validează la ANAF și o încarcă în SPV |
| `GET /efactura/uploads/:index` | view | Starea unei încărcări (`stareMesaj`) |
| `POST /efactura/test` | write | Testează token-ul la ANAF TestOauth |
| `POST /efactura/disconnect` | write | Șterge token-urile |
