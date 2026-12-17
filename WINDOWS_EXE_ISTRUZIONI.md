# Compilare MindAmp come .exe per Windows 11

Questo progetto include la configurazione **Electron** (`electron/main.cjs` + `electron/preload.cjs`) con finestra trasparente senza bordi e click-through sui pixel trasparenti, così la testa sagomata fluttua direttamente sul desktop di Windows 11.

## Requisiti su Windows 11
- [Node.js](https://nodejs.org/) (versione 20 o superiore)

## Passaggi per creare il file `.exe`

1. Scarica / esporta la cartella del progetto sul tuo PC Windows 11 e aprila nel **Terminale** (PowerShell o Prompt dei comandi).
2. Installa le dipendenze (inclusi Electron ed electron-builder):
   ```powershell
   npm install
   ```
3. Genera il file `.exe` (versione portatile + installer Windows 11):
   ```powershell
   npm run dist:win
   ```

Al termine troverai i file pronti nella cartella `release\`:
- `MindAmp 1.0.0.exe` (eseguibile portatile pronto da avviare senza installazione)
- `MindAmp Setup 1.0.0.exe` (installer per Windows 11)

## Avvio rapido in prova prima di compilare
```powershell
npm run build
npm run electron
```
