/*
 * Progressive enhancements. The site is fully usable without JavaScript:
 * project modals work via CSS-only checkboxes, filters are simply hidden.
 */
(function () {
    "use strict";

    document.documentElement.classList.add("js");

    /* ---------- Reveal on scroll ---------- */
    const revealItems = document.querySelectorAll(".reveal");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if ("IntersectionObserver" in window && !reduceMotion) {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
        );
        revealItems.forEach((item, index) => {
            item.style.setProperty("--reveal-delay", `${Math.min(index % 4, 3) * 70}ms`);
            observer.observe(item);
        });
    } else {
        revealItems.forEach((item) => item.classList.add("is-visible"));
    }

    /* ---------- Project modals: deep links, Escape, back button ---------- */
    const toggles = Array.from(document.querySelectorAll(".modal-checkbox"));

    if (toggles.length) {
        const bySlug = new Map(toggles.map((toggle) => [toggle.dataset.slug, toggle]));
        let lastTrigger = null;

        const currentSlug = () => decodeURIComponent(window.location.hash.slice(1));
        const openToggle = () => toggles.find((toggle) => toggle.checked);
        const baseUrl = () => window.location.pathname + window.location.search;

        function focusPanel(toggle) {
            const close = toggle.parentElement.querySelector(".modal__close");
            if (close) close.focus({ preventScroll: true });
        }

        function syncFromHash() {
            const target = bySlug.get(currentSlug());
            toggles.forEach((toggle) => {
                toggle.checked = toggle === target;
            });
            if (target) focusPanel(target);
        }

        function closeModal() {
            const open = openToggle();
            if (!open) return;
            if (history.state && history.state.modal === open.dataset.slug) {
                history.back(); // popstate will uncheck it
            } else {
                open.checked = false;
                history.replaceState(null, "", baseUrl());
            }
            const trigger = lastTrigger || open;
            trigger.focus({ preventScroll: true });
        }

        toggles.forEach((toggle) => {
            const close = toggle.parentElement.querySelector(".modal__close");
            if (close) {
                close.tabIndex = 0;
                close.setAttribute("role", "button");
                close.addEventListener("keydown", (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        closeModal();
                    }
                });
            }

            // Make the card itself focusable and keyboard operable
            const trigger = toggle.parentElement.querySelector(".project__trigger");
            if (trigger) {
                trigger.tabIndex = 0;
                trigger.setAttribute("role", "button");
                toggle.tabIndex = -1;
                trigger.addEventListener("keydown", (event) => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        toggle.checked = true;
                        toggle.dispatchEvent(new Event("change"));
                    }
                });
            }

            toggle.addEventListener("change", () => {
                if (toggle.checked) {
                    lastTrigger = trigger;
                    history.pushState({ modal: toggle.dataset.slug }, "", `#${toggle.dataset.slug}`);
                    focusPanel(toggle);
                } else {
                    toggle.checked = true; // let closeModal handle history consistently
                    closeModal();
                }
            });
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && openToggle()) closeModal();
        });

        window.addEventListener("popstate", syncFromHash);

        if (bySlug.has(currentSlug())) {
            syncFromHash();
        }
    }

    /* ---------- Project filters ---------- */
    const filterBar = document.querySelector(".filters");

    if (filterBar) {
        const chips = Array.from(filterBar.querySelectorAll(".filters__chip"));
        const projects = Array.from(document.querySelectorAll(".project[data-category]"));
        filterBar.hidden = false;

        filterBar.addEventListener("click", (event) => {
            const chip = event.target.closest(".filters__chip");
            if (!chip) return;
            const filter = chip.dataset.filter;

            chips.forEach((item) => {
                const active = item === chip;
                item.classList.toggle("is-active", active);
                item.setAttribute("aria-pressed", String(active));
            });

            projects.forEach((project) => {
                project.hidden = filter !== "all" && project.dataset.category !== filter;
            });
        });
    }
})();
