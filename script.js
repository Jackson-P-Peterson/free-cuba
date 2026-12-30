const navToggle = document.querySelector(".nav-toggle");
const siteNav = document.querySelector("#site-nav");
const form = document.querySelector("#pledge-form");
const formStatus = document.querySelector("#form-status");
const pledgeCount = document.querySelector("#pledge-count");
const STORAGE_KEY = "free-cuba-pledges";

function getPledges() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function renderPledgeCount() {
  const count = getPledges().length;
  pledgeCount.textContent = count
    ? `${count} pledge${count === 1 ? "" : "s"} saved on this device.`
    : "Be the first pledge on this device.";
}

navToggle?.addEventListener("click", () => {
  const open = siteNav.classList.toggle("is-open");
  navToggle.setAttribute("aria-expanded", String(open));
});

siteNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    siteNav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
  });
});

const counters = document.querySelectorAll("[data-count]");
const counterObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      const target = Number(el.dataset.count);
      const suffix = el.dataset.suffix || "";
      const duration = 1100;
      const start = performance.now();

      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        const value = Math.round(target * (1 - Math.pow(1 - progress, 3)));
        el.textContent = `${value.toLocaleString()}${suffix}`;
        if (progress < 1) requestAnimationFrame(tick);
      };

      requestAnimationFrame(tick);
      counterObserver.unobserve(el);
    });
  },
  { threshold: 0.4 }
);

counters.forEach((counter) => counterObserver.observe(counter));

document.querySelectorAll(".section, .july, .brief-card, .prisoner-grid article").forEach((el) => {
  el.classList.add("reveal");
});

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const email = String(data.get("email") || "").trim();
  const cause = String(data.get("cause") || "").trim();
  const agree = data.get("agree");

  if (!name || !email || !cause || !agree) {
    formStatus.textContent = "Please complete every field and confirm the pledge.";
    return;
  }

  const pledges = getPledges();
  pledges.push({ name, email, cause, at: new Date().toISOString() });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pledges));
  form.reset();
  formStatus.textContent = `Thank you, ${name}. Your pledge is saved on this device.`;
  renderPledgeCount();
});

renderPledgeCount();
