# Linklet URL Shortener

A responsive URL shortener built with Node.js, Express, and MongoDB. It creates shareable links, redirects visitors, and shows click totals in a small dashboard.

## Requirements

- Node.js 20 or newer
- MongoDB running locally or a MongoDB connection string

## Run locally

1. Install dependencies with `npm install`.
2. Start MongoDB, or set `MONGODB_URI` to your MongoDB connection string.
3. Start the app with `npm start` (or `npm run dev` while developing).
4. Open `http://localhost:8001`.

The default database is `url_shortener` on `mongodb://127.0.0.1:27017`. Set `PORT` to change the server port. Environment variables can be set in the shell before starting the app.

Run `npm test` for the route integration checks and `npm run check` for JavaScript syntax checks.

## API

- `POST /api/urls` with JSON `{ "url": "https://example.com" }` creates a short link.
- `GET /api/urls` returns the 100 most recently created links and their click totals.
- `GET /:shortId` records a visit and redirects to the destination.
- `GET /health` reports whether the MongoDB connection is ready.
