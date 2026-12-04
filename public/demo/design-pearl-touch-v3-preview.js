import * as ui from "/js/panel-ui.js";

const app = document.querySelector("#app");
const decode = (doc) => ({ slug: doc.name.split("/").pop(), ...Object.fromEntries(Object.entries(doc.fields || {}).map(([key, value]) =>
  [key, value.stringValue ?? value.booleanValue ?? (value.integerValue !== undefined ? Number(value.integerValue) : value.doubleValue ?? null)])) });
const get = async (path) => {
  const response = await fetch(`/__local/documents/${path}`);
  if (!response.ok) throw new Error("Ten podgląd wymaga uruchomionej lokalnej aplikacji.");
  return response.json();
};
let studio;
let announcements;
let currentScreen = "home";
let preferredScreen = new URLSearchParams(location.search).get("screen") || "home";
const notice = () => {
  let message = document.querySelector(".design-notice");
  if (!message) {
    message = document.createElement("p");
    message.className = "design-notice";
    message.setAttribute("role", "status");
    document.body.append(message);
  }
  message.textContent = "To podgląd wyglądu — dane nie zostały zapisane.";
  setTimeout(() => message.remove(), 3500);
};
function show(screen) {
  if (["wellness", "mineral", "aloe", "atelier"].includes(document.documentElement.dataset.theme) && screen !== "home") {
    notice();
    return;
  }
  preferredScreen = screen;
  if (!studio) return;
  currentScreen = screen;
  const header = document.createElement("header");
  header.className = "design-header";
  const brand = document.createElement("button");
  brand.className = "design-brand";
  brand.type = "button";
  const mark = document.createElement("img");
  mark.src = "/demo/tapin-touch-icon-v3.svg";
  mark.alt = "";
  const wordmark = document.createElement("img");
  wordmark.src = "/demo/tapin-touch-wordmark-v3.svg";
  wordmark.alt = "Tapin";
  wordmark.className = "brand-wordmark";
  brand.append(mark, wordmark);
  brand.addEventListener("click", () => show("home"));
  const label = document.createElement("span");
  label.textContent = ["wellness", "mineral", "aloe", "atelier"].includes(document.documentElement.dataset.theme) ? "Podgląd · wellness" : "Podgląd";
  header.append(brand, label);
  let content;
  if (screen === "new") content = ui.screenNew({ studio, todayIso: new Date().toISOString().slice(0, 10), onSave: notice, onPreview: notice, onBack: () => show("home") });
  else if (screen === "board") content = ui.screenBoard({ studio, host: "tapin.app", onSave: notice, onPreview: notice, onRestoreHistory: notice, onWhatsApp: notice, onPoster: notice });
  else if (screen === "stats") content = ui.screenStats({ studio, announcements, onOpenStanding: notice, onOpenAnnouncement: notice });
  else if (screen === "login") content = ui.screenSignedOut({ onSignIn: notice, onSwitch: notice });
  else content = ui.screenStart({ studio, announcements, host: "tapin.app", onOpen: () => show("new"), onNew: () => show("new"), onBoard: () => show("board"), onStats: () => show("stats"),
    onToggleStanding: async (visible) => { studio.standingOnBoard = visible; show("home"); },
    onToggleBoard: async (entry, visible) => { entry.visibility = visible ? "live" : "off"; show("home"); },
  });
  // Interactions are local DOM only; never attach real persistence callbacks.
  if (document.documentElement.dataset.theme === "atelier" && screen === "home") {
    const overview = document.createElement("section");
    overview.className = "atelier-overview";
    overview.setAttribute("aria-label", "Studio, statystyki i nowe ogłoszenie");
    overview.append(content.querySelector(".studio-head"), content.querySelector(".stats-strip"));
    content.querySelector(".actions")?.remove();
    content.prepend(overview);
    content.querySelectorAll(".tile-wrap").forEach((card, index) => {
      card.style.setProperty("--card-order", `'${String(index + 1).padStart(2, "0")}'`);
    });
  }
  if (["blue", "porcelain"].includes(document.documentElement.dataset.theme) && screen === "home") {
    const overview = document.createElement("section");
    overview.className = "blue-overview";
    overview.setAttribute("aria-label", "Studio i statystyki");
    overview.append(content.querySelector(".studio-head"), content.querySelector(".stats-strip"));
    content.prepend(overview);
  }
  if (["iris", "mist", "rose", "blue", "porcelain", "wellness", "mineral", "aloe"].includes(document.documentElement.dataset.theme) && screen === "home") {
    const actions = content.querySelector(".actions");
    const firstCard = content.querySelector(".tile-wrap");
    if (actions && firstCard) content.insertBefore(actions, firstCard);
  }
  content.addEventListener("submit", (event) => { event.preventDefault(); event.stopImmediatePropagation(); notice(); }, true);
  const nav = ui.bottomNav({ active: screen === "new" ? "new" : screen === "home" ? "start" : "more", onStart: () => show("home"), onNew: () => show("new"), onMore: () => show("stats"), onRefresh: () => show(currentScreen) });
  content.querySelectorAll('.board-toggle').forEach(label => {
    const input = label.querySelector('input');
    [...label.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).forEach(node => node.remove());
    const status = document.createElement('span');
    status.className = 'visibility-state';
    status.textContent = input.checked ? 'Widoczne' : 'Ukryte';
    label.append(status);
    input.setAttribute('aria-label', input.getAttribute('aria-label') + ' — widoczność');
    if (input.disabled && input.checked) label.title = 'Na tablicy musi pozostać przynajmniej jedna widoczna pozycja.';
  });
  app.replaceChildren(header, content, nav);
  window.scrollTo(0, 0);
}
window.addEventListener("message", (event) => {
  if (event.origin === location.origin && event.source === parent && event.data?.type === "design-screen" &&
      ["home", "new", "board", "stats", "login"].includes(event.data.screen)) show(event.data.screen);
});
try {
  const [studioDoc, collection] = await Promise.all([get("studios/pilates"), get("studios/pilates/announcements")]);
  studio = decode(studioDoc);
  announcements = (collection.documents || []).map(decode);
  show(preferredScreen);
} catch (error) {
  app.textContent = error.message;
}
