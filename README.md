# Prezzo Carte

Web app in italiano che riconosce le carte Pokémon da una foto, stima l'usura dei bordi e confronta il prezzo richiesto con quello di Cardmarket.

- Le foto vengono elaborate sul dispositivo e non vengono caricate da nessuna parte.
- Dati e prezzi arrivano da [TCGdex](https://tcgdex.dev), che usa il listino Cardmarket.
- Il testo viene letto con [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0). Font Rubik (SIL OFL 1.1).

App: https://markmi86.github.io/prezzo-carte/

Prova in locale: `python3 -m http.server 8000`, poi apri http://localhost:8000

App non ufficiale, non collegata a Pokémon, Cardmarket o TCGdex.
