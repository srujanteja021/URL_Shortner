const path = require("node:path");
const express = require("express");
const mongoose = require("mongoose");
const Url = require("./models/url");
const urlRoutes = require("./routes/url");

const app = express();
const PORT = Number(process.env.PORT) || 8001;
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/url_shortener";

app.disable("x-powered-by");
app.use(express.json({ limit: "10kb" }));
app.use("/api/urls", urlRoutes);
app.use(express.static(path.join(__dirname, "public")));

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.get("/", async (req, res) => {
  const urls = await Url.find()
    .sort({ createdAt: -1 })
    .limit(100)
    .select("shortId redirectURL visitHistory createdAt")
    .lean();

  const links = urls.map((url) => ({
    shortPath: `/${url.shortId}`,
    originalUrl: url.redirectURL,
    clicks: url.visitHistory.length,
    createdAt: new Date(url.createdAt).toLocaleDateString(),
  }));

  return res.render("index", {
    origin: `${req.protocol}://${req.get("host")}`,
    links,
    totalClicks: links.reduce((total, link) => total + link.clicks, 0),
  });
});

app.get("/health", (_req, res) => {
  res.json({ status: mongoose.connection.readyState === 1 ? "ok" : "connecting" });
});

app.get("/:shortId", async (req, res) => {
  const url = await Url.findOneAndUpdate(
    { shortId: req.params.shortId },
    { $push: { visitHistory: { timestamp: Date.now() } } },
    { new: true, projection: { redirectURL: 1 } }
  ).lean();

  if (!url) {
    return res.status(404).send("This short link does not exist.");
  }

  return res.redirect(302, url.redirectURL);
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API endpoint not found." });
});

app.use((error, req, res, _next) => {
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 500
    ? error.status
    : 500;
  if (status === 500) console.error(error);
  if (req.path.startsWith("/api/")) {
    const message = status === 413 ? "Request body is too large." : "Invalid JSON request body.";
    return res.status(status).json({
      error: status === 500 ? "Something went wrong. Please try again." : message,
    });
  }
  return res.status(status).send(
    status === 500 ? "Something went wrong. Please try again." : "Invalid request."
  );
});

async function start() {
  await mongoose.connect(MONGODB_URI);
  app.listen(PORT, () => {
    console.log(`URL shortener listening on http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Could not connect to MongoDB:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { app, start };
