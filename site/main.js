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
    ["Chờ xác nhận", "Sinh viên vừa bấm đặt và thấy giờ dự kiến — đơn lập tức hiện ở đầu hàng đợi của cửa hàng."],
    ["Đang chuẩn bị", "Quán xác nhận đơn và báo thời gian nấu — màn hình sinh viên cập nhật tiến độ tức thì."],
    ["Đang giao", "Món rời bếp tới khu ký túc xá / dãy trọ — sinh viên theo dõi tuyến giao và thời gian còn lại."],
    ["Đã tới điểm hẹn", "Cửa hàng báo đã tới cổng KTX hoặc đầu dãy trọ — sinh viên xuống nhận món ngay khi còn nóng."],
    ["Đã giao", "Xác nhận nhận hàng thành công — cả hai phía đóng đơn và mở phần đánh giá món."],
  ];

  const tabs = Array.from(document.querySelectorAll("#flow-tabs .status-tab"));
  const laneItems = Array.from(document.querySelectorAll(".lane li[data-steps]"));
  const flowLive = document.getElementById("flow-live");
  let activeStep = 0;
  let autoTimer = 0;

  const setFlowStep = (index) => {
    activeStep = index;
    const key = String(index);
    tabs.forEach((tab, i) => {
      const on = i === index;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", String(on));
    });
    laneItems.forEach((li) => {
      const list = li.dataset.steps ? li.dataset.steps.split(",") : [];
      li.classList.toggle("is-active", list.includes(key));
    });
    if (flowLive && FLOW_NOTES[index]) {
      const [label, desc] = FLOW_NOTES[index];
      flowLive.innerHTML = `<strong>${label}:</strong> ${desc}`;
    }
  };

  if (tabs.length) {
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        clearInterval(autoTimer);
        setFlowStep(Number(tab.dataset.step));
      });
    });

    if (!reduce) {
      const flowSection = document.getElementById("luong");
      if (flowSection && "IntersectionObserver" in window) {
        const io = new IntersectionObserver(
          (entries) => {
            if (entries[0].isIntersecting) {
              if (!autoTimer) {
                autoTimer = window.setInterval(() => {
                  setFlowStep((activeStep + 1) % tabs.length);
                }, 3800);
              }
            } else if (autoTimer) {
              clearInterval(autoTimer);
              autoTimer = 0;
            }
          },
          { threshold: 0.35 }
        );
        io.observe(flowSection);
      }
    }
  }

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
    .from(".hero__meta > div", { y: 10, opacity: 0, duration: 0.65, stagger: 0.05 }, 0.44)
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

  /* Delivery route SVG animation inside hero */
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
    gsap.timeline({ repeat: -1, repeatDelay: 1.5 })
      .set(proxy, { p: 0 })
      .set(routeLive, { strokeDasharray: len, strokeDashoffset: len })
      .set(routeDot, { attr: { r: 5.5 } })
      .to(routeLive, { strokeDashoffset: 0, duration: 4.2, ease: "power2.inOut" }, 0)
      .to(proxy, { p: 1, duration: 4.2, ease: "power2.inOut", onUpdate: () => place(proxy.p) }, 0)
      .to(routeDot, { attr: { r: 8 }, duration: 0.28, yoyo: true, repeat: 1, ease: "power2.inOut" }, 4.0);
  }

  /* Hero phone gently scrolls screen content as user scrolls down */
  gsap.fromTo(
    ".tile--phone img",
    { objectPosition: "50% 0%" },
    {
      objectPosition: "50% 100%",
      ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: 0.4 },
    }
  );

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

  /* Subtle drift on contextual store photo */
  gsap.fromTo(
    ".problem__photo img",
    { scale: 1.07, yPercent: -2 },
    {
      scale: 1,
      yPercent: 2,
      ease: "none",
      scrollTrigger: { trigger: ".problem__photo", start: "top bottom", end: "bottom top", scrub: true },
    }
  );

  /* Pinned horizontal screens showcase (desktop >= 901px) */
  const track = document.getElementById("track");
  const bar = document.getElementById("track-progress");
  const stepLabel = document.getElementById("track-step");

  if (track) {
    gsap.matchMedia().add("(min-width: 901px)", () => {
      const travel = () =>
        Math.max(0, track.scrollWidth - document.documentElement.clientWidth + 16);

      const tween = gsap.to(track, {
        x: () => -travel(),
        ease: "none",
        scrollTrigger: {
          trigger: ".screens",
          start: "top top",
          end: () => "+=" + Math.max(760, travel() * 1.05),
          pin: true,
          scrub: 0.55,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (bar) bar.style.width = `${(self.progress * 100).toFixed(2)}%`;
            if (stepLabel) {
              const current = Math.min(4, Math.max(1, Math.round(self.progress * 3) + 1));
              stepLabel.textContent = `0${current} / 04`;
            }
          },
        },
      });

      gsap.utils.toArray(".screen-card").forEach((card) => {
        gsap.fromTo(
          card.querySelector(".screen-card__phone"),
          { y: 20 },
          {
            y: 0,
            ease: "none",
            scrollTrigger: {
              trigger: card,
              containerAnimation: tween,
              start: "left 96%",
              end: "left 45%",
              scrub: true,
            },
          }
        );
      });
    });
  }

  /* Refresh ScrollTrigger once images finish loading */
  window.addEventListener("load", () => ScrollTrigger.refresh());
  document.querySelectorAll("img[loading='lazy']").forEach((img) => {
    img.addEventListener("load", () => ScrollTrigger.refresh(), { once: true });
  });
})();
