for (const button of document.querySelectorAll("[data-screen]")) {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-screen]").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    document.querySelectorAll("iframe").forEach((frame) => frame.contentWindow.postMessage({ type: "design-screen", screen: button.dataset.screen }, location.origin));
  });
}
for (const button of document.querySelectorAll(".mobile-choice [data-theme]")) {
  button.addEventListener("click", () => {
    document.querySelectorAll(".mobile-choice button").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    document.querySelectorAll(".direction").forEach((item) => item.classList.toggle("selected", item.dataset.theme === button.dataset.theme));
  });
}
