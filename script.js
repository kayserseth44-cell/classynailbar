{
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const HELLO = $("[data-msg]").textContent;

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const sheet = $("#sheet");

  /* Header: slides away going down the page, returns going up */
  const top = $(".top"), menu = $("#menu"), nav = $("#nav");
  let last = scrollY;
  addEventListener("scroll", () => {
    const y = scrollY;
    if (Math.abs(y - last) < 6) return;
    root.classList.toggle("tucked", y > last && y > 160 && !nav.classList.contains("open"));
    last = y;
  }, { passive: true });
  top.addEventListener("focusin", () => root.classList.remove("tucked"));

  /* Phone menu */
  const setMenu = (open) => {
    nav.classList.toggle("open", open);
    root.classList.toggle("locked", open);
    menu.setAttribute("aria-expanded", open);
    menu.textContent = open ? "Close" : "Menu";
  };
  menu.onclick = () => setMenu(!nav.classList.contains("open"));
  nav.onclick = (e) => e.target.closest("a") && setMenu(false);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); menu.focus(); }
  });
  matchMedia("(min-width: 861px)").addEventListener("change", () => setMenu(false));

  /* Ticked treatments and a chosen look go into the WhatsApp message */
  const boxes = $$(".prices input");
  let look = "";
  const update = () => {
    const on = boxes.filter((b) => b.checked);
    let msg = HELLO;
    if (look) msg += `\n\nI love this look from your website: ${look}`;
    if (on.length) msg += "\n\nI’m interested in:\n" +
      on.map((b) => `- ${b.dataset.group}: ${b.dataset.name} (${b.dataset.price})`).join("\n");
    $$("[data-msg]").forEach((el) => (el.textContent = msg));
    $$("[data-wa]").forEach((a) => (a.href = `https://wa.me/${a.dataset.wa}?text=${encodeURIComponent(msg)}`));
    $("#float-text").textContent = on.length ? `Book ${on.length} on WhatsApp` : "Book on WhatsApp";
    $$(".clear").forEach((b) => (b.hidden = !on.length && !look));
    try {
      sessionStorage.setItem("cnb-picks", JSON.stringify(on.map((b) => b.id)));
      sessionStorage.setItem("cnb-look", look);
    } catch {}
  };
  try {
    look = sessionStorage.getItem("cnb-look") || "";
    const saved = JSON.parse(sessionStorage.getItem("cnb-picks")) || [];
    boxes.forEach((b) => (b.checked = saved.includes(b.id)));
  } catch {}
  boxes.forEach((b) => (b.onchange = () => {
    update();
    if (!calm.matches) $("#float").animate([{ scale: 1 }, { scale: 1.06 }, { scale: 1 }], { duration: 320, easing: "ease-out" });
  }));
  $$(".clear").forEach((c) => (c.onclick = () => {
    boxes.forEach((b) => (b.checked = false));
    look = "";
    update();
    (sheet.open ? $("#close") : boxes[0]).focus({ preventScroll: true });
  }));
  update();

  /* Photo viewer: the tapped photo grows into a swipeable strip of every set */
  const viewer = $("#viewer"), strip = $("#strip");
  const slides = [...strip.children], thumbs = $$("[data-open]");
  let at = 0;
  const mark = (i) => {
    at = i;
    $("#count").textContent = `${i + 1} of ${slides.length}`;
    $("#prev").disabled = i === 0;
    $("#next").disabled = i === slides.length - 1;
  };
  const go = (i, smooth) => {
    i = Math.max(0, Math.min(slides.length - 1, i));
    strip.scrollTo({ left: i * strip.clientWidth, behavior: smooth && !calm.matches ? "smooth" : "instant" });
    mark(i);
  };
  strip.onscroll = () => {
    const i = Math.round(strip.scrollLeft / (strip.clientWidth || 1));
    if (viewer.open && i !== at) mark(i);
  };
  /* Uses the browser's View Transitions where available; otherwise it simply opens */
  const morph = (from, change, to) => {
    if (!document.startViewTransition || calm.matches || !from) return change();
    from.style.viewTransitionName = "photo";
    const t = document.startViewTransition(async () => {
      from.style.viewTransitionName = "";
      change();
      const img = to();
      if (!img) return;
      img.style.viewTransitionName = "photo";
      await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 500))]);
    });
    t.ready.catch(() => {});
    t.finished.finally(() => [from, to()].forEach((el) => el && (el.style.viewTransitionName = "")));
  };
  const slideImg = () => slides[at].querySelector("img");
  thumbs.forEach((b) => (b.onclick = () => {
    const i = +b.dataset.open;
    morph(b.querySelector("img"), () => { viewer.showModal(); go(i); slideImg().loading = "eager"; }, slideImg);
  }));
  const shut = () => {
    const thumb = thumbs[at];
    const img = slideImg();
    morph(thumb && img, () => {
      viewer.close();
      if (thumb) { thumb.focus({ preventScroll: true }); thumb.scrollIntoView({ block: "nearest", inline: "center", behavior: "instant" }); }
    }, () => thumb && thumb.querySelector("img"));
  };
  $("#shut").onclick = shut;
  viewer.oncancel = (e) => { e.preventDefault(); shut(); };
  $("#prev").onclick = () => go(at - 1, true);
  $("#next").onclick = () => go(at + 1, true);
  viewer.onkeydown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); go(at + step, true); }
  };
  addEventListener("resize", () => viewer.open && go(at));
  $("#ask").onclick = () => {
    look = slides[at].dataset.look;
    update();
    viewer.close();
    sheet.showModal();
  };

  /* Price list: show which category is on screen */
  const chips = $$(".chips a");
  const cats = new IntersectionObserver((list) => {
    for (const x of list) if (x.isIntersecting) for (const c of chips) {
      const on = c.hash === "#" + x.target.id;
      on ? c.setAttribute("aria-current", "true") : c.removeAttribute("aria-current");
      if (on) c.parentNode.scrollTo({ left: c.offsetLeft - 20, behavior: calm.matches ? "instant" : "smooth" });
    }
  }, { rootMargin: "-25% 0px -65%" });
  $$(".prices fieldset").forEach((f) => cats.observe(f));

  /* Every Book button opens the number chooser. Without script they jump to #book. */
  $$("[data-book]").forEach((a) => (a.onclick = (e) => { e.preventDefault(); sheet.showModal(); }));
  $("#close").onclick = () => sheet.close();
  sheet.onclick = (e) => { if (e.target === sheet || e.target.closest("[data-wa]")) sheet.close(); };

  /* The floating button steps aside while another booking button is on screen */
  const inView = new Set();
  const watch = new IntersectionObserver((list) => {
    for (const x of list) x.isIntersecting ? inView.add(x.target) : inView.delete(x.target);
    $("#float").classList.toggle("away", inView.size > 0);
  });
  watch.observe($(".hero .acts"));
  watch.observe($("#book .nums"));
}
