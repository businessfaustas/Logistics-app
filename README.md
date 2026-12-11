# Prastova (working name)

Prototype for small EU road carriers: record arrival and departure at loading sites with proof, apply each client's contract rules, build a waiting-time claim, track it until paid.

React 18 + TypeScript + Tailwind 3 (custom tokens in `tailwind.config.js` replace the defaults). No backend: demo data is generated in `src/lib/seed.ts` and stored in `localStorage`. GPS positions and e-mail sending are **simulated** and labelled as such.

```bash
npm install
npm run dev        # dispatcher at /, driver phone view at /#/driver
npm run build      # typecheck + production build
```

- `src/lib/calc.ts` is the only place waiting time becomes money. Every figure is returned with its working.
- `src/components/WaitBar.tsx` is the timeline bar used on the board, stop detail, driver screen and claim document.
- Prototype controls (sidebar, driver footer): shift the clock, simulate a phone with no signal, reset demo data.
- English and Lithuanian: `src/lib/i18n.en.ts`, `src/lib/i18n.lt.ts` (the Lithuanian file is type-checked against the English keys).
- PDF export uses the browser print dialog with an A4 print stylesheet.
