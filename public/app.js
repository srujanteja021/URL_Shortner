const form = document.querySelector("#shorten-form");
const input = document.querySelector("#url-input");
const submitButton = document.querySelector("#submit-button");
const formMessage = document.querySelector("#form-message");
const resultCard = document.querySelector("#result-card");
const shortLink = document.querySelector("#short-link");
const copyButton = document.querySelector("#copy-button");
const linksContainer = document.querySelector("#links-container");

function shortUrl(path) {
  return new URL(path, window.location.origin).toString();
}

function showMessage(message) {
  formMessage.textContent = message;
}

async function requestJson(path, options) {
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "The request could not be completed.");
  }
  return data;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Just now";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function createLinkRow(url) {
  const row = document.createElement("article");
  row.className = "link-row";

  const short = document.createElement("a");
  short.className = "short-url";
  short.href = url.shortPath;
  short.target = "_blank";
  short.rel = "noopener noreferrer";
  short.textContent = shortUrl(url.shortPath);

  const original = document.createElement("a");
  original.className = "original-url";
  original.href = url.originalUrl;
  original.target = "_blank";
  original.rel = "noopener noreferrer";
  original.title = url.originalUrl;
  original.textContent = url.originalUrl;

  const clicks = document.createElement("span");
  clicks.className = "click-count";
  clicks.textContent = `${url.clicks} ${url.clicks === 1 ? "click" : "clicks"}`;

  const created = document.createElement("time");
  created.className = "created-date";
  created.dateTime = url.createdAt;
  created.textContent = formatDate(url.createdAt);

  row.append(short, original, clicks, created);
  return row;
}

function renderLinks(urls) {
  linksContainer.replaceChildren();

  document.querySelector("#total-links").textContent = urls.length.toLocaleString();
  document.querySelector("#total-clicks").textContent = urls
    .reduce((total, url) => total + url.clicks, 0)
    .toLocaleString();
  document.querySelector("#link-count").textContent = `${urls.length} ${urls.length === 1 ? "link" : "links"}`;

  if (urls.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    emptyState.textContent = "Your links will show up here after you create one.";
    linksContainer.append(emptyState);
    return;
  }

  const header = document.createElement("div");
  header.className = "link-row list-header";
  ["Short link", "Destination", "Clicks", "Created"].forEach((label) => {
    const cell = document.createElement("span");
    cell.textContent = label;
    header.append(cell);
  });
  linksContainer.append(header, ...urls.map(createLinkRow));
}

async function loadLinks() {
  linksContainer.replaceChildren();
  const loading = document.createElement("div");
  loading.className = "loading-state";
  loading.setAttribute("role", "status");
  loading.textContent = "Loading your links…";
  linksContainer.append(loading);

  try {
    const data = await requestJson("/api/urls");
    renderLinks(data.urls);
  } catch (error) {
    linksContainer.replaceChildren();
    const message = document.createElement("div");
    message.className = "error-state";
    message.textContent = error.message;
    linksContainer.append(message);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage("");
  resultCard.hidden = true;
  submitButton.disabled = true;
  submitButton.firstElementChild.textContent = "Creating link…";

  try {
    const data = await requestJson("/api/urls", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: input.value }),
    });

    shortLink.href = data.shortPath;
    shortLink.textContent = shortUrl(data.shortPath);
    resultCard.hidden = false;
    input.value = "";
    await loadLinks();
  } catch (error) {
    showMessage(error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.firstElementChild.textContent = "Shorten link";
  }
});

copyButton.addEventListener("click", async () => {
  const value = shortLink.href;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
    } else {
      const temporaryInput = document.createElement("textarea");
      temporaryInput.value = value;
      temporaryInput.style.position = "fixed";
      temporaryInput.style.opacity = "0";
      document.body.append(temporaryInput);
      temporaryInput.select();
      const copied = document.execCommand("copy");
      temporaryInput.remove();
      if (!copied) throw new Error("Copy failed");
    }
    copyButton.textContent = "Copied!";
    window.setTimeout(() => { copyButton.textContent = "Copy link"; }, 1600);
  } catch {
    copyButton.textContent = "Copy unavailable";
    window.setTimeout(() => { copyButton.textContent = "Copy link"; }, 2000);
  }
});

loadLinks();
