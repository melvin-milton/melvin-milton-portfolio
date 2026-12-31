/**
 * Navigation Configuration & Controller
 * --------------------------------------------------------------------------
 * Centralized route table shared across Home, Introduction, About Me,
 * and future pages.
 *
 * Works cleanly from both root (index.html) and nested pages (pages/*.html)
 * using the `data-base-path` attribute on <body> ("" on root, "../" in pages/).
 */

(function () {
  "use strict";

  const ROUTES = [
    { id: "introduction", label: "Introduction", footerLabel: "Introduction", href: "pages/introduction.html", implemented: true },
    { id: "about", label: "About Me", footerLabel: "About Me", href: "pages/about.html", implemented: true },
    { id: "skills", label: "Technical Skills", footerLabel: "Technical Skills", href: "skills/index.html", implemented: true },
    { id: "projects", label: "Projects", footerLabel: "My Projects", href: "projects/index.html", implemented: true },
    { id: "education", label: "Education", footerLabel: "Education", href: "education/index.html", implemented: true },
    { id: "contact", label: "Contact Me", footerLabel: "Contact Me", href: "contact/index.html", implemented: true },
  ];

  // Expose config cleanly for reuse across pages & buttons
  window.PORTFOLIO_ROUTES = ROUTES;

  const basePath = document.body.dataset.basePath || "";
  const currentPageId = document.body.dataset.page || "home";

  const toggleBtn = document.getElementById("menu-toggle");
  const panel = document.getElementById("site-nav-panel");
  const backdrop = document.getElementById("nav-backdrop");
  const linksList = document.getElementById("nav-links-list");
  const statusToast = document.getElementById("route-status");

  let isOpen = false;
  let toastTimer = null;

  /**
   * Resolve a route href relative to the current document depth.
   */
  function resolveHref(href) {
    return `${basePath}${href}`;
  }

  /**
   * Detect active page ID based on explicit body attribute, URL path, or hash.
   */
  function getActiveRouteId() {
    if (currentPageId && ROUTES.some((r) => r.id === currentPageId)) {
      return currentPageId;
    }

    const path = window.location.pathname.toLowerCase();
    const matched = ROUTES.find((r) => path.endsWith(r.href.toLowerCase()));
    if (matched) return matched.id;

    const hash = window.location.hash.replace("#", "").trim().toLowerCase();
    if (hash && ROUTES.some((r) => r.id === hash)) {
      return hash;
    }

    return null;
  }

  /**
   * Show subtle feedback toast (used for unbuilt pages or missing resume PDF).
   */
  function showStatusMessage(message) {
    if (!statusToast) return;

    statusToast.textContent = message;
    statusToast.hidden = false;

    void statusToast.offsetWidth;
    statusToast.classList.add("is-visible");

    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      statusToast.classList.remove("is-visible");
      window.setTimeout(() => {
        if (!statusToast.classList.contains("is-visible")) {
          statusToast.hidden = true;
        }
      }, 260);
    }, 3000);
  }

  // Expose helper so page CTAs (e.g. "Explore My Projects" / "Download My Resume") can reuse it
  window.portfolioShowStatus = showStatusMessage;

  /**
   * Highlight the active navigation item.
   */
  function updateActiveLink(activeId) {
    if (!linksList) return;
    const links = linksList.querySelectorAll(".nav-panel__link");
    links.forEach((link) => {
      const isActive = link.dataset.routeId === activeId;
      link.classList.toggle("is-active", isActive);
      if (isActive) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  /**
   * Render navigation links from ROUTES array.
   */
  function renderLinks() {
    if (!linksList) return;

    const activeId = getActiveRouteId();
    const fragment = document.createDocumentFragment();

    ROUTES.forEach((route, index) => {
      const li = document.createElement("li");
      li.className = "nav-panel__item";

      const link = document.createElement("a");
      link.className = "nav-panel__link";
      link.href = route.implemented ? resolveHref(route.href) : `#${route.id}`;
      link.dataset.routeId = route.id;

      if (route.id === activeId) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }

      const idx = document.createElement("span");
      idx.className = "nav-panel__link-index";
      idx.setAttribute("aria-hidden", "true");
      idx.textContent = String(index + 1).padStart(2, "0");

      const label = document.createElement("span");
      label.className = "nav-panel__link-label";
      label.textContent = route.label;

      const indicator = document.createElement("span");
      indicator.className = "nav-panel__link-indicator";
      indicator.setAttribute("aria-hidden", "true");

      link.appendChild(idx);
      link.appendChild(label);
      link.appendChild(indicator);

      link.addEventListener("click", (event) => {
        if (!route.implemented) {
          event.preventDefault();
          closeMenu();
          showStatusMessage(`${route.label} page is ready to be connected next.`);
        } else if (route.id === currentPageId) {
          event.preventDefault();
          closeMenu();
        }
      });

      li.appendChild(link);
      fragment.appendChild(li);
    });

    linksList.innerHTML = "";
    linksList.appendChild(fragment);
  }

  /**
   * Ensure brand/logo links always resolve cleanly to index.html.
   */
  function bindHomeLinks() {
    document.querySelectorAll("[data-home-link]").forEach((el) => {
      el.setAttribute("href", resolveHref("index.html"));
    });
  }

  /**
   * Open the navigation panel smoothly.
   */
  function openMenu() {
    if (!panel || !backdrop || !toggleBtn || isOpen) return;
    isOpen = true;

    panel.hidden = false;
    backdrop.hidden = false;

    void panel.offsetWidth;

    panel.classList.add("is-open");
    backdrop.classList.add("is-open");
    panel.setAttribute("aria-hidden", "false");
    toggleBtn.setAttribute("aria-expanded", "true");
    toggleBtn.setAttribute("aria-label", "Close navigation menu");
    document.body.classList.add("nav-open");

    const targetFocus =
      panel.querySelector(".nav-panel__link.is-active") ||
      panel.querySelector(".nav-panel__link");
    if (targetFocus) {
      window.setTimeout(() => targetFocus.focus(), 140);
    }
  }

  /**
   * Close the navigation panel smoothly.
   */
  function closeMenu() {
    if (!panel || !backdrop || !toggleBtn || !isOpen) return;
    isOpen = false;

    panel.classList.remove("is-open");
    backdrop.classList.remove("is-open");
    panel.setAttribute("aria-hidden", "true");
    toggleBtn.setAttribute("aria-expanded", "false");
    toggleBtn.setAttribute("aria-label", "Open navigation menu");
    document.body.classList.remove("nav-open");

    toggleBtn.focus();

    window.setTimeout(() => {
      if (!isOpen) {
        panel.hidden = true;
        backdrop.hidden = true;
      }
    }, 420);
  }

  function toggleMenu() {
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  }

  function handleKeydown(event) {
    if (!isOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
      return;
    }

    if (event.key === "Tab" && panel && toggleBtn) {
      const focusable = [
        toggleBtn,
        ...Array.from(panel.querySelectorAll("a[href], button:not([disabled])")),
      ];
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  /**
   * Render consistent 6-link footer navigation across every page from ROUTES.
   */
  function renderFooterLinks() {
    const activeId = getActiveRouteId();
    document.querySelectorAll(".site-footer__links").forEach((container) => {
      const fragment = document.createDocumentFragment();
      ROUTES.forEach((route) => {
        const a = document.createElement("a");
        a.className = "site-footer__link";
        a.href = resolveHref(route.href);
        a.textContent = route.footerLabel || route.label;
        if (route.id === activeId) {
          a.setAttribute("aria-current", "page");
        }
        fragment.appendChild(a);
      });
      container.innerHTML = "";
      container.appendChild(fragment);
    });
  }

  if (toggleBtn && panel && backdrop && linksList) {
    toggleBtn.addEventListener("click", toggleMenu);
    backdrop.addEventListener("click", closeMenu);
    document.addEventListener("keydown", handleKeydown);
    window.addEventListener("hashchange", () => updateActiveLink(getActiveRouteId()));
    renderLinks();
  }

  renderFooterLinks();
  bindHomeLinks();
})();
