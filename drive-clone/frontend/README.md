# DriveKo frontend

React + TypeScript, built with Vite. Needs Node.js 22.22 or newer.

## Run it

1. Start the backend first (`dotnet run` in `backend/DriveClone.Api`).
2. In this folder, run `npm install` once, then `npm run dev`.
3. Open http://localhost:5173.

The port must stay 5173, because the reset email and the R2 CORS rule use it.

## Commands

- `npm run dev`: runs the app on your computer.
- `npm run build`: checks the types and builds the app into `dist`.
- `npm run lint`: looks for common mistakes.

## Where things are

- `src/api.ts`: every call to the backend, and the login session.
- `src/App.tsx`: the page addresses.
- `src/pages`: one file per page.
- `src/components`: parts that pages share, such as pop-ups and form fields.
- `src/index.css`: all the styling.
