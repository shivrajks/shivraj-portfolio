(() => {
  const root = document.documentElement,
    studio = window.Studio;
  if (!studio) document.body.classList.add("no-render");
  const narrow = matchMedia(
    "(max-width:520px),(max-width:760px) and (orientation:portrait),(max-aspect-ratio:9/10)",
  );
  const projects = [...document.querySelectorAll("[data-project]")];
  const modeLinks = [...document.querySelectorAll(".switch a")];
  const keys = [...document.querySelectorAll("[data-key]")];
  const names = ["AI Job Copilot", "Payment Integration", "Finance Tracker"];
  const dialog = document.querySelector("dialog"),
    live = document.querySelector("[data-live]");
  const title = document.querySelector("h1"),
    intro = document.querySelector(".intro");
  const controls = document.querySelector(".hero-bottom");
  let selected = 0,
    opened = 0,
    frame = 0,
    anchors = [],
    last = -1;
  function select(index) {
    selected = index;
    studio?.select(index);
    document.querySelector(".scene-fallback span").textContent =
      "SS / 0" + (index + 1);
    document.querySelector(".hero-text .cta").href = "#" + projects[index].id;
    keys.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(i === index)),
    );
    live.textContent = "Project " + (index + 1) + " of 3. " + names[index];
  }
  function tune(index) {
    select(index);
    const inProjects =
      scrollY >= anchors[1] / 2 &&
      document.querySelector("#about").getBoundingClientRect().top >
        innerHeight / 2;
    if (inProjects) {
      history.replaceState(history.state, "", "#" + projects[index].id);
      projects[index].scrollIntoView({ block: "start" });
    }
  }
  function scroll() {
    frame = 0;
    const y = scrollY;
    const fade = Math.min(1, Math.max(0, y / (anchors[1] * 0.11)));
    if (fade < 1 || !controls.inert) {
      controls.style.opacity = String(1 - fade);
      controls.inert = fade === 1;
    }
    let progress = 0;
    for (let i = 1; i < anchors.length; i++)
      if (y > anchors[i - 1])
        progress =
          i -
          1 +
          Math.min(1, (y - anchors[i - 1]) / (anchors[i] - anchors[i - 1]));
    const active = Math.round(progress) - 1;
    if (active !== last) {
      last = active;
      const label = active < 0 ? "Projects" : names[active];
      document.querySelector(".scene-fallback strong").textContent = label;
      studio?.setLabel(label);
      if (active >= 0) select(active);
    }
    studio?.setScroll(progress);
  }
  function layout() {
    if (root.dataset.view === "archive") {
      title.style.transform = "none";
      const width = title.parentElement.clientWidth;
      const height = intro.clientHeight * (narrow.matches ? 0.26 : 0.268);
      title.style.transform =
        "scale(" +
        width / title.offsetWidth +
        "," +
        height / title.offsetHeight +
        ")";
    } else title.style.transform = "";
    anchors = [
      0,
      ...projects.map((p) => p.getBoundingClientRect().top + scrollY),
    ];
    scroll();
  }
  function mode() {
    const archive =
      new URLSearchParams(location.search).get("view") === "archive";
    root.dataset.view = archive ? "archive" : "bench";
    document.querySelector("meta[name=theme-color]").content = archive
      ? "#100ce2"
      : "#e3ddd7";
    for (const a of modeLinks) {
      if (a.dataset.view === root.dataset.view)
        a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
    studio?.setView(archive);
    layout();
  }
  modeLinks.forEach((link) =>
    link.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      if (link.dataset.view === root.dataset.view) return;
      const url = new URL(location.href);
      if (link.dataset.view === "bench") url.searchParams.delete("view");
      else url.searchParams.set("view", "archive");
      history.pushState(null, "", url);
      mode();
    }),
  );
  window.addEventListener("popstate", mode);
  document.querySelector(".open-key").onclick = () => open(selected);
  addEventListener(
    "scroll",
    () => {
      if (!frame) frame = requestAnimationFrame(scroll);
    },
    { passive: true },
  );
  addEventListener("resize", layout);
  new ResizeObserver(layout).observe(document.querySelector(".projects"));
  keys.forEach((key, i) => (key.onclick = () => tune(i)));
  function open(i) {
    opened = i;
    document.querySelector("#case-index").textContent =
      "Project 0" + (i + 1) + " / 03";
    document.querySelector("#case-heading").textContent = names[i];
    const details = document.querySelector("#details");
    details.replaceChildren(
      document.querySelector("#case-" + i).content.cloneNode(true),
    );
    const links = projects[i].querySelector(".action-row").cloneNode(true);
    links.querySelector("button").remove();
    if (i !== 2) details.append(links);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    document.querySelector("#close").focus({ preventScroll: true });
  }
  document
    .querySelectorAll("[data-open]")
    .forEach((btn) => (btn.onclick = () => open(Number(btn.dataset.open))));
  document.querySelector("#close").onclick = () => dialog.close();
  document.querySelector("#next").onclick = () => open((opened + 1) % 3);
  dialog.addEventListener("click", (e) => {
    const r = dialog.getBoundingClientRect();
    if (
      e.target === dialog &&
      (e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom)
    )
      dialog.close();
  });
  addEventListener("studio:select", (e) => tune(e.detail));
  addEventListener("studio:open", (e) => open(e.detail));
  addEventListener("keydown", (e) => {
    if (
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.repeat ||
      dialog.open ||
      e.target.closest("input,textarea,[contenteditable=true]")
    )
      return;
    if (/^[123]$/.test(e.key)) tune(Number(e.key) - 1);
    if (
      e.key === "Enter" &&
      e.target === document.body &&
      scrollY < innerHeight * 0.5
    )
      open(selected);
  });
  const copy = document.querySelector("#copy");
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText("sonawaneshivrajk@gmail.com");
      copy.textContent = "Email copied";
    } catch {
      const range = new Range();
      range.selectNodeContents(document.querySelector(".email span"));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      copy.textContent = "Select and copy";
    }
    setTimeout(() => (copy.textContent = "Copy email"), 3000);
  };
  document.fonts.load("400 64px Anton").then(layout);
  document.fonts.ready.then(() => {
    layout();
    studio?.refresh();
  });
  select(0);
  mode();
})();
