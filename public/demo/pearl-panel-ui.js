// Owner panel screens, built to match the approved panel mockup one to one.
//
// Every function here takes data and callbacks and returns a DOM element.
// Nothing in this file talks to Firebase, which is what makes each screen
// testable in a browser with sample data and no account.

const version = new URL(import.meta.url).search;
const { COLOURS, DEFAULT_LOOK, LAYOUTS, colourValue, drawPoster, loadArt, loadImage, resolveLayout } = await import(
  `/demo/pearl-poster.js${version}`
);
const { SIGNUP_DEFAULTS, slugify, isStandingOnBoard, hasStandingContent } = await import(
  `/js/studio.js${version}`,
);
const { formatPrice, priceAmount } = await import(`/js/price.js${version}`);
const {
  formatDate,
  isCurrent,
  isDraft,
  isOnBoard,
  boardFullMessage,
  homeAnnouncement,
  canRemoveBoardItem,
} = await import(`/js/dates.js${version}`);
const { signupsSoon, signupsSoonLabel } = await import(`/js/week.js${version}`);
const { DURATIONS, WEEKDAYS, composeWhenText, emptySlot, normaliseTime24, parseSlots, slotsToJson, scheduleDrafts, addWeeklyClass, assignLessonColours } = await import(
  `/js/when.js${version}`,
);

// Tiny DOM helper: el("p", { className: "sub" }, "text", child, ...)
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "className") node.className = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key in node && typeof value !== "string") node[key] = value;
    else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

// In-app confirm instead of the browser dialog — same colours as the panel.
export function askConfirm({ title, body, confirmLabel = "Tak", cancelLabel = "Anuluj", danger = false }) {
  return new Promise((resolve) => {
    const backdrop = el("div", { className: "modal-backdrop", role: "dialog", "aria-modal": "true" });
    const finish = (value) => {
      backdrop.remove();
      resolve(value);
    };
    const ok = el(
      "button",
      { className: danger ? "btn danger" : "btn main", type: "button", onClick: () => finish(true) },
      confirmLabel,
    );
    const cancel = el("button", { className: "btn third", type: "button", onClick: () => finish(false) }, cancelLabel);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) finish(false);
    });
    backdrop.append(
      el(
        "div",
        { className: "modal-card" },
        el("h2", {}, title),
        body ? el("p", { className: "sub" }, body) : null,
        el("div", { className: "actions" }, ok, cancel),
      ),
    );
    document.body.append(backdrop);
    ok.focus();
  });
}

export function topbar({ back, onBack, onHome, onRefresh, onAccount }) {
  const homeIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  homeIcon.setAttribute("class", "home-icon");
  homeIcon.setAttribute("viewBox", "0 0 24 24");
  homeIcon.setAttribute("width", "18");
  homeIcon.setAttribute("height", "18");
  homeIcon.setAttribute("aria-hidden", "true");
  const roof = document.createElementNS("http://www.w3.org/2000/svg", "path");
  roof.setAttribute("fill", "currentColor");
  roof.setAttribute(
    "d",
    "M12 3.2 3.5 10.2a1 1 0 0 0-.3.7V20a1 1 0 0 0 1 1h5.2a.8.8 0 0 0 .8-.8V15a1 1 0 0 1 1-1h1.6a1 1 0 0 1 1 1v5.2a.8.8 0 0 0 .8.8H19.8a1 1 0 0 0 1-1v-9.1a1 1 0 0 0-.3-.7L12 3.2z",
  );
  homeIcon.append(roof);

  const refreshIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  refreshIcon.setAttribute("class", "refresh-icon");
  refreshIcon.setAttribute("viewBox", "0 0 24 24");
  refreshIcon.setAttribute("width", "18");
  refreshIcon.setAttribute("height", "18");
  refreshIcon.setAttribute("aria-hidden", "true");
  const arc = document.createElementNS("http://www.w3.org/2000/svg", "path");
  arc.setAttribute("fill", "none");
  arc.setAttribute("stroke", "currentColor");
  arc.setAttribute("stroke-width", "1.9");
  arc.setAttribute("stroke-linecap", "round");
  arc.setAttribute("d", "M20 12a8 8 0 1 1-2.6-5.9");
  const arrow = document.createElementNS("http://www.w3.org/2000/svg", "path");
  arrow.setAttribute("fill", "none");
  arrow.setAttribute("stroke", "currentColor");
  arrow.setAttribute("stroke-width", "1.9");
  arrow.setAttribute("stroke-linecap", "round");
  arrow.setAttribute("stroke-linejoin", "round");
  arrow.setAttribute("d", "M20 3.6V8h-4.4");
  refreshIcon.append(arc, arrow);

  const accountIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  accountIcon.setAttribute("class", "account-icon");
  accountIcon.setAttribute("viewBox", "0 0 24 24");
  accountIcon.setAttribute("width", "18");
  accountIcon.setAttribute("height", "18");
  accountIcon.setAttribute("aria-hidden", "true");
  const head = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  head.setAttribute("cx", "12");
  head.setAttribute("cy", "8");
  head.setAttribute("r", "3.2");
  head.setAttribute("fill", "currentColor");
  const body = document.createElementNS("http://www.w3.org/2000/svg", "path");
  body.setAttribute("fill", "currentColor");
  body.setAttribute("d", "M5.5 19.2c.7-3.2 3.4-5.2 6.5-5.2s5.8 2 6.5 5.2a1 1 0 0 1-1 1.3H6.5a1 1 0 0 1-1-1.3z");
  accountIcon.append(head, body);

  return el(
    "div",
    { className: "topbar" },
    back ? el("button", { className: "back", type: "button", onClick: onBack }, "← Wstecz") : el("span"),
    el(
      "div",
      { className: "topbar-right" },
      onRefresh
        ? el(
            "button",
            {
              className: "refresh",
              type: "button",
              title: "Odśwież aplikację",
              "aria-label": "Odśwież aplikację",
              onClick: onRefresh,
            },
            refreshIcon,
          )
        : null,
      onHome
        ? el(
            "button",
            {
              className: "home",
              type: "button",
              title: "Ekran startowy",
              "aria-label": "Ekran startowy",
              onClick: onHome,
            },
            homeIcon,
          )
        : null,
      onAccount
        ? el(
            "button",
            {
              className: "account",
              type: "button",
              title: "Konto",
              "aria-label": "Konto",
              onClick: onAccount,
            },
            accountIcon,
          )
        : null,
    ),
  );
}

function plural(count, one, few, many) {
  const n = Math.abs(count);
  if (n === 1) return `${count} ${one}`;
  const last = n % 10;
  const tens = n % 100;
  if (last >= 2 && last <= 4 && !(tens >= 12 && tens <= 14)) return `${count} ${few}`;
  return `${count} ${many}`;
}

export function peopleWord(count) {
  return plural(count, "osoba idzie", "osoby idą", "osób idzie");
}

export function shareDialog({ prepare, text, textUrl }) {
  const previousFocus = document.activeElement;
  const dialog = el("dialog", { className: "share-dialog", "aria-labelledby": "share-heading" });
  const status = el("p", { className: "note", role: "status" }, "Przygotowuję plakat i tekst…");
  let data = null;
  let imageUrl = null;
  const send = el("button", { className: "btn main", type: "button", disabled: true }, "Wyślij na WhatsApp");
  const copy = el("button", { className: "btn second", type: "button", onClick: async () => {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = "Tekst skopiowany. Możesz wkleić go w WhatsAppie.";
    } catch (error) {
      console.error(error);
      caption.select();
      status.textContent = "Zaznaczony tekst możesz skopiować ręcznie.";
    }
  } }, "Kopiuj tekst");
  const caption = el("textarea", { className: "fld", readOnly: true, rows: 6, "aria-label": "Tekst wiadomości" }, text);
  const fallback = el("details", { className: "share-fallback" },
    el("summary", {}, "Brakuje tekstu w WhatsAppie?"), caption, copy);
  const download = el("a", { className: "btn second", hidden: true }, "Pobierz plakat");
  const preview = el("img", { className: "share-preview", alt: "Plakat do wysłania", hidden: true });
  dialog.append(el("h2", { id: "share-heading" }, "Plakat i tekst"), preview, status, send, download, fallback,
    el("button", { className: "btn third", type: "button", onClick: () => dialog.close() }, "Zamknij"));
  dialog.addEventListener("close", () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    dialog.remove();
    previousFocus?.focus();
  });
  send.addEventListener("click", async () => {
    if (!data) return;
    if (!navigator.canShare?.({ files: data.files })) {
      window.open(textUrl, "_blank", "noopener");
      return;
    }
    send.disabled = true;
    try {
      await navigator.share(data);
      status.textContent = "Plakat i tekst przekazane do udostępniania.";
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error(error);
        status.textContent = "Nie udało się udostępnić. Możesz pobrać plakat i skopiować tekst poniżej.";
        download.hidden = false;
        fallback.open = true;
      }
    } finally {
      send.disabled = false;
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  prepare().then((prepared) => {
    if (!dialog.isConnected) return;
    data = prepared;
    imageUrl = URL.createObjectURL(data.files[0]);
    preview.src = imageUrl;
    preview.hidden = false;
    download.href = imageUrl;
    download.download = data.files[0].name;
    send.disabled = false;
    status.textContent = "W oknie udostępniania wybierz WhatsApp.";
    if (!navigator.canShare?.({ files: data.files })) {
      download.hidden = false;
      fallback.open = true;
      send.textContent = "Otwórz WhatsApp";
      status.textContent = "Pobierz plakat i dołącz go w WhatsAppie. Tekst jest przygotowany.";
    }
  }).catch((error) => {
    console.error(error);
    status.textContent = "Nie udało się przygotować plakatu. Zamknij to okno i spróbuj ponownie.";
  });
}

function viewsWord(count) {
  return plural(count, "wejście", "wejścia", "wejść");
}

function shortDate(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pl-PL", { day: "numeric", month: "long" });
}

function whenLine(announcement) {
  const parts = [];
  if (announcement.whenText) parts.push(announcement.whenText);
  if (announcement.signupsUntil) parts.push(`zapisy do ${formatDate(announcement.signupsUntil)}`);
  return parts.join(" · ");
}

// ---------------------------------------------------------------- screen 1

export function bottomNav({ active = "start", onStart, onNew, onMore, onRefresh }) {
  const icon = (paths, { stroke = false } = {}) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "bottom-nav-icon");
    svg.setAttribute("aria-hidden", "true");
    for (const d of paths) {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      if (stroke) {
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("stroke-width", "2");
        path.setAttribute("stroke-linecap", "round");
        path.setAttribute("stroke-linejoin", "round");
      } else {
        path.setAttribute("fill", "currentColor");
      }
      svg.append(path);
    }
    return svg;
  };

  const item = (key, label, glyph, onClick) =>
    el(
      "button",
      {
        className: `bottom-nav-item${active === key ? " on" : ""}`,
        type: "button",
        onClick,
      },
      glyph,
      el("span", {}, label),
    );

  return el(
    "nav",
    { className: "bottom-nav", "aria-label": "Menu" },
    item(
      "start",
      "Start",
      icon(["M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-10.5z"]),
      onStart,
    ),
    item("new", "Nowe", icon(["M12 5v14M5 12h14"], { stroke: true }), onNew),
    item("refresh", "Odśwież", icon(["M20 12a8 8 0 1 1-2.6-5.9", "M20 3.6V8h-4.4"], { stroke: true }), onRefresh),
    item(
      "more",
      "Więcej",
      icon(["M5 10.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zm7 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"]),
      onMore,
    ),
  );
}

export function screenPublished({ boardUrl, onHome, onWhatsApp }) {
  return el(
    "div",
    { className: "screen" },
    el("div", { className: "toast-card" },
      el("h1", {}, "Opublikowane"),
      el("p", { className: "sub" }, `Widać na ${boardUrl.replace(/^https?:\/\//, "")}`),
      onWhatsApp
        ? el("button", { className: "btn main", type: "button", onClick: onWhatsApp }, "Wyślij na WhatsApp")
        : null,
      el(
        "button",
        { className: onWhatsApp ? "btn second" : "btn main", type: "button", onClick: onHome },
        "Wróć na start",
      ),
    ),
  );
}

export function screenMore({
  studio,
  onHistory,
  onStudio,
  onStats,
}) {
  const initial = (studio?.name || "•").trim().charAt(0).toUpperCase() || "•";
  const card = (letter, title, sub, onClick) =>
    el(
      "button",
      { className: "more-card", type: "button", onClick },
      el("span", { className: "more-card-mark", "aria-hidden": "true" }, letter),
      el("span", { className: "more-card-text" }, el("strong", {}, title), el("span", {}, sub)),
    );

  return el(
    "div",
    { className: "screen screen-more" },
    el("h1", {}, "Więcej"),
    el("p", { className: "more-studio" }, studio?.name || "Studio"),
    el(
      "div",
      { className: "more-grid" },
      card("H", "Historia", "Archiwum i szkice", onHistory),
      card("↗", "Wejścia", "Wykres i liczby", onStats),
      card(initial, "Konto", "Logo, nazwa, wyloguj", onStudio),
    ),
  );
}

export function screenHistory({ announcements, onOpen }) {
  const drafts = announcements.filter((entry) => isDraft(entry));
  const off = announcements.filter(
    (entry) => !isDraft(entry) && isCurrent(entry) && !isOnBoard(entry),
  );
  const archive = announcements.filter((entry) => !isDraft(entry) && !isCurrent(entry));

  const row = (announcement, badge) =>
    el(
      "button",
      { className: "tile", type: "button", onClick: () => onOpen(announcement) },
      el("span", { className: "tag" }, badge),
      el("h2", {}, announcement.title),
      el("p", { className: "meta" }, announcement.whenText || " "),
    );

  return el(
    "div",
    { className: "screen screen-history" },
    el("h1", {}, "Historia"),
    el("p", { className: "sub" }, "Szkice, zdjęte i archiwum."),
    drafts.length ? el("span", { className: "section-label" }, "Szkice") : null,
    drafts.map((entry) => row(entry, "Szkic")),
    off.length ? el("span", { className: "section-label" }, "Niewidoczne") : null,
    off.map((entry) => row(entry, "Niewidoczna")),
    archive.length ? el("span", { className: "section-label" }, "Archiwum") : null,
    archive.map((entry) => row(entry, "Archiwum")),
    !drafts.length && !off.length && !archive.length
      ? el("p", { className: "empty" }, "Tu pojawią się szkice i historia.")
      : null,
  );
}

export function screenStart({
  studio,
  announcements,
  host,
  onOpen,
  onNew,
  onBoard,
  onToggleBoard,
  onToggleStanding,
  onStats,
}) {
  const featured = homeAnnouncement(announcements);
  const standingOn = isStandingOnBoard(studio);
  const standingHas = hasStandingContent(studio);
  const soon = announcements.filter((entry) => isOnBoard(entry) && signupsSoon(entry));
  const views = Number(studio.views ?? 0);
  const weekViews = Number(studio.viewsWeek ?? 0);
  const going = featured ? Number(featured.goingCount ?? 0) : 0;
  const changeBoardToggle = async (event, save) => {
    const input = event.target;
    const toggles = [...input.closest(".screen-start").querySelectorAll(".board-toggle input")];
    const disabled = toggles.map((toggle) => toggle.disabled);
    toggles.forEach((toggle) => { toggle.disabled = true; });
    try {
      await save(input.checked);
    } catch (error) {
      input.checked = !input.checked;
      console.error(error);
    } finally {
      toggles.forEach((toggle, index) => { toggle.disabled = disabled[index]; });
    }
  };

  const mark = studio.logoData
    ? el("img", { className: "studio-mark", src: studio.logoData, alt: "" })
    : null;

  const statTile = (value, label) => el(
    "button",
    { className: "stat-tile", type: "button", onClick: onStats },
    el("strong", {}, String(value)),
    el("span", {}, label),
  );
  const stats = el(
    "div",
    { className: "stats-strip" },
    statTile(views, "Łącznie"),
    statTile(weekViews, "Ten tydzień"),
    statTile(going, "Zapisy"),
  );

  const standingPrice = formatPrice(studio.standingPrice);
  const standingMeta = [standingPrice, "bez „Idę”"].filter(Boolean).join(" · ");

  const standingToggle =
    standingHas && onToggleStanding
      ? el(
          "label",
          { className: "board-toggle", onClick: (event) => event.stopPropagation() },
          el("input", {
            type: "checkbox",
            role: "switch",
            "aria-label": "Wizytówka na tablicy",
            checked: standingOn,
            disabled: standingOn && !canRemoveBoardItem(false, announcements),
            onChange: (event) => changeBoardToggle(event, onToggleStanding),
          }),
          standingOn ? "Na tablicy" : "Poza tablicą",
        )
      : null;

  const standingTile = el(
    "div",
    { className: "tile-wrap" },
    el(
      "div",
      { className: `tile tile-hero${standingOn && standingHas ? "" : " tile-off"}` },
      el("div", { className: "tile-heading" },
        el("span", { className: "kind-label" }, "Wizytówka"),
        standingToggle || el("span", { className: "tag" }, "Pusta")),
      el("h2", {}, standingHas ? studio.standingTitle || "Co u nas teraz" : "Brak treści"),
      studio.standingText ? el("p", { className: "tile-description" }, studio.standingText) : null,
      el(
        "p",
        { className: "meta" },
        standingHas ? standingMeta : "Uzupełnij tekst i plakat",
      ),
      el("button", { className: "btn second tile-cta", type: "button", onClick: onBoard }, "Edytuj wizytówkę"),
    ),
  );

  let announcementTile;
  if (featured) {
    const onBoardNow = isOnBoard(featured);
    const goingCount = Number(featured.goingCount ?? 0);
    const price = formatPrice(featured.price);
    const until = featured.signupsUntil ? `do ${formatDate(featured.signupsUntil)}` : "";
    const statusTag = isDraft(featured)
      ? "Szkic"
      : onBoardNow
        ? "Na tablicy"
        : !isCurrent(featured)
          ? "Wygasło"
          : "Poza tablicą";
    const meta = [
      featured.whenText,
      price,
      featured.signupsEnabled !== false ? peopleWord(goingCount) : "bez zapisów",
    ]
      .filter(Boolean)
      .join(" · ");

    const annToggle =
      onToggleBoard && isCurrent(featured) && !isDraft(featured)
        ? el(
            "label",
            { className: "board-toggle", onClick: (event) => event.stopPropagation() },
            el("input", {
              type: "checkbox",
              role: "switch",
              "aria-label": "Ogłoszenie na tablicy",
              checked: onBoardNow,
              disabled: onBoardNow && !canRemoveBoardItem(standingOn && standingHas, announcements, featured.slug),
              onChange: (event) => changeBoardToggle(event, (wantOn) => onToggleBoard(featured, wantOn)),
            }),
            onBoardNow ? "Na tablicy" : "Poza tablicą",
          )
        : null;

    announcementTile = el(
      "div",
      { className: "tile-wrap" },
      el(
        "div",
        { className: "tile" },
        el("div", { className: "tile-heading" },
          el("span", { className: "kind-label" }, "Ogłoszenie"),
          annToggle || el("span", { className: "tag" }, statusTag)),
        el("h2", {}, featured.title),
        featured.body ? el("p", { className: "tile-description" }, featured.body) : null,
        el("p", { className: "meta" }, meta),
        el(
          "div",
          { className: "tile-foot" },
          until ? el("span", {}, until) : el("span"),
        ),
        el(
          "button",
          { className: "btn second tile-cta", type: "button", onClick: () => onOpen(featured) },
          "Edytuj ogłoszenie",
        ),
      ),
    );
  } else {
    announcementTile = el(
      "div",
      { className: "tile-wrap" },
      el(
        "div",
        { className: "tile" },
        el("span", { className: "kind-label" }, "Ogłoszenie"),
        el("span", { className: "tag" }, "Brak"),
        el("h2", {}, "Brak ogłoszenia"),
        el("p", { className: "meta" }, "Dodaj warsztat z zapisami"),
        el("button", { className: "btn second tile-cta", type: "button", onClick: onNew }, "Edytuj ogłoszenie"),
      ),
    );
  }

  return el(
    "div",
    { className: "screen screen-start" },
    el(
      "div",
      { className: "studio-head" },
      mark,
      el("div", {}, el("h1", {}, studio.name), el("p", { className: "sub" }, `${host}/${studio.slug}`)),
    ),
    stats,
    soon.length
      ? el(
          "p",
          { className: "note warn-note" },
          soon.length === 1
            ? `Uwaga: „${soon[0].title}” — ${signupsSoonLabel(soon[0]).toLowerCase()}.`
            : `Uwaga: ${soon.length} ogłoszenia mają koniec zapisów dziś lub jutro.`,
        )
      : null,
    announcementTile,
    standingTile,
    el(
      "div",
      { className: "actions" },
      el("button", { className: "btn main", type: "button", onClick: onNew }, "＋ Nowe ogłoszenie"),
    ),
  );
}

// ---------------------------------------------------------------- screen 2

function field(id, label, value, opts = {}) {
  const input = opts.multiline
    ? el("textarea", { id, className: "fld", maxLength: opts.max ?? 1000 }, value ?? "")
    : el("input", {
        id,
        className: "fld",
        type: opts.type ?? "text",
        value: value ?? "",
        maxLength: opts.max ?? 200,
        placeholder: opts.placeholder ?? "",
        required: opts.required ?? false,
        min: opts.min,
      });
  return [el("label", { className: "lbl", htmlFor: id }, label), input];
}

function check(id, label, checked) {
  return el(
    "label",
    { className: "check" },
    el("input", { id, type: "checkbox", checked: Boolean(checked) }),
    label,
  );
}

function layoutThumb(key, on, onPick) {
  const layout = LAYOUTS[key];
  const pane = el(
    "div",
    { className: "pane" },
    el("span", { className: "bar" }),
    el("span", { className: "bar small" }),
    el("span", { className: "dot" }),
  );
  if (layout.gradient || layout.solid) {
    pane.style.background = layout.gradient ? `linear-gradient(135deg, ${layout.gradient.join(", ")})` : layout.bg;
    pane.style.color = layout.ink;
  }
  if (layout.art) {
    pane.style.backgroundImage = `url("/art/art-${layout.art}.png")`;
    pane.style.backgroundSize = "cover";
    pane.style.backgroundPosition = "center";
  }
  return el(
    "button",
    { className: `thumb ${key}${on ? " on" : ""}`, type: "button", onClick: () => onPick(key) },
    pane,
    el("span", { className: "name" }, layout.name),
    el("span", { className: "kind" }, layout.relief ? "Styl aplikacji" : layout.art ? "Ilustracja" : layout.solid ? "Kolor" : "Gradient"),
  );
}

function normaliseLook(source = {}) {
  return {
    layout: resolveLayout(source.layout),
    colour: source.colour || DEFAULT_LOOK.colour,
    priceMode: source.priceMode === "text" ? "text" : "circle",
    inkColour: source.inkColour || "",
    scheduleStyle: ["table", "calendar"].includes(source.scheduleStyle) ? source.scheduleStyle : "agenda",
    headingColour: source.headingColour || "",
    headingBold: source.headingBold !== false,
    bodyBold: source.bodyBold !== false,
    backgroundColour: source.backgroundColour || "",
    customArt: source.customArt || "",
  };
}

async function wallpaperDataUrl(file) {
  if (!file || !file.size) throw new Error("Nie wybrano pliku.");
  const name = String(file.name || "").toLowerCase();
  const type = String(file.type || "").toLowerCase();
  if (name.endsWith(".heic") || name.endsWith(".heif") || type.includes("heic") || type.includes("heif")) {
    throw new Error("HEIC nie działa tutaj. Na iPhonie wybierz „Najbardziej kompatybilny” albo zapisz jako JPG.");
  }
  if (type && !type.startsWith("image/")) {
    throw new Error("To nie jest obrazek. Wgraj JPG, PNG albo WebP.");
  }
  if (!type && !/\.(jpe?g|png|webp)$/i.test(name)) {
    throw new Error("Wgraj JPG, PNG albo WebP.");
  }

  let image;
  const objectUrl = URL.createObjectURL(file);
  try {
    image = await loadImage(objectUrl);
  } catch (error) {
    console.error(error);
    throw new Error("Nie udało się odczytać obrazka. Spróbuj zwykłego JPG albo PNG.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
  if (!image?.width || !image?.height) {
    throw new Error("Plik jest pusty albo uszkodzony.");
  }

  const maxSide = 900;
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext("2d");
  context.fillStyle = "#F7F7F5";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.72, 0.58, 0.45, 0.32, 0.22]) {
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.length <= 80000) return data;
  }
  throw new Error("Plik jest za duży — wgraj mniejszy JPG albo PNG.");
}

function createLookPickers(initialLook, { onChange }) {
  let look = normaliseLook(initialLook);
  const thumbs = el("div", { className: "thumbs" });
  const swatches = el("div", { className: "swatches" });
  const inkSwatches = el("div", { className: "swatches ink-swatches" });
  const priceModes = el("div", { className: "mode-toggle", role: "group", "aria-label": "Sposób ceny" });
  const customArtNote = el("p", { className: "empty custom-art-note" });
  const fileInput = el("input", {
    type: "file",
    accept: "image/*",
    className: "file-input",
    hidden: true,
  });
  const pickArt = el("button", { className: "btn third", type: "button" }, "Własna tapeta");
  const clearArt = el("button", { className: "btn third", type: "button" }, "Usuń tapetę");
  const customArtRow = el("div", { className: "custom-art-row" }, pickArt, clearArt, fileInput, customArtNote);
  const palette = ["turkus", "granat", "lawenda", "śliwka", "krem", "grafit"];
  const paletteEntries = (selected) => [...new Set([...palette, ...(COLOURS[selected] ? [selected] : [])])].map((key) => [key, COLOURS[key]]);
  const customColour = el("input", { type: "color", "aria-label": "Własny kolor ceny" });
  const customInk = el("input", { type: "color", "aria-label": "Własny kolor tekstu" });
  const headingColour = el("input", { type: "color", "aria-label": "Kolor nagłówków" });
  const headingBold = el("input", { type: "checkbox" });
  const bodyBold = el("input", { type: "checkbox" });
  const customBackground = el("input", { type: "color", "aria-label": "Własny kolor tła" });

  const setLook = (patch) => {
    look = normaliseLook({ ...look, ...patch });
    render();
    onChange(look);
  };

  const syncCustomNote = () => {
    customArtNote.textContent = look.customArt ? "Własna tapeta włączona." : "Bez własnej tapety — layout z listy.";
    clearArt.disabled = !look.customArt;
  };

  const render = () => {
    customColour.value = colourValue(look.colour);
    customBackground.value = look.backgroundColour || LAYOUTS[look.layout].bg;
    customInk.value = look.inkColour ? colourValue(look.inkColour) : LAYOUTS[look.layout].ink;
    headingColour.value = look.headingColour ? colourValue(look.headingColour) : customInk.value;
    headingBold.checked = look.headingBold;
    bodyBold.checked = look.bodyBold;
    thumbs.replaceChildren(
      ...Object.keys(LAYOUTS).map((key) =>
        layoutThumb(key, key === look.layout, (picked) => setLook({ layout: picked, backgroundColour: "", customArt: "" })),
      ),
    );
    swatches.replaceChildren(
      ...paletteEntries(look.colour).map(([key, colour]) =>
        el("button", {
          className: `swatch${key === look.colour ? " on" : ""}`,
          type: "button",
          title: colour.name,
          "aria-label": colour.name,
          "aria-pressed": String(key === look.colour),
          style: `background:${colour.value}`,
          onClick: () => setLook({ colour: key }),
        }),
      ),
    );
    inkSwatches.replaceChildren(
      el(
        "button",
        {
          className: `swatch ink-auto${!look.inkColour ? " on" : ""}`,
          type: "button",
          title: "Auto (domyślny kolor layoutu)",
          onClick: () => setLook({ inkColour: "" }),
        },
        "A",
      ),
      ...paletteEntries(look.inkColour).map(([key, colour]) =>
        el("button", {
          className: `swatch${key === look.inkColour ? " on" : ""}`,
          type: "button",
          title: colour.name,
          "aria-label": colour.name,
          "aria-pressed": String(key === look.inkColour),
          style: `background:${colour.value}`,
          onClick: () => setLook({ inkColour: key }),
        }),
      ),
    );
    priceModes.replaceChildren(
      el(
        "button",
        {
          className: `mode-btn${look.priceMode !== "text" ? " on" : ""}`,
          type: "button",
          onClick: () => setLook({ priceMode: "circle" }),
        },
        "Cena jako kółko",
      ),
      el(
        "button",
        {
          className: `mode-btn${look.priceMode === "text" ? " on" : ""}`,
          type: "button",
          onClick: () => setLook({ priceMode: "text" }),
        },
        "Cena w tekście",
      ),
    );
    syncCustomNote();
  };

  pickArt.addEventListener("click", () => fileInput.click());
  customColour.addEventListener("input", () => setLook({ colour: customColour.value }));
  customInk.addEventListener("input", () => setLook({ inkColour: customInk.value }));
  headingColour.addEventListener("input", () => setLook({ headingColour: headingColour.value }));
  headingBold.addEventListener("change", () => setLook({ headingBold: headingBold.checked }));
  bodyBold.addEventListener("change", () => setLook({ bodyBold: bodyBold.checked }));
  customBackground.addEventListener("input", () => setLook({ backgroundColour: customBackground.value, layout: "solid", customArt: "" }));
  clearArt.addEventListener("click", () => setLook({ customArt: "" }));
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    fileInput.value = "";
    if (!file) return;
    pickArt.disabled = true;
    try {
      const data = await wallpaperDataUrl(file);
      setLook({ customArt: data, backgroundColour: "" });
    } catch (error) {
      console.error(error);
      customArtNote.textContent = error?.message || "Nie udało się wczytać tapety.";
    } finally {
      pickArt.disabled = false;
    }
  });

  const controls = el("div", { className: "look-controls" });
  const tabs = el("div", { className: "look-tabs", role: "tablist", "aria-label": "Wygląd plakatu" });
  const sections = [
    { key: "background", label: "Tło", nodes: [thumbs, el("label", { className: "custom-colour" }, "Własny kolor tła", customBackground), customArtRow] },
    { key: "text", label: "Tekst", nodes: [
      el("fieldset", { className: "type-settings" }, el("legend", {}, "Nagłówki"),
        el("label", { className: "custom-colour" }, "Kolor nagłówków", headingColour),
        el("label", { className: "check" }, headingBold, "Pogrubienie nagłówków"),
        el("button", { className: "btn third", type: "button", onClick: () => setLook({ headingColour: "" }) }, "Kolor jak treść")),
      el("fieldset", { className: "type-settings" }, el("legend", {}, "Treść"), inkSwatches,
        el("label", { className: "custom-colour" }, "Własny kolor treści", customInk),
        el("label", { className: "check" }, bodyBold, "Pogrubienie treści")),
    ] },
    { key: "price", label: "Cena", nodes: [priceModes, swatches, el("label", { className: "custom-colour" }, "Własny kolor ceny", customColour)] },
  ];
  const panels = sections.map((section, index) => el("div", {
    id: `look-panel-${section.key}`, className: "look-panel", role: "tabpanel",
    "aria-labelledby": `look-tab-${section.key}`, hidden: index !== 0,
  }, section.nodes));
  const selectTab = (index) => {
    [...tabs.children].forEach((tab, item) => {
      tab.setAttribute("aria-selected", String(item === index));
      tab.tabIndex = item === index ? 0 : -1;
      panels[item].hidden = item !== index;
    });
  };
  sections.forEach((section, index) => tabs.append(el("button", {
    id: `look-tab-${section.key}`, type: "button", role: "tab", tabIndex: index === 0 ? 0 : -1,
    "aria-controls": `look-panel-${section.key}`, "aria-selected": String(index === 0),
    onClick: () => selectTab(index),
    onKeydown: (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === "Home" ? 0 : event.key === "End" ? 2 : (index + (event.key === "ArrowRight" ? 1 : 2)) % 3;
      selectTab(next);
      tabs.children[next].focus();
    },
  }, section.label)));
  controls.append(tabs, ...panels);
  render();
  return {
    getLook: () => look,
    setLook,
    render,
    nodes: {
      controls,
      thumbs,
      swatches,
      inkLabel: el("label", { className: "lbl" }, "Kolor tekstu"),
      inkSwatches,
      priceLabel: el("label", { className: "lbl" }, "Cena na plakacie"),
      priceModes,
      customLabel: el("label", { className: "lbl" }, "Tapeta"),
      customArtRow,
      colourLabel: el("label", { className: "lbl" }, "Kolor ceny"),
      layoutLabel: el("label", { className: "lbl" }, "Układ"),
    },
  };
}

function createLivePoster({ canvas, getStudio, getFields }) {
  const renderedCanvas = document.createElement("canvas");
  let logo = null;
  let customImage = null;
  let customKey = "";
  let timer = 0;
  let generation = 0;

  const redraw = async () => {
    const mine = ++generation;
    await document.fonts.ready;
    const studioInfo = getStudio() || {};
    const fields = getFields();
    if (!logo && studioInfo.logoData) {
      try {
        logo = await loadImage(studioInfo.logoData);
      } catch (error) {
        console.error(error);
        logo = null;
      }
    }

    let artImage = null;
    if (fields.customArt) {
      if (fields.customArt !== customKey) {
        customKey = fields.customArt;
        try {
          customImage = await loadImage(fields.customArt);
        } catch (error) {
          console.error(error);
          customImage = null;
        }
      }
      artImage = customImage;
    } else {
      customKey = "";
      artImage = await loadArt(fields.layout);
    }
    if (mine !== generation) return;

    const logoScale = Number(studioInfo.logoScale);
    drawPoster(renderedCanvas, fields, studioInfo.name || "", { layout: fields.layout, colour: fields.colour }, {
      logo,
      artImage,
      priceMode: fields.priceMode === "text" ? "text" : "circle",
      inkColour: fields.inkColour || "",
      deadlineText: fields.signupsUntil ? formatDate(fields.signupsUntil) : "",
      priceText: formatPrice(fields.price),
      logoScale: Number.isFinite(logoScale) ? logoScale : undefined,
      logoOffsetX: studioInfo.logoOffsetX,
      logoOffsetY: studioInfo.logoOffsetY,
    });
    if (canvas.width !== renderedCanvas.width) canvas.width = renderedCanvas.width;
    if (canvas.height !== renderedCanvas.height) canvas.height = renderedCanvas.height;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(renderedCanvas, 0, 0);
  };

  const schedule = () => {
    generation++;
    clearTimeout(timer);
    timer = setTimeout(() => {
      redraw().catch((error) => console.error(error));
    }, 200);
  };

  return { redraw, schedule };
}

function viewsChart({ announcements, includeStudio = null }) {
  const rows = [];
  if (includeStudio) {
    rows.push({
      label: includeStudio.name || "Studio",
      value: Number(includeStudio.views ?? 0),
    });
  }
  for (const entry of announcements) {
    rows.push({ label: entry.title || "Ogłoszenie", value: Number(entry.views ?? 0) });
  }
  if (!rows.length) return el("p", { className: "empty" }, "Brak danych o wejściach.");
  const max = Math.max(0, ...rows.map((row) => row.value));

  return el(
    "div",
    { className: "views-chart" },
    max <= 0
      ? el("p", { className: "empty" }, "Jeszcze nikt nie otworzył tych ogłoszeń.")
      : null,
    ...rows.map((row) =>
      el(
        "div",
        { className: "views-chart-row" },
        el("span", { className: "views-chart-label" }, row.label),
        el(
          "div",
          { className: "views-chart-track" },
          el("div", {
            className: "views-chart-bar",
            style: `width:${max ? Math.max(2, (row.value / max) * 100) : 0}%`,
          }),
        ),
        el("span", { className: "views-chart-value" }, String(row.value)),
      ),
    ),
  );
}

function periodRows(source) {
  return [
    { label: "Dziś", value: Number(source.viewsDay ?? 0) },
    { label: "W tym tygodniu", value: Number(source.viewsWeek ?? 0) },
    { label: "W tym miesiącu", value: Number(source.viewsMonth ?? 0) },
    { label: "W tym roku", value: Number(source.viewsYear ?? 0) },
    { label: "Łącznie", value: Number(source.views ?? 0) },
  ];
}

function periodChart(rows) {
  const max = Math.max(0, ...rows.map((row) => row.value));
  return el(
    "div",
    { className: "views-chart views-chart-lg" },
    ...rows.map((row) =>
      el(
        "div",
        { className: "views-chart-row" },
        el("span", { className: "views-chart-label" }, row.label),
        el(
          "div",
          { className: "views-chart-track" },
          el("div", {
            className: "views-chart-bar",
            style: `width:${max ? Math.max(2, (row.value / max) * 100) : 0}%`,
          }),
        ),
        el("span", { className: "views-chart-value" }, String(row.value)),
      ),
    ),
  );
}

function announcementStatsLabel(entry) {
  const title = String(entry.title || "Ogłoszenie").trim() || "Ogłoszenie";
  const datePart = entry.signupsUntil
    ? `do ${formatDate(entry.signupsUntil)}`
    : entry.createdAt
      ? shortDate(entry.createdAt)
      : "";
  return datePart ? `${title} · ${datePart}` : title;
}

export function screenStats({ studio, announcements, onOpenStanding, onOpenAnnouncement }) {
  const list = [...announcements].sort((a, b) => Number(b.views ?? 0) - Number(a.views ?? 0));

  const standingTotal = Number(studio.views ?? 0);
  const standingButton = el(
    "button",
    {
      className: "stats-entry",
      type: "button",
      onClick: onOpenStanding,
    },
    el("span", { className: "stats-entry-title" }, "Wizytówka"),
    el("span", { className: "stats-entry-meta" }, "Tablica publiczna"),
    el("span", { className: "stats-entry-value" }, String(standingTotal)),
  );

  const annButtons = list.length
    ? list.map((entry) =>
        el(
          "button",
          {
            className: "stats-entry",
            type: "button",
            onClick: () => onOpenAnnouncement(entry),
          },
          el("span", { className: "stats-entry-title" }, entry.title || "Ogłoszenie"),
          el("span", { className: "stats-entry-meta" }, announcementStatsLabel(entry).includes(" · ")
            ? announcementStatsLabel(entry).split(" · ").slice(1).join(" · ")
            : "Bez daty"),
          el("span", { className: "stats-entry-value" }, String(Number(entry.views ?? 0))),
        ),
      )
    : [el("p", { className: "empty" }, "Brak ogłoszeń.")];

  return el(
    "div",
    { className: "screen screen-stats" },
    el("h1", {}, "Wejścia"),
    el("p", { className: "sub" }, "Kliknij pozycję, żeby zobaczyć dziś / tydzień / miesiąc / rok."),
    el("span", { className: "section-label" }, "Wizytówka"),
    standingButton,
    el("span", { className: "section-label" }, "Ogłoszenia"),
    ...annButtons,
  );
}

export function screenStatsDetail({ title, subtitle, source, onBack }) {
  return el(
    "div",
    { className: "screen screen-stats" },
    el("h1", {}, title),
    subtitle ? el("p", { className: "sub" }, subtitle) : null,
    periodChart(periodRows(source)),
    el("div", { className: "actions" }, el("button", { className: "btn third", type: "button", onClick: onBack }, "Wróć do listy")),
  );
}

function selectField(id, label, value, options) {
  const select = el("select", { id, className: "fld" });
  for (const option of options) {
    const node = el("option", { value: option.value }, option.label);
    if (String(option.value) === String(value)) node.selected = true;
    select.append(node);
  }
  return [el("label", { className: "lbl", htmlFor: id }, label), select];
}

function schedulePicker(getSlots, setSlots, lookEditor) {
  const drafts = scheduleDrafts(getSlots());
  const box = el("div", { className: "schedule-picker" });
  const mode = el("select", { className: "fld", "aria-label": "Rodzaj grafiku" },
    el("option", { value: "single" }, "Pojedyncze terminy"),
    el("option", { value: "weekly" }, "Grafik tygodniowy"));
  mode.value = getSlots().some((slot) => slot.weekly) ? "weekly" : "single";
  const style = el("select", { className: "fld", "aria-label": "Szablon tygodnia" },
    el("option", { value: "agenda" }, "Lista dni"),
    el("option", { value: "table" }, "Tabela na plakacie"),
    el("option", { value: "calendar" }, "Osobny grafik · kolorowa tabela"));
  style.value = lookEditor.getLook().scheduleStyle;
  const styleBox = el("label", { className: "lbl schedule-style" }, "Szablon tygodnia", style);
  style.addEventListener("change", () => {
    lookEditor.setLook({ scheduleStyle: style.value });
    refresh();
  });
  const days = el("fieldset", { className: "schedule-days" },
    el("legend", {}, "Wybierz dni zajęć"));
  const dayInputs = WEEKDAYS.map((day) => {
    const input = el("input", { type: "checkbox", onChange: (event) => {
      const slots = event.target.checked
        ? [...getSlots(), { day: day.value, time: "", minutes: "", weekly: true }]
        : getSlots().filter((slot) => slot.day !== day.value);
      slots.sort((a, b) => WEEKDAYS.findIndex((item) => item.value === a.day) - WEEKDAYS.findIndex((item) => item.value === b.day));
      setSlots(slots);
    } });
    days.append(el("label", { className: "check" }, input, day.label));
    return input;
  });
  const refresh = () => {
    lookEditor.nodes.controls.hidden = mode.value === "weekly" && style.value === "calendar";
    styleBox.hidden = mode.value !== "weekly";
    days.hidden = mode.value !== "weekly";
    mode.setCustomValidity(mode.value === "weekly" && !getSlots().length ? "Wybierz co najmniej jeden dzień zajęć." : "");
    dayInputs.forEach((input, index) => {
      input.checked = getSlots().some((slot) => slot.day === WEEKDAYS[index].value);
    });
  };
  mode.addEventListener("change", () => {
    setSlots(drafts.switchTo(mode.value, getSlots()));
    refresh();
  });
  box.append(mode, styleBox, days);
  refresh();
  return { node: box, refresh, isWeekly: () => mode.value === "weekly" };
}

function revealSlot(container, index) {
  const card = container.querySelectorAll(".slot")[index];
  if (!card) return;
  card.classList.add("slot-new");
  card.querySelector(".slot-title").textContent += " · Nowe zajęcia";
  const input = card.querySelector("input");
  input.focus({ preventScroll: true });
  input.scrollIntoView({ block: "center", behavior: "instant" });
  input.addEventListener("input", () => card.classList.remove("slot-new"), { once: true });
}

function slotCard(slot, index, { onUpdate, onRemove, canRemove, onAdd }) {
  const dayId = `f-day-${index}`;
  const timeId = `f-time-${index}`;
  const minutesId = `f-min-${index}`;
  const card = el("div", { className: "slot" });
  const [dayLabel, day] = selectField(dayId, "Dzień", slot.day, [
    { value: "", label: "Wybierz dzień" },
    ...WEEKDAYS.map((weekday) => ({ value: weekday.value, label: weekday.label })),
  ]);
  const [savedHour = "", savedMinute = ""] = normaliseTime24(slot.time).split(":");
  const options = (count) => Array.from({ length: count }, (_, number) => {
    const value = String(number).padStart(2, "0");
    return { value, label: value };
  });
  const [hourLabel, hour] = selectField(timeId, "Godzina · 24 h", savedHour, [
    { value: "", label: "—" }, ...options(24),
  ]);
  const [minuteLabel, minute] = selectField(`${timeId}-minute`, "Minuty", savedMinute, [
    { value: "", label: "—" }, ...options(60),
  ]);
  const titleId = `f-slot-title-${index}`;
  const title = el("input", { id: titleId, className: "fld", type: "text", value: slot.title || "", maxLength: 80, placeholder: "np. Reformer lub joga" });
  day.required = Boolean(slot.weekly);
  hour.required = minute.required = Boolean(slot.weekly || slot.time);
  const [minLabel, minutes] = selectField(
    minutesId,
    "Czas zajęć",
    slot.minutes || "",
    [{ value: "", label: "Wybierz czas" }, ...DURATIONS.map((item) => ({ value: String(item), label: `${item} min` }))],
  );
  const showPlaceholders = () => {
    for (const select of [day, hour, minute, minutes]) {
      select.classList.toggle("is-placeholder", select.value === "");
    }
  };
  for (const select of [day, hour, minute, minutes]) {
    select.addEventListener("wheel", () => select.blur(), { passive: true });
  }
  showPlaceholders();
  const sync = () => {
    showPlaceholders();
    hour.required = minute.required = Boolean(slot.weekly || hour.value || minute.value);
    onUpdate({ ...slot, title: title.value.trim(), day: day.value,
      time: hour.value && minute.value ? `${hour.value}:${minute.value}` : "",
      minutes: minutes.value });
  };
  title.addEventListener("input", sync);
  hour.addEventListener("change", () => {
    if (hour.value && !minute.value) minute.value = "00";
    sync();
  });
  day.addEventListener("change", sync);
  minute.addEventListener("change", sync);
  minutes.addEventListener("change", sync);
  card.append(
    el("p", { className: "slot-title" }, `Termin ${index + 1}`),
    el("label", { className: "lbl", htmlFor: titleId }, "Nazwa zajęć (opcjonalnie)"),
    title,
    dayLabel,
    day,
    el("div", { className: "time-picker" },
      el("div", {}, hourLabel, hour),
      el("div", {}, minuteLabel, minute)),
    minLabel,
    minutes,
  );
  if (slot.weekly && slot.day && onAdd) {
    card.append(el("button", { className: "btn second", type: "button", onClick: onAdd }, "Dodaj zajęcia w tym dniu"));
  }
  if (canRemove) {
    card.append(el("button", { className: "slot-remove", type: "button", onClick: onRemove }, "Usuń ten termin"));
  }
  return card;
}

function priceField(id, value) {
  const input = el("input", {
    id,
    className: "fld",
    type: "text",
    inputMode: "decimal",
    value: priceAmount(value),
    placeholder: "80",
    maxLength: 12,
  });
  return [
    el("label", { className: "lbl", htmlFor: id }, "Cena"),
    el("div", { className: "price-field" }, input, el("span", { className: "price-suffix" }, "zł")),
  ];
}

export function screenNew({
  existing,
  draft,
  todayIso,
  onSave,
  onPreview,
  onBack,
  canPublish = true,
  studio = null,
}) {
  const source = { ...SIGNUP_DEFAULTS, ...DEFAULT_LOOK, ...(draft ?? {}), ...(existing ?? {}) };
  if (draft && !existing) {
    source.signupsUntil = "";
    source.visibility = "live";
  }
  let slots = assignLessonColours(parseSlots(source));

  const form = el("form", { className: "screen", noValidate: false });
  const status = el("p", { className: "note", hidden: true });
  const slotsBox = el("div", { className: "slots" });
  const previewCanvas = el("canvas");
  const previewBox = el("div", { className: "preview live-preview" }, previewCanvas);
  const titleInput = el("input", {
    id: "f-title",
    className: "fld",
    type: "text",
    value: source.title ?? "",
    maxLength: 200,
    placeholder: "np. Warsztat oddechu",
    required: true,
  });
  const bodyInput = el("textarea", { id: "f-body", className: "fld", maxLength: 1000 }, source.body ?? "");
  const priceInput = el("input", {
    id: "f-price",
    className: "fld",
    type: "text",
    inputMode: "decimal",
    value: priceAmount(source.price),
    placeholder: "80",
    maxLength: 12,
  });

  let live = { schedule() {}, redraw: async () => {} };
  const lookEditor = createLookPickers(source, {
    onChange: () => live.schedule(),
  });

  const signupToggle = el("input", { id: "f-signups", type: "checkbox", checked: source.signupsEnabled !== false });

  const read = (visibility) => {
    const composed = composeWhenText(slots);
    const nextVisibility =
      visibility ||
      (existing
        ? source.visibility === "off"
          ? "off"
          : source.visibility === "draft"
            ? "draft"
            : "live"
        : "draft");
    const look = lookEditor.getLook();
    return {
      title: form.querySelector("#f-title").value,
      whenText: composed || (!source.whenSlots ? source.whenText : "") || "",
      whenSlots: slotsToJson(slots),
      body: form.querySelector("#f-body").value,
      price: priceAmount(form.querySelector("#f-price").value),
      signupsUntil: form.querySelector("#f-until")?.value || "",
      signupsEnabled: signupToggle.checked,
      buttonText: form.querySelector("#f-button")?.value || "",
      declineText: form.querySelector("#f-decline")?.value || "",
      askName: form.querySelector("#f-askname")?.checked !== false,
      doneText: form.querySelector("#f-done")?.value || "",
      layout: look.layout,
      colour: look.colour,
      priceMode: look.priceMode,
      inkColour: look.inkColour,
      backgroundColour: look.backgroundColour,
      scheduleStyle: ["table", "calendar"].includes(look.scheduleStyle) ? look.scheduleStyle : "agenda",
      headingColour: look.headingColour,
      headingBold: look.headingBold,
      bodyBold: look.bodyBold,
      customArt: look.customArt,
      visibility: nextVisibility,
    };
  };

  live = createLivePoster({
    canvas: previewCanvas,
    getStudio: () => studio,
    getFields: () => read(),
  });

  const schedule = schedulePicker(() => slots, (next) => {
    slots = next;
    renderSlots();
    live.schedule();
  }, lookEditor);
  const renderSlots = (focusIndex = null) => {
    schedule.refresh();
    slotsBox.replaceChildren(
      ...slots.map((slot, index) =>
        slotCard(slot, index, {
          onUpdate: (next) => {
            slots[index] = next;
            slots = assignLessonColours(slots);
            schedule.refresh();
            live.schedule();
          },
          onRemove: () => {
            slots = slots.filter((_, item) => item !== index);
            if (!slots.length && !schedule.isWeekly()) slots = [emptySlot()];
            renderSlots();
            live.schedule();
          },
          onAdd: () => {
            const day = slots[index].day;
            const addedIndex = slots.findLastIndex((slot) => slot.day === day) + 1;
            slots = addWeeklyClass(slots, day);
            renderSlots(addedIndex);
            live.schedule();
          },
          canRemove: slots.length > 1,
        }),
      ),
      el(
        "button",
        {
          className: "btn third",
          type: "button",
          onClick: () => {
            slots = [...slots, { ...emptySlot(), weekly: schedule.isWeekly() }];
            renderSlots(slots.length - 1);
            live.schedule();
          },
        },
        "Dodaj kolejny termin",
      ),
    );
    if (Number.isInteger(focusIndex)) revealSlot(slotsBox, focusIndex);
  };
  renderSlots();

  const signupFields = el(
    "div",
    {},
    field("f-button", "Napis na przycisku „tak”", source.buttonText, { max: 30 }),
    field("f-decline", "Napis na przycisku „nie”", source.declineText, { max: 30 }),
    check("f-askname", "Poproś klientkę o imię", source.askName !== false),
    field("f-done", "Tekst po kliknięciu", source.doneText, { max: 80 }),
  );
  const syncSignup = () => {
    signupFields.hidden = !signupToggle.checked;
  };
  signupToggle.addEventListener("change", syncSignup);
  syncSignup();

  for (const input of [titleInput, bodyInput, priceInput]) {
    input.addEventListener("input", () => live.schedule());
  }

  const saveButton = el(
    "button",
    { className: "btn second", type: "button" },
    existing && source.visibility === "live" ? "Zapisz zmiany" : "Zapisz szkic",
  );
  const publishButton = el("button", { className: "btn main", type: "button" }, "Opublikuj");
  if (existing && source.visibility === "live") publishButton.hidden = true;

  async function submit(visibility) {
    if (!form.reportValidity()) return;
    if (!composeWhenText(slots) && !source.whenText) {
      status.className = "note bad";
      status.textContent = "Dodaj choć jeden termin: dzień i godzinę.";
      status.hidden = false;
      return;
    }
    if (visibility === "live" && !canPublish) {
      status.className = "note bad";
      status.textContent = boardFullMessage();
      status.hidden = false;
      return;
    }
    saveButton.disabled = true;
    publishButton.disabled = true;
    status.hidden = true;
    try {
      await onSave(read(visibility));
    } catch (error) {
      console.error(error);
      status.className = "note bad";
      status.textContent = error?.message || "Nie udało się zapisać. Spróbuj jeszcze raz.";
      status.hidden = false;
    } finally {
      saveButton.disabled = false;
      publishButton.disabled = false;
    }
  }

  saveButton.addEventListener("click", () => {
    if (existing && source.visibility === "live") return submit("live");
    if (existing && source.visibility === "off") return submit("off");
    return submit("draft");
  });
  publishButton.addEventListener("click", () => submit("live"));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (existing && source.visibility === "live") submit("live");
    else submit("draft");
  });

  const lookNodes = lookEditor.nodes;
  const lookDock = el(
    "div",
    { className: "look-dock" },
    el("span", { className: "section-label" }, "Wygląd i podgląd"),
    previewBox,
    lookNodes.controls,
  );
  form.append(
    ...[
      el("h1", {}, existing ? "Popraw ogłoszenie" : "Nowe ogłoszenie"),
      el(
        "p",
        { className: "sub" },
        existing
          ? "Adres zostaje ten sam. Opublikuj, żeby było na tablicy."
          : "Treść wyżej, wygląd i podgląd na dole — widać zmiany od razu.",
      ),
      el("label", { className: "lbl", htmlFor: "f-title" }, "Tytuł"),
      titleInput,
      el("label", { className: "lbl", htmlFor: "f-body" }, "Opis (opcjonalnie)"),
      bodyInput,
      el("label", { className: "lbl" }, "Kiedy"),
      schedule.node,
      slotsBox,
      el("label", { className: "lbl", htmlFor: "f-price" }, "Cena"),
      el("div", { className: "price-field" }, priceInput, el("span", { className: "price-suffix" }, "zł")),
      field("f-until", "Widoczne na tablicy do", source.signupsUntil, {
        type: "date",
        required: true,
        min: todayIso,
      }),
      el(
        "fieldset",
        { className: "settings" },
        el("legend", {}, "Zapisy klientek"),
        el("label", { className: "check" }, signupToggle, "Na stronie ogłoszenia są przyciski do zapisu"),
        signupFields,
      ),
      lookDock,
      status,
      el("div", { className: "actions" }, publishButton, saveButton),
    ]
      .flat()
      .filter((node) => node instanceof Node),
  );

  const untilInput = form.querySelector("#f-until");
  if (untilInput) untilInput.addEventListener("input", () => live.schedule());
  live.redraw().catch((error) => console.error(error));
  return form;
}

// ---------------------------------------------------------------- screen 3

export function linkLine(url) {
  const copy = el("button", { className: "copy", type: "button" }, "Kopiuj");
  copy.addEventListener("click", async () => {
    let done = false;
    try {
      await navigator.clipboard.writeText(url);
      done = true;
    } catch (error) {
      console.error(error);
    }
    if (!done) {
      // Older phones and locked-down browsers: select the text and copy the old way.
      const scratch = el("textarea", { value: url, style: "position:fixed;opacity:0" });
      document.body.append(scratch);
      scratch.select();
      try {
        done = document.execCommand("copy");
      } catch (error) {
        console.error(error);
      }
      scratch.remove();
    }
    copy.textContent = done ? "Skopiowane" : "Przytrzymaj i skopiuj";
    setTimeout(() => (copy.textContent = "Kopiuj"), 2500);
  });
  const shown = url.replace(/^https?:\/\//, "");
  return el("div", { className: "linkline" }, el("a", { href: url, target: "_blank", rel: "noopener" }, shown), copy);
}

function clock(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("pl-PL", { weekday: "short", hour: "2-digit", minute: "2-digit" });
}

export function screenReady({
  announcement,
  studio,
  url,
  signups,
  onWhatsApp,
  onPoster,
  onEdit,
  onDelete,
  onTakeDown,
  onRestore,
  onPublish,
  onBack,
  canPublish = true,
}) {
  const yes = signups.filter((entry) => entry.status !== "no");
  const no = signups.filter((entry) => entry.status === "no");
  const live = announcement.signupsEnabled !== false;
  const onBoard = isOnBoard(announcement);
  const draft = isDraft(announcement);
  const canRestore = announcement.visibility === "off" && isCurrent(announcement) && canPublish;

  const person = (entry) =>
    el(
      "li",
      { className: entry.status === "no" ? "no" : "" },
      el("span", { className: "who" }, entry.status === "no" ? `${entry.name || "ktoś"} — ${announcement.declineText || SIGNUP_DEFAULTS.declineText}` : entry.name || "bez imienia"),
      el("span", { className: "at" }, clock(entry.createdAt)),
    );

  let statusNote = null;
  if (draft) {
    statusNote = el(
      "p",
      { className: "note" },
      canPublish
        ? "To szkic. Nie widać go na tablicy, dopóki nie opublikujesz."
        : boardFullMessage(),
    );
  } else if (!isCurrent(announcement)) {
    statusNote = el("p", { className: "note" }, "Termin minął. Ogłoszenie zeszło z tablicy, link nadal działa. Możesz użyć go ponownie.");
  } else if (!onBoard) {
    statusNote = el(
      "p",
      { className: "note" },
      canPublish
        ? "Zdjęte z tablicy. Klientki go nie widzą. Możesz wrócić albo użyć ponownie."
        : boardFullMessage(),
    );
  }

  const previewCanvas = el("canvas");
  const previewBox = el("div", { className: "preview" }, previewCanvas);
  createLivePoster({
    canvas: previewCanvas,
    getStudio: () => studio,
    getFields: () => announcement,
  })
    .redraw()
    .catch((error) => console.error(error));

  return el(
    "div",
    { className: "screen" },
    el("h1", {}, announcement.title),
    el("p", { className: "sub" }, whenLine(announcement) || " "),
    announcement.body ? el("p", { className: "tile-description" }, announcement.body) : null,
    el("span", { className: "section-label" }, "Jak widać na tablicy"),
    previewBox,
    linkLine(url),
    el("p", { className: "note" }, "Publiczny adres to tablica studia — bez osobnego linku do ogłoszenia."),
    el(
      "div",
      { className: "actions tight" },
      draft && canPublish
        ? el("button", { className: "btn main", type: "button", onClick: onPublish }, "Opublikuj")
        : null,
      el("button", { className: "btn main", type: "button", onClick: onWhatsApp }, "Wyślij na WhatsApp"),
      el("button", { className: "btn second", type: "button", onClick: onPoster }, "Zapisz obrazek"),
      el("button", { className: "btn third", type: "button", onClick: onEdit }, "Popraw treść"),
    ),
    live ? el("span", { className: "section-label" }, "Kto idzie") : null,
    live
      ? el(
          "div",
          { className: "summary" },
          el("div", { className: "stat" }, el("p", { className: "big" }, String(Number(announcement.goingCount ?? yes.length))), el("p", { className: "what" }, "idzie")),
          el("div", { className: "stat" }, el("p", { className: "big" }, String(Number(announcement.declinedCount ?? no.length))), el("p", { className: "what" }, "nie tym razem")),
        )
      : null,
    live
      ? signups.length
        ? el("ul", { className: "people" }, [...yes, ...no].map(person))
        : el("p", { className: "empty" }, "Nikt jeszcze nie odpowiedział.")
      : el("p", { className: "empty" }, "To ogłoszenie nie ma zapisów."),
    statusNote,
    el(
      "div",
      { className: "actions" },
      onBoard
        ? el("button", { className: "btn second", type: "button", onClick: onTakeDown }, "Zdejmij z tablicy")
        : null,
      canRestore ? el("button", { className: "btn second", type: "button", onClick: onRestore }, "Wróć na tablicę") : null,
      el("button", { className: "btn danger", type: "button", onClick: onDelete }, "Usuń na zawsze"),
    ),
  );
}

// ---------------------------------------------------------------- screen 4

export function screenLook({ studio, announcement, look, onUse }) {
  const canvas = el("canvas");
  let live = { schedule() {}, redraw: async () => {} };
  const picker = createLookPickers({ ...announcement, ...look }, { onChange: () => live.schedule() });
  live = createLivePoster({ canvas, getStudio: () => studio, getFields: () => ({ ...announcement, ...picker.getLook() }) });
  const status = el("p", { className: "note", hidden: true });
  const useButton = el("button", { className: "btn main", type: "button", onClick: async () => {
    useButton.disabled = true;
    status.hidden = true;
    try {
      await live.redraw();
      await onUse(picker.getLook(), canvas);
    } catch (error) {
      console.error(error);
      status.textContent = "Nie udało się zapisać wyglądu. Spróbuj ponownie.";
      status.hidden = false;
    } finally {
      useButton.disabled = false;
    }
  } }, "Użyj tego wyglądu");
  live.redraw().catch((error) => console.error(error));
  return el("div", { className: "screen" },
    el("h1", {}, "Wygląd plakatu"),
    el("div", { className: "preview" }, canvas),
    picker.nodes.controls,
    status,
    el("div", { className: "actions" }, useButton));
}

// ---------------------------------------------------------------- picture

export function screenPicture({ announcement, blobUrl, fileName, onBack }) {
  const save = el("button", { className: "btn main", type: "button" }, "Zapisz obrazek");
  save.addEventListener("click", async () => {
    save.disabled = true;
    try {
      const response = await fetch(blobUrl);
      const blob = await response.blob();
      const file = new File([blob], fileName, { type: blob.type || "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: announcement.title });
        return;
      }
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = fileName;
      link.rel = "noopener";
      document.body.append(link);
      link.click();
      link.remove();
    } catch (error) {
      console.error(error);
      window.open(blobUrl, "_blank", "noopener");
    } finally {
      save.disabled = false;
    }
  });

  return el(
    "div",
    { className: "screen" },
    el("h1", {}, "Obrazek gotowy"),
    el("p", { className: "sub" }, "Zapisz go i wyślij jako zdjęcie."),
    el("div", { className: "preview" }, el("img", { src: blobUrl, alt: announcement.title, style: "width:100%;border-radius:10px;display:block" })),
    el("p", { className: "empty" }, "Na telefonie możesz też przytrzymać obrazek palcem i wybrać „Zapisz do zdjęć”."),
    el("div", { className: "actions" }, save, el("button", { className: "btn third", type: "button", onClick: onBack }, "Wróć do ogłoszenia")),
  );
}

// ---------------------------------------------------------------- board text

async function logoDataUrl(file) {
  if (!file || !file.size) throw new Error("Nie wybrano pliku.");
  const name = String(file.name || "").toLowerCase();
  const type = String(file.type || "").toLowerCase();
  if (name.endsWith(".heic") || name.endsWith(".heif") || type.includes("heic") || type.includes("heif")) {
    throw new Error("HEIC nie działa tutaj. Na iPhonie wybierz „Najbardziej kompatybilny” albo zapisz jako JPG.");
  }
  if (type && !type.startsWith("image/")) {
    throw new Error("To nie jest obrazek. Wgraj JPG, PNG albo WebP.");
  }
  if (!type && !/\.(jpe?g|png|webp)$/i.test(name)) {
    throw new Error("Wgraj JPG, PNG albo WebP.");
  }

  let image;
  const objectUrl = URL.createObjectURL(file);
  try {
    image = await loadImage(objectUrl);
  } catch (error) {
    console.error(error);
    throw new Error("Nie udało się odczytać obrazka. Spróbuj zwykłego JPG albo PNG.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
  if (!image?.width || !image?.height) {
    throw new Error("Plik jest pusty albo uszkodzony.");
  }

  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#F7F7F5";
  context.fillRect(0, 0, size, size);
  const scale = Math.max(size / image.width, size / image.height);
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  context.drawImage(image, (size - drawWidth) / 2, (size - drawHeight) / 2, drawWidth, drawHeight);
  for (const quality of [0.65, 0.5, 0.35, 0.22]) {
    const data = canvas.toDataURL("image/jpeg", quality);
    if (data.length <= 60000) return data;
  }
  throw new Error("Plik jest za duży — wgraj mniejszy JPG albo PNG.");
}

export function screenBoard({ studio, host, onSave, onPreview, onRestoreHistory, onWhatsApp, onPoster }) {
  const source = {
    title: studio.standingTitle || "Co u nas teraz",
    whenText: studio.standingWhenText || "",
    whenSlots: studio.standingWhenSlots || "",
    body: studio.standingText || "",
    price: studio.standingPrice || "",
    signupsUntil: studio.standingSignupsUntil || "",
    layout: studio.standingLayout || studio.boardLayout || DEFAULT_LOOK.layout,
    colour: studio.standingColour || DEFAULT_LOOK.colour,
    priceMode: studio.standingPriceMode,
    inkColour: studio.standingInkColour || "",
    backgroundColour: studio.standingBackgroundColour || "",
    scheduleStyle: studio.standingScheduleStyle || "agenda",
    headingColour: studio.standingHeadingColour || "",
    headingBold: studio.standingHeadingBold !== false,
    bodyBold: studio.standingBodyBold !== false,
    customArt: studio.standingCustomArt || "",
  };
  // Old free-text boards have body but no slots — parseSlots keeps one empty row.
  let slots = assignLessonColours(parseSlots(source));
  let standingOnBoard = isStandingOnBoard(studio);

  const form = el("form", { className: "screen board-edit", noValidate: false });
  const status = el("p", { className: "note", hidden: true });
  const slotsBox = el("div", { className: "slots" });
  const heading = el("h1", {}, "Wizytówka");
  const previewCanvas = el("canvas");
  const previewBox = el("div", { className: "preview live-preview" }, previewCanvas);

  let live = { schedule() {}, redraw: async () => {} };
  const lookEditor = createLookPickers(source, {
    onChange: () => live.schedule(),
  });

  const read = () => {
    const composed = composeWhenText(slots);
    const look = lookEditor.getLook();
    return {
      title: form.querySelector("#f-standing-title").value,
      whenText: composed || (!source.whenSlots ? source.whenText : "") || "",
      whenSlots: slotsToJson(slots),
      body: form.querySelector("#f-standing-body").value,
      price: priceAmount(form.querySelector("#f-standing-price").value),
      signupsUntil: form.querySelector("#f-standing-until").value,
      layout: look.layout,
      colour: look.colour,
      priceMode: look.priceMode,
      inkColour: look.inkColour,
      backgroundColour: look.backgroundColour,
      scheduleStyle: ["table", "calendar"].includes(look.scheduleStyle) ? look.scheduleStyle : "agenda",
      headingColour: look.headingColour,
      headingBold: look.headingBold,
      bodyBold: look.bodyBold,
      customArt: look.customArt,
      standingOnBoard,
    };
  };

  live = createLivePoster({
    canvas: previewCanvas,
    getStudio: () => studio,
    getFields: () => ({ ...read(), signupsEnabled: false }),
  });

  const schedule = schedulePicker(() => slots, (next) => {
    slots = next;
    renderSlots();
    live.schedule();
  }, lookEditor);
  const renderSlots = (focusIndex = null) => {
    schedule.refresh();
    slotsBox.replaceChildren(
      ...slots.map((slot, index) =>
        slotCard(slot, index, {
          onUpdate: (next) => {
            slots[index] = next;
            slots = assignLessonColours(slots);
            schedule.refresh();
            live.schedule();
          },
          onRemove: () => {
            slots = slots.filter((_, item) => item !== index);
            if (!slots.length && !schedule.isWeekly()) slots = [emptySlot()];
            renderSlots();
            live.schedule();
          },
          onAdd: () => {
            const day = slots[index].day;
            const addedIndex = slots.findLastIndex((slot) => slot.day === day) + 1;
            slots = addWeeklyClass(slots, day);
            renderSlots(addedIndex);
            live.schedule();
          },
          canRemove: slots.length > 1,
        }),
      ),
      el(
        "button",
        {
          className: "btn third",
          type: "button",
          onClick: () => {
            slots = [...slots, { ...emptySlot(), weekly: schedule.isWeekly() }];
            renderSlots(slots.length - 1);
            live.schedule();
          },
        },
        "Dodaj kolejny termin",
      ),
    );
    if (Number.isInteger(focusIndex)) revealSlot(slotsBox, focusIndex);
  };
  renderSlots();

  const save = el("button", { className: "btn main", type: "submit" }, "Zapisz");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    save.disabled = true;
    status.hidden = true;
    try {
      await onSave(read());
      const savedTitle = form.querySelector("#f-standing-title")?.value?.trim() || "Co u nas teraz";
      heading.textContent = "Wizytówka";
      status.className = "note";
      status.textContent = standingOnBoard
        ? `Zapisane. Na tablicy widać „${savedTitle}”.`
        : `Zapisane. Wizytówka jest niewidoczna — włącz ją na starcie.`;
    } catch (error) {
      console.error(error);
      status.className = "note bad";
      status.textContent = error?.message || "Nie udało się zapisać. Spróbuj jeszcze raz.";
    } finally {
      status.hidden = false;
      save.disabled = false;
    }
  });

  const lookNodes = lookEditor.nodes;
  const lookDock = el(
    "div",
    { className: "look-dock" },
    el("span", { className: "section-label" }, "Wygląd i podgląd"),
    previewBox,
    lookNodes.controls,
  );
  form.append(
    ...[
      el(
        "div",
        { className: "board-edit-top" },
        heading,
        el(
          "p",
          { className: "sub" },
          "Wizytówka zawsze na home. Flaga „Na tablicy” włącza ją publicznie. Wygląd przy podglądzie na dole.",
        ),
        linkLine(`${location.origin}/${studio.slug}`),
      ),
      el(
        "label",
        { className: "board-toggle standing-on-board" },
        el("input", {
          type: "checkbox",
          checked: standingOnBoard,
          onChange: (event) => {
            standingOnBoard = event.target.checked;
          },
        }),
        "Dodaj do tablicy",
      ),
      ...field("f-standing-title", "Napis na tablicy", source.title, {
        required: true,
        max: 200,
        placeholder: "Co u nas teraz",
      }),
      ...field("f-standing-body", "Opis (opcjonalnie)", source.body, { multiline: true, max: 1000 }),
      el("label", { className: "lbl" }, "Kiedy"),
      schedule.node,
      slotsBox,
      ...priceField("f-standing-price", source.price),
      ...field("f-standing-until", "Zapisy do", source.signupsUntil, { type: "date", max: 10 }),
      lookDock,
      status,
      el("div", { className: "actions" }, save,
        el("button", { className: "btn main", type: "button", onClick: () => {
          if (form.reportValidity()) onWhatsApp({ ...read(), signupsEnabled: false });
        } }, "Wyślij na WhatsApp"),
        el("button", { className: "btn second", type: "button", onClick: () => {
          if (form.reportValidity()) onPoster({ ...read(), signupsEnabled: false });
        } }, "Zapisz obrazek")),
    ]
      .flat()
      .filter((node) => node instanceof Node),
  );

  for (const id of ["#f-standing-title", "#f-standing-body", "#f-standing-price", "#f-standing-until"]) {
    const input = form.querySelector(id);
    if (input) input.addEventListener("input", () => live.schedule());
  }
  live.redraw().catch((error) => console.error(error));
  return form;
}

// Studio / account: logo, display name, sign-out. Public address never changes here.
export function screenStudio({ studio, host, email, onSaveName, onLogo, onLogoTransform, onSignOut }) {
  const status = el("p", { className: "note", hidden: true });
  const nameInput = el("input", {
    id: "f-studio-name",
    className: "fld",
    type: "text",
    maxLength: 60,
    value: studio.name ?? "",
    autocomplete: "organization",
  });
  const saveName = el("button", { className: "btn main", type: "button" }, "Zapisz nazwę");
  saveName.addEventListener("click", async () => {
    const next = nameInput.value.trim();
    if (!next) {
      status.className = "note bad";
      status.textContent = "Nazwa nie może być pusta.";
      status.hidden = false;
      return;
    }
    saveName.disabled = true;
    status.hidden = true;
    try {
      const saved = await onSaveName(next);
      nameInput.value = saved;
      status.className = "note";
      status.textContent = "Nazwa zapisana. Adres tablicy się nie zmienia.";
    } catch (error) {
      console.error(error);
      const detail = String(error?.message || "").slice(0, 180);
      status.className = "note bad";
      status.textContent = detail || "Nie udało się zapisać nazwy.";
    } finally {
      status.hidden = false;
      saveName.disabled = false;
    }
  });

  let logoScale = Number(studio.logoScale);
  if (!Number.isFinite(logoScale)) logoScale = 1;
  logoScale = Math.min(2, Math.max(0.5, logoScale));
  let logoOffsetX = Number(studio.logoOffsetX);
  let logoOffsetY = Number(studio.logoOffsetY);
  if (!Number.isFinite(logoOffsetX)) logoOffsetX = 0;
  if (!Number.isFinite(logoOffsetY)) logoOffsetY = 0;

  const preview = el("img", {
    className: "logo-preview",
    alt: "Logo studia",
    draggable: false,
    hidden: !studio.logoData,
    src: studio.logoData || "",
  });
  const stage = el("div", { className: "logo-stage", hidden: !studio.logoData }, preview);
  const scaleInput = el("input", {
    className: "logo-scale",
    type: "range",
    min: "0.5",
    max: "2",
    step: "0.05",
    value: String(logoScale),
    disabled: !studio.logoData,
  });
  const scaleLabel = el("p", { className: "empty" }, `Skala: ${logoScale.toFixed(2)}`);
  const saveTransform = el("button", {
    className: "btn second",
    type: "button",
    disabled: !studio.logoData || !onLogoTransform,
  }, "Zapisz położenie logo");

  const applyLogoTransform = () => {
    preview.style.transform = `translate(${logoOffsetX * 0.35}px, ${logoOffsetY * 0.35}px) scale(${logoScale})`;
    scaleLabel.textContent = `Skala: ${logoScale.toFixed(2)}`;
  };
  applyLogoTransform();

  let drag = null;
  const onPointerDown = (event) => {
    if (!studio.logoData) return;
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originX: logoOffsetX,
      originY: logoOffsetY,
    };
    stage.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  };
  const onPointerMove = (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    logoOffsetX = drag.originX + (event.clientX - drag.startX) / 0.35;
    logoOffsetY = drag.originY + (event.clientY - drag.startY) / 0.35;
    applyLogoTransform();
  };
  const onPointerUp = (event) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag = null;
  };
  stage.addEventListener("pointerdown", onPointerDown);
  stage.addEventListener("pointermove", onPointerMove);
  stage.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointercancel", onPointerUp);

  scaleInput.addEventListener("input", () => {
    logoScale = Number(scaleInput.value);
    applyLogoTransform();
  });

  saveTransform.addEventListener("click", async () => {
    if (!onLogoTransform) return;
    saveTransform.disabled = true;
    status.hidden = true;
    try {
      const saved = await onLogoTransform({ logoScale, logoOffsetX, logoOffsetY });
      if (saved) {
        logoScale = Number(saved.logoScale ?? logoScale);
        logoOffsetX = Number(saved.logoOffsetX ?? logoOffsetX);
        logoOffsetY = Number(saved.logoOffsetY ?? logoOffsetY);
        scaleInput.value = String(logoScale);
        applyLogoTransform();
      }
      status.className = "note";
      status.textContent = "Położenie logo zapisane.";
    } catch (error) {
      console.error(error);
      status.className = "note bad";
      status.textContent = error?.message || "Nie udało się zapisać położenia logo.";
    } finally {
      status.hidden = false;
      saveTransform.disabled = false;
    }
  });

  const fileInput = el("input", {
    type: "file",
    accept: "image/jpeg,image/png,image/webp",
    id: "f-logo",
    className: "file-input",
  });
  const pickLogo = el("button", { className: "btn second", type: "button" }, "Wgraj logo");
  pickLogo.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file || !onLogo) return;
    pickLogo.disabled = true;
    status.hidden = true;
    try {
      const data = await logoDataUrl(file);
      await onLogo(data);
      preview.src = data;
      preview.hidden = false;
      stage.hidden = false;
      scaleInput.disabled = false;
      saveTransform.disabled = !onLogoTransform;
      logoScale = 1;
      logoOffsetX = 0;
      logoOffsetY = 0;
      scaleInput.value = "1";
      applyLogoTransform();
      status.className = "note";
      status.textContent = "Logo zapisane. Widać je na tablicy i na plakacie.";
    } catch (error) {
      console.error(error);
      const detail = String(error?.message || "").slice(0, 180);
      status.className = "note bad";
      status.textContent = detail
        ? `Nie udało się wgrać logo: ${detail}`
        : "Nie udało się wgrać logo. Spróbuj zwykłego JPG albo PNG.";
    } finally {
      status.hidden = false;
      pickLogo.disabled = false;
      fileInput.value = "";
    }
  });

  return el(
    "div",
    { className: "screen studio-settings" },
    el("h1", {}, "Konto"),
    el("p", { className: "sub" }, email || "Zalogowane konto Google"),
    el("span", { className: "section-label" }, "Studio"),
    el("p", { className: "meta" }, `Adres: ${host}/${studio.slug}`),
    el("label", { className: "lbl", htmlFor: "f-studio-name" }, "Nazwa na tablicy"),
    nameInput,
    el("div", { className: "actions" }, saveName),
    el("span", { className: "section-label" }, "Logo"),
    el(
      "div",
      { className: "logo-row" },
      stage,
      el(
        "div",
        {},
        pickLogo,
        el("p", { className: "empty" }, "JPG albo PNG. Na iPhonie: bez HEIC. Przeciągnij logo, żeby je przesunąć."),
      ),
      fileInput,
    ),
    el("label", { className: "lbl" }, "Powiększenie logo"),
    scaleInput,
    scaleLabel,
    el("div", { className: "actions" }, saveTransform),
    status,
    el(
      "div",
      { className: "actions" },
      el("button", { className: "btn third", type: "button", onClick: onSignOut }, "Wyloguj się"),
    ),
  );
}

// ---------------------------------------------------------------- reuse

export function screenReuse({ announcements, onPick }) {
  return el(
    "div",
    { className: "screen" },
    el("h1", {}, "Użyj czegoś wcześniejszego"),
    el("p", { className: "sub" }, "Treść przejdzie do nowego ogłoszenia. Datę ustawisz od nowa."),
    announcements.length
      ? announcements.map((announcement) =>
          el(
            "button",
            { className: "tile", type: "button", onClick: () => onPick(announcement) },
            el("h2", {}, announcement.title),
            el("p", { className: "meta" }, whenLine(announcement) || shortDate(announcement.createdAt)),
          ),
        )
      : el("p", { className: "empty" }, "Nie ma jeszcze żadnych ogłoszeń."),
  );
}

// ---------------------------------------------------------------- wizard + sign-in

export function screenWizard({ host, onCreate }) {
  const input = el("input", { id: "f-studio", className: "fld", type: "text", maxLength: 60, placeholder: "np. Studio Ani", required: true, autocomplete: "organization" });
  const preview = el("p", { className: "note" }, "adres pojawi się tutaj");
  input.addEventListener("input", () => {
    const slug = slugify(input.value);
    preview.textContent = slug ? `${host}/${slug}` : "adres pojawi się tutaj";
  });
  const status = el("p", { className: "note bad", hidden: true });
  const form = el("form", { className: "screen" });
  const button = el("button", { className: "btn main", type: "submit" }, "Załóż tablicę");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!input.value.trim()) return;
    button.disabled = true;
    status.hidden = true;
    try {
      await onCreate(input.value.trim());
    } catch (error) {
      console.error(error);
      status.textContent = "Nie udało się założyć tablicy. Spróbuj jeszcze raz.";
      status.hidden = false;
    } finally {
      button.disabled = false;
    }
  });
  form.append(
    el("h1", {}, "Jak nazywa się Twoje studio?"),
    el("p", { className: "sub" }, "Z nazwy zrobi się adres tablicy. Adres zostaje na stałe, nazwę zmienisz zawsze."),
    el("label", { className: "lbl", htmlFor: "f-studio" }, "Nazwa studia"),
    input,
    preview,
    status,
    el("div", { className: "actions" }, button),
  );
  return form;
}

// Right after the studio is made: the address, where it goes, and the next
// steps — each one skippable, the account already works.
export function screenWelcome({ studio, host, onBoardText, onFirst, onSkip }) {
  return el(
    "div",
    { className: "screen" },
    el("span", { className: "tag live" }, "Tablica założona"),
    el("h1", {}, studio.name),
    el("p", { className: "sub" }, "To jest adres Twojej tablicy. Wklej go w opis grupy na WhatsAppie i w bio na Instagramie."),
    linkLine(`https://${host}/${studio.slug}`),
    el("span", { className: "section-label" }, "Co dalej"),
    el("button", { className: "tile", type: "button", onClick: onBoardText }, el("h2", {}, "Wpisz tekst tablicy"), el("p", { className: "meta" }, "Klientki widzą go, gdy nie ma żadnego ogłoszenia. Jest już wpisany domyślny.")),
    el("button", { className: "tile", type: "button", onClick: onFirst }, el("h2", {}, "Dodaj pierwsze ogłoszenie"), el("p", { className: "meta" }, "Terminy klikasz, plakat robi się sam.")),
    el("div", { className: "actions" }, el("button", { className: "btn third", type: "button", onClick: onSkip }, "Na razie wystarczy")),
  );
}

export function screenSignedOut({ onSignIn, onSwitch, message, localDemoHref }) {
  return el(
    "div",
    { className: "screen signed-out" },
    el("img", { className: "brand-mark", src: "/icons/tapin-mark.svg?v=r5", alt: "Tap In" }),
    el("h1", {}, "Tap In"),
    el("p", { className: "sub" }, "Zaloguj się swoim kontem Google. Hasła nie zakładasz."),
    message ? el("p", { className: "note bad" }, message) : null,
    localDemoHref
      ? el(
          "p",
          { className: "note" },
          "Lokalnie bez logowania: ",
          el("a", { href: localDemoHref }, "otwórz podgląd demo"),
        )
      : null,
    el(
      "div",
      { className: "actions" },
      el("button", { className: "btn main", type: "button", onClick: onSignIn }, "Zaloguj się przez Google"),
      el("button", { className: "btn third", type: "button", onClick: onSwitch }, "Zaloguj się innym kontem"),
    ),
  );
}

export function screenLoading(text = "Chwileczkę…") {
  return el("div", { className: "screen" }, el("p", { className: "sub" }, text), el("p", { className: "empty", id: "panel-steps" }));
}
