/* CampusBite landing — motion layer
   GSAP + ScrollTrigger + Lenis, self-hosted in /vendor. */

(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;

  /* ── Nav chrome (works with or without motion) ──────────────── */
  const nav = document.getElementById("nav");
  const themed = Array.from(document.querySelectorAll("[data-nav]"));
  let lastY = 0;
  const onScroll = () => {
    const y = window.scrollY;
    if (y > 360 && y > lastY + 3) nav.classList.add("is-hidden");
    else if (y < lastY - 3 || y < 140) nav.classList.remove("is-hidden");
    lastY = y;
    nav.classList.toggle("is-scrolled", y > 40);
    let theme = "dark";
    for (const el of themed) {
      const r = el.getBoundingClientRect();
      if (r.top <= 46 && r.bottom > 46) theme = el.dataset.nav;
    }
    if (nav.dataset.theme !== theme) nav.dataset.theme = theme;
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ── Links waiting on a URL (Behance/Figma) ───────────────────── */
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

  const hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  if (!hasGSAP || reduce) return;

  const { gsap } = window;
  const ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);

  /* ── Smooth scroll ──────────────────────────────────────────── */
  let lenis = null;
  if (typeof window.Lenis !== "undefined") {
    lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    window.__cbLenis = lenis; // exposed for QA/debug scrolling
    gsap.ticker.lagSmoothing(0);

    document.querySelectorAll('a[href^="#"]').forEach((a) => {
      a.addEventListener("click", (e) => {
        const id = a.getAttribute("href");
        if (!id || id === "#") return;
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        lenis.scrollTo(target, { offset: -70, duration: 1.15 });
      });
    });
  }

  /* ── Hero intro ─────────────────────────────────────────────── */
  gsap
    .timeline({ defaults: { ease: "expo.out" } })
    .from(".hero .kicker", { y: 18, opacity: 0, duration: 0.9 }, 0.1)
    .from(".hero__title .ln > span", { yPercent: 118, duration: 1.1, stagger: 0.09 }, 0.15)
    .from(".hero__lede", { y: 20, opacity: 0, duration: 0.9 }, 0.55)
    .from(".hero__cta > *", { y: 16, opacity: 0, duration: 0.8, stagger: 0.07 }, 0.68)
    .from(".hero__meta > div", { y: 14, opacity: 0, duration: 0.8, stagger: 0.07 }, 0.78)
    .from(".tile", { opacity: 0, scale: 0.94, yPercent: 6, duration: 1.2, stagger: 0.12 }, 0.35)
    .from(".hero__foot > *", { opacity: 0, duration: 0.9, stagger: 0.06 }, 0.9);

  /* Pointer parallax on hero tiles */
  if (fine) {
    const stage = document.getElementById("stage");
    const setters = gsap.utils.toArray(".tile").map((t) => ({
      depth: Number(t.dataset.depth || 10),
      x: gsap.quickTo(t, "x", { duration: 1.1, ease: "power3.out" }),
      y: gsap.quickTo(t, "y", { duration: 1.1, ease: "power3.out" }),
    }));

    stage.addEventListener("pointermove", (e) => {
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

  /* Hero drifts away as it leaves the viewport */
  gsap.to(".hero__inner", {
    yPercent: -5,
    opacity: 0.4,
    ease: "none",
    scrollTrigger: { trigger: ".hero", start: "bottom bottom", end: "bottom top", scrub: true },
  });

  /* ── Section reveals ────────────────────────────────────────── */
  gsap.utils.toArray("[data-reveal]").forEach((el) => {
    if (el.classList.contains("h2")) return; // .h2 has its own clip reveal below
    gsap.from(el, {
      y: 42,
      opacity: 0,
      duration: 1,
      ease: "expo.out",
      scrollTrigger: { trigger: el, start: "top 86%", once: true },
    });
  });

  gsap.utils.toArray(".h2").forEach((el) => {
    gsap.from(el, {
      clipPath: "inset(0 0 100% 0)",
      y: 24,
      duration: 1.05,
      ease: "expo.out",
      scrollTrigger: { trigger: el, start: "top 88%", once: true },
    });
  });

  /* ── Tuyến giao trong hero: vẽ rồi chạy lặp ─────────────────── */
  const routeLive = document.querySelector(".route__live");
  const routeDot = document.querySelector(".route__dot");
  if (routeLive && routeDot) {
    const len = routeLive.getTotalLength();
    const proxy = { p: 0 };
    const place = (p) => {
      const pt = routeLive.getPointAtLength(len * p);
      routeDot.setAttribute("cx", pt.x);
      routeDot.setAttribute("cy", pt.y);
    };
    place(0);
    gsap.timeline({ repeat: -1, repeatDelay: 1.6 })
      .set(proxy, { p: 0 })
      .set(routeLive, { strokeDasharray: len, strokeDashoffset: len })
      .set(routeDot, { attr: { r: 5.5 } })
      .to(routeLive, { strokeDashoffset: 0, duration: 4.4, ease: "power2.inOut" }, 0)
      .to(proxy, { p: 1, duration: 4.4, ease: "power2.inOut", onUpdate: () => place(proxy.p) }, 0)
      .to(routeDot, { attr: { r: 8 }, duration: 0.3, yoyo: true, repeat: 1, ease: "power2.inOut" }, 4.2);
  }

  /* ── Số liệu hero đếm lên ───────────────────────────────────── */
  gsap.utils.toArray(".hero__meta dt").forEach((dt) => {
    const target = Number(dt.textContent.trim());
    if (!Number.isFinite(target)) return;
    const width = dt.textContent.trim().length;
    const pad = (n) => String(n).padStart(width, "0");
    const counter = { v: 0 };
    gsap.to(counter, {
      v: target,
      duration: 1.5,
      delay: 0.85,
      ease: "power2.out",
      onUpdate: () => { dt.textContent = pad(Math.round(counter.v)); },
    });
  });

  /* ── Hero sống theo scroll: app tự cuộn trong phone ─────────── */
  gsap.fromTo(
    ".tile--phone img",
    { objectPosition: "50% 0%" },
    {
      objectPosition: "50% 100%",
      ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.4 },
    }
  );
  gsap.fromTo(
    ".tile--photo img",
    { yPercent: -3, scale: 1.08 },
    {
      yPercent: 3,
      scale: 1.02,
      ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
    }
  );

  /* ── Chữ nghiêng theo vận tốc cuộn, marquee tăng tốc ───────── */
  if (lenis) {
    const heads = gsap.utils
      .toArray(".h2")
      .map((el) => gsap.quickTo(el, "skewY", { duration: 0.55, ease: "power3" }));
    const mqTrack = document.querySelector(".marquee__track");
    const mqAnim = mqTrack ? mqTrack.getAnimations()[0] : null;
    lenis.on("scroll", ({ velocity }) => {
      const skew = gsap.utils.clamp(-5, 5, velocity * 0.9);
      heads.forEach((fn) => fn(skew));
      if (mqAnim) mqAnim.playbackRate = gsap.utils.clamp(0.6, 3.2, 1 + Math.abs(velocity) * 0.16);
    });
  /* Closing flow: curtain reveal driven by scroll */
  const flowFigure = document.querySelector(".closing__flow");
  if (flowFigure) {
    gsap.fromTo(
      flowFigure,
      { clipPath: "inset(16% 13% 16% 13% round 28px)", scale: 1.04 },
      {
        clipPath: "inset(0% 0% 0% 0% round 26px)",
        scale: 1,
        ease: "none",
        scrollTrigger: { trigger: flowFigure, start: "top 92%", end: "top 45%", scrub: true },
      }
    );
  }

  /* ── Nút hít theo con trỏ ───────────────────────────────────── */
  if (fine) {
    document.querySelectorAll(".btn").forEach((btn) => {
      const xTo = gsap.quickTo(btn, "x", { duration: 0.4, ease: "power3" });
      const yTo = gsap.quickTo(btn, "y", { duration: 0.4, ease: "power3" });
      btn.addEventListener("pointermove", (e) => {
        const r = btn.getBoundingClientRect();
        xTo((e.clientX - r.left - r.width / 2) * 0.18);
        yTo((e.clientY - r.top - r.height / 2) * 0.28);
      });
      btn.addEventListener("pointerleave", () => { xTo(0); yTo(0); });
    });
  }

  /* ── Bảng component hiện dần theo scroll ─────────────────────── */
  const board = document.querySelector(".details__board");
  if (board) {
    gsap.from(board.querySelectorAll(".dbox"), {
      y: 26,
      opacity: 0,
      duration: 0.7,
      ease: "power2.out",
      stagger: 0.07,
      scrollTrigger: { trigger: board, start: "top 84%", once: true },
    });
  }

  /* Problem photo: slow drift inside its frame */
  gsap.fromTo(
    ".problem__photo img",
    { scale: 1.1, yPercent: -2.5 },
    {
      scale: 1,
      yPercent: 2.5,
      ease: "none",
      scrollTrigger: { trigger: ".problem__photo", start: "top bottom", end: "bottom top", scrub: true },
    }
  );

  /* ── Pinned horizontal screens (desktop only) ───────────────── */
  const track = document.getElementById("track");
  const bar = document.getElementById("track-progress");

  if (track) {
    gsap.matchMedia().add("(min-width: 901px)", () => {
      const travel = () =>
        Math.max(0, track.scrollWidth - document.documentElement.clientWidth + 8);

      const tween = gsap.to(track, {
        x: () => -travel(),
        ease: "none",
        scrollTrigger: {
          trigger: ".screens",
          start: "top top",
          end: () => "+=" + Math.max(700, travel() * 1.05),
          pin: true,
          scrub: 0.6,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (bar) bar.style.width = `${(self.progress * 100).toFixed(2)}%`;
          },
        },
      });

      gsap.utils.toArray(".screen-card").forEach((card) => {
        gsap.fromTo(
          card.querySelector(".screen-card__phone"),
          { y: 30 },
          {
            y: 0,
            ease: "none",
            scrollTrigger: {
              trigger: card,
              containerAnimation: tween,
              start: "left 95%",
              end: "left 40%",
              scrub: true,
            },
          }
        );

        gsap.from(card.querySelectorAll(".screen-card__body > *"), {
          y: 22,
          opacity: 0,
          duration: 0.7,
          stagger: 0.07,
          ease: "power2.out",
          scrollTrigger: {
            trigger: card,
            containerAnimation: tween,
            start: "left 78%",
            once: true,
          },
        });
      });
    });
  }


  /* ── Recalculate once assets settle ─────────────────────────── */
  window.addEventListener("load", () => ScrollTrigger.refresh());
  document.querySelectorAll("img[loading='lazy']").forEach((img) => {
    img.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
  });
})();
