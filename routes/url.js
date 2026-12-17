const crypto = require("node:crypto");
const express = require("express");
const { URL: ParsedURL } = require("node:url");
const Url = require("../models/url");

const router = express.Router();

function normalizeUrl(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    return null;
  }

  const input = value.trim();
  if (input.length > 2048) {
    return null;
  }

  try {
    const parsedUrl = new ParsedURL(input);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return null;
    }

    return parsedUrl.toString();
  } catch {
    return null;
  }
}

router.post("/", async (req, res) => {
  const redirectURL = normalizeUrl((req.body || {}).url);
  if (!redirectURL) {
    return res.status(400).json({
      error: "Enter a valid HTTP or HTTPS URL (up to 2,048 characters).",
    });
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const shortId = crypto.randomBytes(6).toString("hex");
    try {
      const savedUrl = await Url.create({ shortId, redirectURL });
      return res.status(201).json({
        shortId: savedUrl.shortId,
        shortPath: `/${savedUrl.shortId}`,
        originalUrl: savedUrl.redirectURL,
        createdAt: savedUrl.createdAt,
      });
    } catch (error) {
      if (error.code === 11000) {
        continue;
      }
      throw error;
    }
  }

  return res.status(503).json({ error: "Could not create a unique short link. Try again." });
});

router.get("/", async (_req, res) => {
  const urls = await Url.find()
    .sort({ createdAt: -1 })
    .limit(100)
    .select("shortId redirectURL visitHistory createdAt")
    .lean();

  return res.json({
    urls: urls.map((url) => ({
      shortId: url.shortId,
      shortPath: `/${url.shortId}`,
      originalUrl: url.redirectURL,
      clicks: url.visitHistory.length,
      createdAt: url.createdAt,
    })),
  });
});

module.exports = router;
