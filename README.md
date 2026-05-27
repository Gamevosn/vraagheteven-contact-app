# VraagHetEven Contact App

Outreach CRM voor VraagHetEven. De app helpt contacten beheren, opvolgmomenten plannen, mail/social templates maken en lijsten exporteren voor een jongerengericht contentproject.

## Features

- Contactbeheer voor e-mail en socials
- Statussen voor opvolging: nieuw, te contacteren, verzonden, opvolgen, reactie ontvangen en afgerond
- Detailpaneel met context, notities en contactkanalen
- Automatische outreach templates voor e-mail en DM
- Outlook- en mailto-links
- CSV-export
- Lokale JSON-opslag zonder externe database

## Tech stack

- Next.js
- React
- TypeScript
- Tailwind CSS
- File-based JSON storage

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

De contacten worden lokaal bewaard in `data/outreach-contacts.json`.
