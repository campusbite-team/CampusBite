/* CampusBite landing — interactions & motion
   GSAP + ScrollTrigger + Lenis, self-hosted in /vendor. */

(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;

  /* ── Nav theme & auto-hide (works with or without motion) ────── */
  const nav = document.getElementById("nav");
  const themed = Array.from(document.querySelectorAll("section[id], footer"));
  let lastY = 0;

  const updateNav = () => {
    const y = window.scrollY;
    if (y > 360 && y > lastY + 4) nav.classList.add("is-hidden");
    else if (y < lastY - 4 || y < 140) nav.classList.remove("is-hidden");
    lastY = y;
    nav.classList.toggle("is-scrolled", y > 28);

    let theme = "light";
    for (const el of themed) {
      const r = el.getBoundingClientRect();
      if (r.top <= 52 && r.bottom > 52) {
        theme = el.dataset.nav === "light" ? "light" : "dark";
        break;
      }
    }
    if (nav.dataset.theme !== theme) nav.dataset.theme = theme;
  };
  updateNav();
  window.addEventListener("scroll", updateNav, { passive: true });

  /* ── Mobile menu drawer ──────────────────────────────────────── */
  const toggle = document.getElementById("nav-toggle");
  const drawer = document.getElementById("mobile-menu");

  const setDrawer = (open) => {
    if (!toggle || !drawer) return;
    toggle.setAttribute("aria-expanded", String(open));
    drawer.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    if (open) nav.classList.remove("is-hidden");
  };

  if (toggle && drawer) {
    toggle.addEventListener("click", () => {
      setDrawer(toggle.getAttribute("aria-expanded") !== "true");
    });
    drawer.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => setDrawer(false));
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !drawer.hidden) setDrawer(false);
    });
  }

  /* ── Pending URLs (Behance / Figma fallback toast) ───────────── */
  document.querySelectorAll('[data-link][href="#"]').forEach((a) => {
    a.removeAttribute("target");
    a.removeAttribute("rel");
  });

  let toastTimer = 0;
  const toast = (message) => {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = message;
    requestAnimationFrame(() => el.classList.add("is-on"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-on"), 4200);
  };

  document.addEventListener("click", (e) => {
    const a = e.target.closest('[data-link][href="#"]');
    if (!a) return;
    e.preventDefault();
    toast(
      a.dataset.link === "behance"
        ? "Case study Behance đang được hoàn thiện — link sẽ được cập nhật tại đây."
        : "Link Figma chưa được cấu hình cho bản build này."
    );
  });

  /* ── Interactive 5-status two-sided flow ─────────────────────── */
  const FLOW_NOTES = [
    ["Chờ quán nhận", "Quán thấy đơn mới. Sinh viên có thể hủy trong lúc chờ quán nhận."],
    ["Đang chuẩn bị", "Quán nhận đơn và báo thời gian dự kiến để sinh viên sắp xếp giờ ra lấy món."],
    ["Đang giao", "Quán bắt đầu giao. Sinh viên có thể kiểm tra lại điểm nhận trong chi tiết đơn."],
    ["Đã tới điểm nhận", "Quán báo đã tới. Sinh viên ra điểm hẹn, nhận món và thanh toán nếu chọn tiền mặt."],
    ["Hoàn tất", "Quán xác nhận đã giao và nhận đủ tiền. Sinh viên có thể xem lại biên lai trong Đơn hàng."],
  ];

  const tabs = Array.from(document.querySelectorAll("#flow-tabs .status-tab"));
  const laneItems = Array.from(document.querySelectorAll(".lane li[data-steps]"));
  const flowLive = document.getElementById("flow-live");
  const setFlowStep = (index) => {
    const key = String(index);
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-pressed", String(on));
    });
    laneItems.forEach((li) => {
      const list = li.dataset.steps ? li.dataset.steps.split(",") : [];
      li.classList.toggle("is-active", list.includes(key));
    });
    if (flowLive && FLOW_NOTES[index]) {
      const [label, desc] = FLOW_NOTES[index];
      flowLive.innerHTML = `<strong>${label}</strong> · ${desc}`;
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => setFlowStep(Number(tab.dataset.step)));
  });

  /* ── Lightbox zoom for app screens ───────────────────────────── */
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCap = document.getElementById("lightbox-cap");
  let lastTrigger = null;

  const closeLightbox = () => {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = "";
    if (lastTrigger) lastTrigger.focus();
  };

  if (lightbox && lightboxImg && lightboxCap) {
    document.querySelectorAll("[data-zoom]").forEach((btn) => {
      btn.addEventListener("click", () => {
        lastTrigger = btn;
        lightboxImg.src = btn.dataset.zoom;
        lightboxImg.alt = btn.querySelector("img")?.alt || "";
        lightboxCap.textContent = btn.dataset.caption || "";
        lightbox.hidden = false;
        document.body.style.overflow = "hidden";
        lightbox.querySelector(".lightbox__close")?.focus();
      });
    });

    lightbox.querySelectorAll("[data-close]").forEach((el) => {
      el.addEventListener("click", closeLightbox);
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !lightbox.hidden) closeLightbox();
    });
  }

  /* ── Motion layer (GSAP + ScrollTrigger + Lenis) ─────────────── */
  const hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  if (!hasGSAP || reduce) return;

  const { gsap } = window;
  const ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  let lenis = null;
  if (typeof window.Lenis !== "undefined") {
    lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);

    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href");
        if (!id || id === "#") return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -64, duration: 1.05 });
      });
    });
  }

  /* Hero intro (animates outer .tile, parallax moves inner .tile__inner — zero conflict) */
  gsap
    .timeline({ defaults: { ease: "expo.out" } })
    .from(".hero__top > *", { y: 12, opacity: 0, duration: 0.65, stagger: 0.06 }, 0.02)
    .from(".hero__title .ln > span", { yPercent: 108, duration: 0.85, stagger: 0.07 }, 0.05)
    .from(".hero__lede", { y: 14, opacity: 0, duration: 0.7 }, 0.28)
    .from(".hero__cta > *", { y: 12, opacity: 0, duration: 0.65, stagger: 0.06 }, 0.36)
    .from(".hero__note", { y: 10, opacity: 0, duration: 0.65, stagger: 0.05 }, 0.44)
    .from(".tile", { opacity: 0, scale: 0.96, y: 16, duration: 0.85, stagger: 0.08 }, 0.16)
    .from(".hero__foot > *", { opacity: 0, duration: 0.65, stagger: 0.04 }, 0.52);

  /* Pointer parallax on desktop hero stage */
  if (fine) {
    const stage = document.getElementById("stage");
    if (stage) {
      const setters = gsap.utils.toArray(".tile").map((t) => {
        const target = t.querySelector(".tile__inner") || t;
        return {
          depth: Number(t.dataset.depth || 10),
          x: gsap.quickTo(target, "x", { duration: 1, ease: "power3.out" }),
          y: gsap.quickTo(target, "y", { duration: 1, ease: "power3.out" }),
        };
      });

      stage.addEventListener("pointermove", (e) => {
        if (window.innerWidth <= 760) return;
        const r = stage.getBoundingClientRect();
        const dx = (e.clientX - r.left) / r.width - 0.5;
        const dy = (e.clientY - r.top) / r.height - 0.5;
        setters.forEach((s) => {
          s.x(dx * s.depth);
          s.y(dy * s.depth);
        });
      });
      stage.addEventListener("pointerleave", () => setters.forEach((s) => { s.x(0); s.y(0); }));
    }
  }

  /* Subtle magnetic hover on main CTA buttons only */
  if (fine) {
    document.querySelectorAll(".btn--mag").forEach((btn) => {
      const xTo = gsap.quickTo(btn, "x", { duration: 0.38, ease: "power3" });
      const yTo = gsap.quickTo(btn, "y", { duration: 0.38, ease: "power3" });
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.14);
        yTo((e.clientY - r.top - r.height / 2) * 0.22);
      });
      btn.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
    });
  }

  /* Marquee subtle speed boost on scroll (no distracting h2 skew) */
  if (lenis) {
    const mqTrack = document.querySelector(".marquee__track");
    const mqAnim = mqTrack ? mqTrack.getAnimations()[0] : null;
    if (mqAnim) {
      lenis.on("scroll", ({ velocity }) => {
        mqAnim.playbackRate = gsap.utils.clamp(0.85, 1.9, 1 + Math.abs(velocity) * 0.08);
      });
    }
  }

  /* Clean section reveals */
  gsap.utils.toArray("[data-reveal]").forEach((el) => {
    if (el.classList.contains("h2")) return;
    gsap.from(el, {
      y: 30,
      opacity: 0,
      duration: 0.85,
      ease: "expo.out",
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    });
  });

  gsap.utils.toArray(".h2").forEach((el) => {
    gsap.from(el, {
      y: 22,
      opacity: 0,
      duration: 0.9,
      ease: "expo.out",
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    });
  });

  /* Refresh ScrollTrigger once images finish loading */
  window.addEventListener("load", () => ScrollTrigger.refresh());
  document.querySelectorAll("img[loading='lazy']").forEach((img) => {
    img.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
  });
})();
