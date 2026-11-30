"use strict";

/* --------------------------------
   Environment
-------------------------------- */

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasFinePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/* --------------------------------
   Loader
-------------------------------- */

window.addEventListener("load", () => {
  const loader = document.querySelector("#loader");
  window.setTimeout(() => loader.classList.add("hide"), 1100);
});

/* --------------------------------
   Custom cursor and magnetic targets
-------------------------------- */

if (hasFinePointer && !reduceMotion) {
  document.body.classList.add("custom-cursor");

  const cursor = document.querySelector(".cursor");
  const cursorOutline = document.querySelector(".cursor-outline");
  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let outlineX = mouseX;
  let outlineY = mouseY;

  window.addEventListener("pointermove", (event) => {
    mouseX = event.clientX;
    mouseY = event.clientY;
    cursor.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
  }, { passive: true });

  function animateCursor() {
    outlineX += (mouseX - outlineX) * 0.16;
    outlineY += (mouseY - outlineY) * 0.16;
    cursorOutline.style.transform = `translate3d(${outlineX}px, ${outlineY}px, 0) translate(-50%, -50%)`;
    requestAnimationFrame(animateCursor);
  }
  animateCursor();

  document.querySelectorAll("a, .magnetic").forEach((element) => {
    element.addEventListener("pointerenter", () => cursorOutline.classList.add("large"));
    element.addEventListener("pointerleave", () => cursorOutline.classList.remove("large"));
  });

  document.querySelectorAll(".magnetic").forEach((element) => {
    element.addEventListener("pointermove", (event) => {
      const rect = element.getBoundingClientRect();
      const x = event.clientX - rect.left - rect.width / 2;
      const y = event.clientY - rect.top - rect.height / 2;
      element.style.transform = `translate(${x * 0.08}px, ${y * 0.08}px)`;
    });
    element.addEventListener("pointerleave", () => {
      element.style.transform = "translate(0, 0)";
    });
  });
}

/* --------------------------------
   Scroll chapters: read phase, then flight transition
-------------------------------- */

const panels = [...document.querySelectorAll(".scene-panel")];
const chapters = [...document.querySelectorAll(".scroll-chapter")];
const inners = panels.map((panel) => panel.querySelector(".panel-inner"));
const navLinks = [...document.querySelectorAll(".navbar nav a")];
const totalPanels = panels.length;

const readLengths = [];
const rampLengths = [];
const starts = [];

let currentPosition = 0;
let targetPosition = 0;
let previousScroll = window.scrollY;
let scrollVelocity = 0;

function measureChapters() {
  const viewport = window.innerHeight;
  chapters.forEach((chapter, index) => {
    const inner = inners[index];
    const scrollRange = Math.max(0, inner.scrollHeight - inner.clientHeight);
    const read = Math.max(viewport * 0.9, scrollRange + viewport * 0.15);
    const ramp = index === totalPanels - 1 ? 0 : viewport * 0.7;

    readLengths[index] = read;
    rampLengths[index] = ramp;
    chapter.style.height = `${read + ramp}px`;
  });

  starts[0] = 0;
  for (let i = 1; i < totalPanels; i++) {
    starts[i] = starts[i - 1] + readLengths[i - 1] + rampLengths[i - 1];
  }
}

function updateFromScroll() {
  const y = window.scrollY;
  let index = totalPanels - 1;
  for (let i = 0; i < totalPanels; i++) {
    if (y < starts[i] + readLengths[i] + rampLengths[i]) {
      index = i;
      break;
    }
  }

  const local = y - starts[index];
  const read = readLengths[index];
  const inner = inners[index];
  const maxScroll = Math.max(0, inner.scrollHeight - inner.clientHeight);

  if (local <= read) {
    // Static reading phase: scroll the section's own content, stay on this panel.
    inner.scrollTop = clamp(local / read, 0, 1) * maxScroll;
    targetPosition = index;
  } else {
    // Content finished: now the flight to the next panel begins.
    inner.scrollTop = maxScroll;
    const q = clamp((local - read) / (rampLengths[index] || 1), 0, 1);
    const eased = q * q * (3 - 2 * q);
    targetPosition = Math.min(totalPanels - 1, index + eased);
  }

  inners.forEach((other, i) => {
    if (i < index) other.scrollTop = Math.max(0, other.scrollHeight - other.clientHeight);
    else if (i > index) other.scrollTop = 0;
  });
}

function setPanelState(panel, index) {
  const distance = index - currentPosition;
  const absoluteDistance = Math.abs(distance);
  const isActive = absoluteDistance < 0.5;

  if (reduceMotion) {
    panel.style.transform = "none";
    panel.style.opacity = isActive ? "1" : "0";
    panel.style.visibility = isActive ? "visible" : "hidden";
  } else {
    const translateX = distance * 70;
    const translateZ = -absoluteDistance * 420;
    const rotateY = clamp(distance * -7, -14, 14);
    const scale = clamp(1 - absoluteDistance * 0.05, 0.9, 1);
    const opacity = clamp(1 - absoluteDistance * 1.25, 0, 1);

    panel.style.transform = `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`;
    panel.style.opacity = opacity;
    panel.style.visibility = absoluteDistance < 1 ? "visible" : "hidden";
  }

  panel.classList.toggle("active", isActive);
}

function renderFlight() {
  currentPosition += (targetPosition - currentPosition) * (reduceMotion ? 1 : 0.14);
  panels.forEach(setPanelState);

  const nearest = panels[Math.round(currentPosition)];
  navLinks.forEach((link) => link.classList.toggle("active", link.hash === `#${nearest.id}`));

  requestAnimationFrame(renderFlight);
}

function onScroll() {
  const currentScroll = window.scrollY;
  scrollVelocity = Math.abs(currentScroll - previousScroll);
  previousScroll = currentScroll;
  updateFromScroll();
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", () => {
  measureChapters();
  updateFromScroll();
});

measureChapters();
updateFromScroll();
renderFlight();

/* --------------------------------
   Navigation
-------------------------------- */

const nav = document.querySelector("#nav");
const menuToggle = document.querySelector("#menuToggle");

function closeMenu() {
  nav.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.textContent = "Menu";
  document.body.classList.remove("menu-open");
}

menuToggle.addEventListener("click", () => {
  const open = nav.classList.toggle("is-open");
  menuToggle.setAttribute("aria-expanded", String(open));
  menuToggle.textContent = open ? "Close" : "Menu";
  document.body.classList.toggle("menu-open", open);
});

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  link.addEventListener("click", (event) => {
    const targetId = link.getAttribute("href");
    if (!targetId || targetId === "#") return;
    const target = document.querySelector(targetId);
    if (!target) return;

    event.preventDefault();
    closeMenu();

    const index = Number(target.dataset.index);
    if (!Number.isNaN(index)) {
      window.scrollTo({ top: starts[index], behavior: reduceMotion ? "auto" : "smooth" });
    }
  });
});

/* --------------------------------
   Starfield
-------------------------------- */

const canvas = document.querySelector("#space");
const context = canvas.getContext("2d");
let width;
let height;

const stars = [];
const starCount = 180;

function createStar() {
  return {
    x: (Math.random() - 0.5) * width,
    y: (Math.random() - 0.5) * height,
    z: Math.random() * width,
    previousZ: 0
  };
}

function resizeCanvas() {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
  stars.length = 0;
  for (let i = 0; i < starCount; i++) stars.push(createStar());
  if (reduceMotion) drawStars();
}

function drawStars() {
  context.clearRect(0, 0, width, height);
  const centerX = width / 2;
  const centerY = height / 2;
  const speed = reduceMotion ? 0 : 1.2 + Math.min(scrollVelocity * 0.3, 22);

  for (const star of stars) {
    star.previousZ = star.z;
    star.z -= speed;

    if (star.z <= 1) {
      Object.assign(star, createStar());
      star.z = width;
      star.previousZ = star.z;
    }

    const scale = width / star.z;
    const x = star.x * scale + centerX;
    const y = star.y * scale + centerY;
    const previousScale = width / star.previousZ;
    const previousX = star.x * previousScale + centerX;
    const previousY = star.y * previousScale + centerY;
    const depth = 1 - star.z / width;
    const size = Math.max(0.4, depth * 2);

    context.beginPath();
    context.moveTo(previousX, previousY);
    context.lineTo(x, y);
    context.lineWidth = size;
    context.strokeStyle = `rgba(246,130,31,${depth * 0.55})`;
    context.stroke();
  }

  if (!reduceMotion) requestAnimationFrame(drawStars);
}

resizeCanvas();
drawStars();
window.addEventListener("resize", resizeCanvas);
