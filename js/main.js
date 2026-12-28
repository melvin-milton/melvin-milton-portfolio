/**
 * Home Page Interactive Enhancements
 * --------------------------------------------------------------------------
 * Subtle, performance-friendly depth parallax on desktop pointer movement.
 * Automatically disabled on touch devices and when reduced motion is preferred.
 */

(function () {
  "use strict";

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const supportsFinePointer = window.matchMedia("(pointer: fine)").matches;

  if (prefersReducedMotion || !supportsFinePointer) return;

  const hero = document.querySelector(".hero");
  const wordmarkWrap = document.querySelector(".hero__wordmark-wrap");
  const character = document.querySelector(".hero__character");

  if (!hero || !wordmarkWrap || !character) return;

  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let rafId = null;

  function animate() {
    currentX += (targetX - currentX) * 0.08;
    currentY += (targetY - currentY) * 0.08;

    wordmarkWrap.style.transform = `translate(calc(-50% + ${currentX * -10}px), calc(-50% + ${currentY * -6}px))`;
    character.style.transform = `translate(${currentX * 8}px, ${currentY * 4}px)`;

    if (Math.abs(targetX - currentX) > 0.001 || Math.abs(targetY - currentY) > 0.001) {
      rafId = window.requestAnimationFrame(animate);
    } else {
      rafId = null;
    }
  }

  hero.addEventListener("pointermove", (event) => {
    const rect = hero.getBoundingClientRect();
    targetX = (event.clientX / rect.width - 0.5) * 2;
    targetY = (event.clientY / rect.height - 0.5) * 2;

    if (!rafId) {
      rafId = window.requestAnimationFrame(animate);
    }
  });

  hero.addEventListener("pointerleave", () => {
    targetX = 0;
    targetY = 0;
    if (!rafId) {
      rafId = window.requestAnimationFrame(animate);
    }
  });
})();
