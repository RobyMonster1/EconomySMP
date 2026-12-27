ECONOMYSMP SHOP — PACHET DE PORNIRE
===================================

Acest pachet conține un site de prezentare pentru EconomySMP, cu produse demo,
filtre pe categorii și butoane de cumpărare care se conectează la URL-urile
pachetelor tale Tebex.

IMPORTANT:
- Site-ul este un șablon pregătit pentru personalizare, NU este încă un magazin
  de plăți activ și nu a fost publicat pe internet.
- Prețurile și produsele din config.js sunt exemple. Modifică-le după ce decizi
  ce vinzi și creezi pachetele reale în Tebex.
- Nu introduce cheia secretă Tebex în fișierele site-ului.
- Nu trimite cheia secretă, parole sau date bancare nimănui.

PASUL 1 — CREEAZĂ MAGAZINUL
1. Intră pe https://tebex.io/ și creează un webstore pentru Minecraft Java.
2. Personalizează numele și descrierea: EconomySMP.
3. Creează categorii precum Rank-uri, Crate Keys, Economy și Pachete.
4. Creează pachetele reale și setează prețurile. Ghid:
   https://docs.tebex.io/creators/tebex-control-panel/how-to-create-packages/how-to-create-a-package

PASUL 2 — CONECTEAZĂ SERVERUL PAPER
1. Descarcă pluginul oficial Tebex din:
   https://github.com/tebexio/Tebex-Minecraft
   sau https://modrinth.com/plugin/tebex
2. Pune fișierul .jar în folderul /plugins al serverului.
3. Repornește serverul.
4. În consola serverului rulează comanda de conectare cu cheia secretă:
   tebex.secret CHEIA_TA_SECRETĂ
   Obții cheia din panoul Tebex, secțiunea Game Servers / Connect Game Server.
5. Verifică integrarea cu /tebex info sau comanda echivalentă afișată de /tebex help.

PASUL 3 — CONFIGUREAZĂ LIVRAREA
În fiecare pachet Tebex adaugă comenzile care livrează produsul. Exemple pentru
un server Paper care folosește LuckPerms și EssentialsX:

VIP:
  lp user {name} parent add vip

MVP:
  lp user {name} parent add mvp

LEGEND:
  lp user {name} parent add legend

BANI — exemplu pentru EssentialsX Economy:
  eco give {name} 50000

IMPORTANT: comenzile de rank presupun că grupurile vip, mvp și legend există
deja în LuckPerms și sunt configurate de tine. Comanda pentru crate keys depinde
de pluginul de crate instalat (de exemplu ExcellentCrates, CrazyCrates etc.).
Nu copia o comandă de crate până nu verifici sintaxa pluginului tău.
Folosește variabila Tebex {name} pentru nickname-ul cumpărătorului.
Comenzile sunt executate de server după confirmarea plății. În funcție de
setarea de livrare, jucătorul poate trebui să fie online.

Testează comenzile din consola serverului și apoi folosește Test Mode / manual
payment în Tebex. Nu testa cumpărând cu bani reali.

PASUL 4 — LEAGĂ BUTOANELE SITE-ULUI DE TEBEX
1. Deschide assets/config.js cu un editor text.
2. La storeUrl pune URL-ul magazinului tău Tebex între ghilimele.
3. La fiecare produs completează câmpul url cu linkul real al pachetului Tebex.
4. Completează discordUrl cu invitația Discord (opțional).
5. Editează numele, descrierile și prețurile demo după produsele tale reale.

COȘUL DE CUMPĂRĂTURI
- Butonul „Adaugă” pune produsul în coș. Coșul se deschide din antet, din
  ultimul slot al barei de jos sau cu tasta 9.
- În coș, vizitatorul schimbă cantitatea (1–99) sau scoate produsul. Coșul se
  păstrează doar în browserul lui.
- Site-ul NU trimite coșul către Tebex: butonul „Continuă pe Tebex” deschide
  magazinul, iar cumpărătorul alege din nou produsele acolo.

PASUL 5 — PUBLICĂ SITE-UL
Poți încărca folderul EconomySMP-Shop pe hosting static (de exemplu un web
hosting care oferă HTTPS). Pentru magazinul efectiv și checkout, Tebex rămâne
platforma de plată. Nu publica fișierul cu cheia secretă.

DATE SERVER
IP: 193.46.81.92:30039
Software: Paper
Versiune Minecraft: încă neprecizată

DOCUMENTAȚIE
- Instalare plugin: https://github.com/tebexio/Tebex-Minecraft
- Integrare Paper: https://docs.tebex.io/creators/tebex-control-panel/game-servers/minecraft-java-edition
- Variabile și comenzi: https://docs.tebex.io/creators/command-management/an-introduction-to-commands
- Pachete: https://docs.tebex.io/creators/tebex-control-panel/how-to-create-packages/how-to-create-a-package

NOTĂ DESPRE ÎNCASĂRI
Tebex procesează plățile și gestionează plățile către creator conform eligibilității,
verificărilor și setărilor contului. Configurează metoda de payout în contul tău
Tebex. Nu există încă un cont de plată conectat în acest șablon.


CATALOG EXTINS — ECONOMYSMP
==========================
Site-ul include acum categorii:
- Rank-uri: Citizen, VIP, MVP, Elite, Legend, Emperor.
- Kituri: Starter, Miner, Farmer, Builder, PvP, Ender, Legend.
- Costume & cosmetice: Cavaler, Ninja, Dragon, Particule, Pet.
- Regate & imperii: Mic Regat, Regat Mediu, Mare Regat, Mic Imperiu,
  Imperiu Mediu, Mare Imperiu.
- Crate Keys: 1, 5 și 10 chei.
- Economy: 50k, 150k și 500k.
- Bundle-uri: Ultimate SMP Bundle.

IMPORTANT DESPRE PACHETELE DE REGATE/IMPERII:
Acestea sunt concepte comerciale de pachete. Înainte de vânzare, definește
exact ce primește cumpărătorul (de exemplu: resurse, decorațiuni, titlu,
sloturi de membri sau un claim) și verifică ce permite regulamentul serverului.
Nu promite claim-uri, teritorii, sloturi sau funcții care nu sunt configurate.
Marcajele cu * din descrierile demonstrative trebuie adaptate la funcțiile
reale ale serverului.

Toate prețurile sunt exemple DEMO. Înlocuiește-le cu prețurile tale și
creează fiecare produs ca pachet separat în Tebex. Butonul „Continuă
pe Tebex” din coș deschide storeUrl. Dacă în coș este un singur produs cu url
completat, deschide direct pagina lui. Numele produselor care au url sunt
linkuri în coș.
