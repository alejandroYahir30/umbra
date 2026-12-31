
/* ========================================
   UMBRA — SCROLL EXPERIENCE
   Developed by Velora Studio
======================================== */

const logo = document.getElementById("brandLogo");
const brandSlot = document.getElementById("brandSlot");
const header = document.getElementById("header");
const intro = document.getElementById("intro");
const introBottom = document.getElementById("introBottom");
const introTop = document.querySelector(".intro-top");

const menuButton = document.getElementById("menuButton");
const mobileMenu = document.getElementById("mobileMenu");

const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);

/* ========================================
   MOBILE MENU
======================================== */

function closeMenu() {
    mobileMenu.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
}

menuButton.addEventListener("click", () => {

    const isOpen = mobileMenu.classList.toggle("is-open");

    menuButton.setAttribute(
        "aria-expanded",
        String(isOpen)
    );

});

mobileMenu.querySelectorAll("a").forEach((link) => {

    link.addEventListener("click", closeMenu);

});

/* ========================================
   SMOOTH NAVIGATION
======================================== */

document.querySelectorAll('a[href^="#"]').forEach((link) => {

    link.addEventListener("click", (event) => {

        const target = document.querySelector(
            link.getAttribute("href")
        );

        if (!target) return;

        event.preventDefault();

        target.scrollIntoView({
            behavior: reducedMotion.matches ? "instant" : "smooth",
            block: "start"
        });

    });

});

/* ========================================
   LOGO ANIMATION
======================================== */

function initializeAnimation() {

    if (
        typeof gsap === "undefined" ||
        typeof ScrollTrigger === "undefined"
    ) {

        console.warn("GSAP no está disponible.");

        window.addEventListener("scroll", fallbackAnimation);
        window.addEventListener("resize", fallbackAnimation);

        fallbackAnimation();

        return;
    }

    gsap.registerPlugin(ScrollTrigger);

    gsap.set(logo, {
    x: 0,
    y: 0,
    xPercent: -50,
    yPercent: -50
    });

    const timeline = gsap.timeline({

        scrollTrigger: {

            trigger: intro,

            start: "top top",

            end: "bottom top",

            scrub: reducedMotion.matches ? true : 0.65,

            invalidateOnRefresh: true,

            onUpdate: (self) => {

                const active = self.progress > 0.85;

                header.classList.toggle(
                    "is-active",
                    active
                );

                header.inert = !active;

                if (!active) {
                    closeMenu();
                }

            }

        }

    });

    /* Logo: centro hacia esquina superior izquierda */

    timeline.to(logo, {

        left: () => {

            const rect = brandSlot.getBoundingClientRect();

            return rect.left + rect.width / 2;

        },

        top: () => {

            const rect = brandSlot.getBoundingClientRect();

            return rect.top + rect.height / 2;

        },

        width: () => brandSlot.offsetWidth,

        height: () => brandSlot.offsetHeight,

        duration: 1,

        ease: "none"

    }, 0);

    /* Desaparición de textos de entrada */

    timeline.to([introTop, introBottom], {

        opacity: 0,

        y: -25,

        duration: 0.35,

        ease: "none"

    }, 0);

    /* Aparición de navegación */

    timeline.to(header, {

        autoAlpha: 1,

        duration: 0.3,

        ease: "none"

    }, 0.7);

    header.inert = true;

    ScrollTrigger.refresh();

}

/* ========================================
   FALLBACK WITHOUT GSAP
======================================== */

function fallbackAnimation() {

    const progress = Math.min(
        1,
        Math.max(0, window.scrollY / intro.offsetHeight)
    );

    const rect = brandSlot.getBoundingClientRect();

    const mobile = window.innerWidth <= 768;

    const initialWidth = window.innerWidth * (
        mobile ? 0.9 : 0.85
    );

    const initialHeight = window.innerHeight * (
        mobile ? 0.5 : 0.65
    );

    const interpolate = (start, end) => {
        return start + (end - start) * progress;
    };

    logo.style.left = interpolate(
        window.innerWidth / 2,
        rect.left + rect.width / 2
    ) + "px";

    logo.style.top = interpolate(
        window.innerHeight / 2,
        rect.top + rect.height / 2
    ) + "px";

    logo.style.width = interpolate(
        initialWidth,
        rect.width
    ) + "px";

    logo.style.height = interpolate(
        initialHeight,
        rect.height
    ) + "px";

    const headerOpacity = Math.max(
        0,
        (progress - 0.7) / 0.3
    );

    header.style.opacity = headerOpacity;

    header.style.visibility = headerOpacity > 0
        ? "visible"
        : "hidden";

    introTop.style.opacity = 1 - progress;
    introBottom.style.opacity = 1 - progress;

    header.classList.toggle(
        "is-active",
        progress > 0.85
    );

    header.inert = progress <= 0.85;

    if (progress <= 0.85) {
        closeMenu();
    }

}

/* ========================================
   INITIALIZATION
======================================== */

window.addEventListener("load", () => {

    initializeAnimation();

});
