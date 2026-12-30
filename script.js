(() => {
  const config = window.FCA_CONFIG || {};
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Navigation */
  const navToggle = $(".nav-toggle");
  const siteNav = $("#site-nav");
  const setNav = (open) => {
    siteNav.classList.toggle("is-open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.textContent = open ? "Close" : "Menu";
  };
  navToggle.addEventListener("click", () => setNav(!siteNav.classList.contains("is-open")));
  $$("a", siteNav).forEach((a) => a.addEventListener("click", () => setNav(false)));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && siteNav.classList.contains("is-open")) {
      setNav(false);
      navToggle.focus();
    }
  });

  /* Counters and reveal */
  if (!reduceMotion && "IntersectionObserver" in window) {
    const counterObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        counterObserver.unobserve(el);
        const target = Number(el.dataset.count);
        const suffix = el.dataset.suffix || "";
        const start = performance.now();
        const tick = (now) => {
          const p = Math.min(Math.max((now - start) / 1100, 0), 1);
          el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString("en-US") + suffix;
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.4 });
    $$("[data-count]").forEach((el) => counterObserver.observe(el));

    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -40px 0px" });
    $$(".pillars article, .phases li, .brief-card, .crisis-grid article, .prisoner-grid article, .why-grid article").forEach((el) => {
      el.classList.add("reveal");
      revealObserver.observe(el);
    });
  }

  /* Program matcher */
  const goalGrid = $("#goal-grid");
  const goals = $$(".goal", goalGrid);
  const chips = $$(".chip");
  const matcherStatus = $("#matcher-status");
  const matcherClear = $("#matcher-clear");
  const offered = new Set();

  function updateMatches() {
    const scored = goals.map((goal, index) => {
      const needs = goal.dataset.resources.split(" ");
      const hits = needs.filter((r) => offered.has(r));
      // Funding helps every program, so specific skills count for more.
      const score = hits.reduce((sum, r) => sum + (r === "funding" ? 1 : 3), 0);
      return { goal, index, hits, score };
    });
    const best = Math.max(...scored.map((s) => s.score));
    let count = 0;
    scored.forEach(({ goal, hits, score }) => {
      const match = offered.size > 0 && score > 0 && (best < 3 || score >= 3);
      if (match) count++;
      goal.classList.toggle("is-match", match);
      goal.classList.toggle("is-dim", offered.size > 0 && !match);
      $(".goal-match", goal).hidden = !match;
      $$(".tags li", goal).forEach((li) => li.classList.toggle("on", hits.includes(li.dataset.res)));
    });
    [...scored].sort((a, b) => b.score - a.score || a.index - b.index).forEach(({ goal }) => goalGrid.appendChild(goal));
    chips.forEach((c) => c.setAttribute("aria-pressed", String(offered.has(c.dataset.filter))));
    matcherClear.hidden = offered.size === 0;
    matcherStatus.textContent = !offered.size
      ? "Select one or more to see the programs that need you."
      : count === goals.length
        ? "All six programs can use what you offer. Choose the one you care about most."
        : `${count} program${count === 1 ? "" : "s"} need${count === 1 ? "s" : ""} what you offer and ${count === 1 ? "is" : "are"} shown first.`;
  }

  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      const key = chip.dataset.filter;
      offered.has(key) ? offered.delete(key) : offered.add(key);
      updateMatches();
    })
  );
  matcherClear.addEventListener("click", () => {
    offered.clear();
    updateMatches();
    chips[0].focus();
  });

  /* Partner form */
  const form = $("#partner-form");
  const card = $(".form-card");
  const steps = $$(".step", form);
  const indicators = $$("[data-step-ind]", form);
  const backBtn = $("#step-back");
  const nextBtn = $("#step-next");
  const submitBtn = $("#step-submit");
  const formError = $("#form-error");
  const done = $("#form-done");
  const proposal = $("#f-proposal");
  let current = 1;

  const isOrg = () => form.elements.applicant.value === "organization";
  const checked = (name) => $$(`input[name="${name}"]:checked`, form);
  const labelsFor = (name) => checked(name).map((i) => i.nextElementSibling.textContent);
  const check = (name, value) => {
    const input = $$(`input[name="${name}"]`, form).find((i) => i.value === value);
    if (input) {
      input.checked = true;
      clearError(input.closest(".field"));
    }
  };

  function syncApplicant() {
    $$("[data-org-only]", form).forEach((el) => setGroup(el, isOrg()));
    $$("[data-ind-only]", form).forEach((el) => setGroup(el, !isOrg()));
  }
  function setGroup(el, on) {
    el.hidden = !on;
    $$("input, select, textarea", el).forEach((f) => (f.disabled = !on));
  }
  $$('input[name="applicant"]', form).forEach((r) => r.addEventListener("change", syncApplicant));

  const updateCount = () => {
    $("#proposal-count").textContent = `${proposal.value.length.toLocaleString("en-US")} / 3,000`;
  };
  proposal.addEventListener("input", updateCount);

  function clearError(field) {
    if (!field) return;
    $$(".field-error", field).forEach((e) => e.remove());
    $$("[aria-invalid]", field).forEach((f) => {
      f.removeAttribute("aria-invalid");
      const rest = (f.getAttribute("aria-describedby") || "").split(" ").filter((id) => id && !id.startsWith("err-"));
      rest.length ? f.setAttribute("aria-describedby", rest.join(" ")) : f.removeAttribute("aria-describedby");
    });
  }

  function showError(field, control, message) {
    clearError(field);
    const msg = document.createElement("span");
    msg.className = "field-error";
    msg.id = `err-${control.id || control.name}`;
    msg.textContent = message;
    field.appendChild(msg);
    control.setAttribute("aria-invalid", "true");
    control.setAttribute("aria-describedby", `${control.getAttribute("aria-describedby") || ""} ${msg.id}`.trim());
  }

  function normalizeUrl(value) {
    if (!value) return "";
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
      return url.hostname.includes(".") ? url.href : null;
    } catch {
      return null;
    }
  }

  function fieldMessage(f) {
    const value = f.value.trim();
    if (f.type === "checkbox") return f.required && !f.checked ? "Please confirm so we can contact you." : "";
    if (f.required && !value) return f.tagName === "SELECT" ? "Please choose an option." : "Please fill in this field.";
    if (f.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Please enter a valid email address.";
    if (f.name === "website" && normalizeUrl(value) === null) return "Please enter a valid website, like example.org.";
    if (f.minLength > 0 && value.length < f.minLength) return `Please add a little more detail (at least ${f.minLength} characters).`;
    return "";
  }

  function validateStep(n) {
    const step = steps[n - 1];
    let first = null;
    $$(".field", step).forEach((field) => {
      clearError(field);
      if (field.dataset.group) {
        const boxes = $$("input", field);
        if (!boxes.some((b) => b.checked)) {
          showError(field, boxes[0], "Please select at least one.");
          first = first || boxes[0];
        }
        return;
      }
      const f = $("input, select, textarea", field);
      if (!f || f.disabled) return;
      const message = fieldMessage(f);
      if (message) {
        showError(field, f, message);
        first = first || f;
      }
    });
    formError.textContent = first ? "Please check the highlighted fields." : "";
    if (first) first.focus();
    return !first;
  }

  form.addEventListener("input", (e) => {
    const field = e.target.closest(".field");
    if (field && $(".field-error", field)) clearError(field);
    if (!$(".field-error", form)) formError.textContent = "";
  });

  function renderReview() {
    const v = (name) => form.elements[name].value.trim();
    const rows = [
      [isOrg() ? "Organization" : "Background", isOrg() ? `${v("organization")} (${v("orgType")})` : v("profession")],
      ["Location", [v("city"), v("country")].filter(Boolean).join(", ")],
      ["Programs", labelsFor("programs").join(", ")],
      ["You offer", labelsFor("resources").join(", ")],
      ["Support", `${v("scale")} · ${v("timeline")}`],
    ];
    const review = $("#review");
    review.replaceChildren();
    const h = document.createElement("h3");
    h.textContent = "Review your details";
    const dl = document.createElement("dl");
    rows.forEach(([k, val]) => {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = k;
      dd.textContent = val;
      dl.append(dt, dd);
    });
    review.append(h, dl);
  }

  function goTo(n, focus = true) {
    current = n;
    steps.forEach((s, i) => (s.hidden = i !== n - 1));
    indicators.forEach((ind, i) => {
      ind.classList.toggle("done", i < n - 1);
      i === n - 1 ? ind.setAttribute("aria-current", "step") : ind.removeAttribute("aria-current");
    });
    backBtn.hidden = n === 1;
    nextBtn.hidden = n === steps.length;
    submitBtn.hidden = n !== steps.length;
    formError.textContent = "";
    if (n === steps.length) renderReview();
    if (focus) {
      $("legend", steps[n - 1]).focus({ preventScroll: true });
      if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: "start" });
    }
  }

  backBtn.addEventListener("click", () => goTo(current - 1));

  function collect() {
    const data = {};
    for (const [k, val] of new FormData(form)) data[k] = String(val).trim();
    data.programs = checked("programs").map((i) => i.value);
    data.resources = checked("resources").map((i) => i.value);
    data.consent = form.elements.consent.checked;
    if (data.website) data.website = normalizeUrl(data.website);
    return data;
  }

  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  let endpointPromise;
  function getEndpoint() {
    endpointPromise ||= (async () => {
      if (isLocal) {
        try {
          const res = await fetch("/api/health");
          if (res.ok && (await res.json()).service === "fca-local") return { url: "/api/partners", local: true };
        } catch {}
      }
      return config.formEndpoint ? { url: config.formEndpoint, local: false } : null;
    })();
    return endpointPromise;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (current < steps.length) {
      if (validateStep(current)) goTo(current + 1);
      return;
    }
    for (let n = 1; n <= steps.length; n++) {
      if (n !== current) {
        steps[n - 1].hidden = false;
        const ok = validateStep(n);
        steps[n - 1].hidden = true;
        if (!ok) {
          goTo(n);
          validateStep(n);
          return;
        }
      }
    }
    if (!validateStep(current) || submitBtn.disabled) return;

    submitBtn.disabled = true;
    submitBtn.textContent = "Sending…";
    try {
      const endpoint = await getEndpoint();
      if (!endpoint) {
        formError.textContent = "This form is not accepting submissions yet. Your details were not sent.";
        return;
      }
      const data = collect();
      const teams = labelsFor("programs");
      const payload = endpoint.local
        ? data
        : { ...data, programs: teams.join(", "), resources: labelsFor("resources").join(", "), routedTo: teams.map((t) => `${t} team`).join(", ") };
      if (!endpoint.local) {
        if (data.company_fax) return;
        delete payload.company_fax;
      }
      const res = await fetch(endpoint.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(String(res.status));
      const result = await res.json().catch(() => ({}));

      $("#done-title").textContent = `Thank you, ${data.name.split(/\s+/)[0]}`;
      $("#done-text").textContent = `We received your proposal${data.organization ? ` for ${data.organization}` : ""} and routed it to:`;
      $("#done-teams").replaceChildren(
        ...teams.map((t) => Object.assign(document.createElement("li"), { textContent: `${t} team` }))
      );
      $("#done-ref").textContent = result.id ? `Reference ${result.id}` : "";
      form.hidden = true;
      done.hidden = false;
      done.focus({ preventScroll: true });
      card.scrollIntoView({ block: "start" });
    } catch {
      formError.textContent = "We couldn’t send your proposal. Your answers are still here, so please try again.";
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit proposal";
    }
  });

  function resetForm() {
    form.reset();
    $$(".field", form).forEach(clearError);
    syncApplicant();
    updateCount();
    done.hidden = true;
    form.hidden = false;
    goTo(1, false);
  }
  $("#form-again").addEventListener("click", () => {
    resetForm();
    goTo(1);
  });

  function openForm() {
    if (!done.hidden) resetForm();
  }

  $$("[data-join]").forEach((link) =>
    link.addEventListener("click", () => {
      openForm();
      check("programs", link.dataset.join);
      offered.forEach((r) => check("resources", r));
    })
  );

  syncApplicant();

  /* Donations */
  const donate = $("#donate-form");
  const custom = $("#d-custom");
  const designation = $("#d-program");
  const donateError = $("#donate-error");
  const notice = $("#donate-notice");
  const giving = config.donations || {};
  const MIN = 5;
  const MAX = 100000;
  const TRUSTED_HOSTS = [
    "buy.stripe.com", "donate.stripe.com", "checkout.stripe.com",
    "paypal.com", "www.paypal.com", "www.paypal.me", "paypal.me",
    "givebutter.com", "donorbox.org", "www.zeffy.com", "zeffy.com",
    "square.link", "checkout.square.site",
  ];

  const money = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: n % 1 ? 2 : 0 });
  const frequency = () => donate.elements.frequency.value;
  const amount = () => {
    if (custom.value !== "" || custom.validity.badInput) return Math.round(Number(custom.value) * 100) / 100;
    return Number(donate.elements.amount.value);
  };
  const validAmount = (n) => Number.isFinite(n) && n >= MIN && n <= MAX;
  const target = () => (designation.value === "general" ? "where it’s needed most" : designation.selectedOptions[0].textContent);

  function checkoutFor(n) {
    const freq = frequency();
    const fixed = giving.links?.[freq]?.[String(n)];
    const raw = fixed || giving.checkoutUrl?.[freq];
    if (!raw) return null;
    try {
      const url = new URL(raw);
      if (url.protocol !== "https:" || !TRUSTED_HOSTS.includes(url.hostname)) {
        console.warn("Donation link ignored: it must be an https link from a supported payment provider.");
        return null;
      }
      if (!fixed && giving.amountParam) url.searchParams.set(giving.amountParam, String(n));
      if (giving.referenceParam) url.searchParams.set(giving.referenceParam, designation.value);
      return url.href;
    } catch {
      return null;
    }
  }

  function renderDonation() {
    const n = amount();
    const monthly = frequency() === "monthly";
    notice.hidden = true;
    donateError.textContent = "";
    custom.removeAttribute("aria-invalid");
    if (!validAmount(n)) {
      $("#donate-label").textContent = "Donate";
      $("#donate-summary").textContent = `Enter an amount between ${money(MIN)} and ${money(MAX)}.`;
      return;
    }
    $("#donate-label").textContent = `Donate ${money(n)}${monthly ? " / month" : ""}`;
    $("#donate-summary").textContent = `${monthly ? "Monthly" : "One-time"} gift of ${money(n)} ${designation.value === "general" ? "goes" : "goes to"} ${target()}.`;
  }

  donate.addEventListener("change", (e) => {
    if (e.target.name === "amount") custom.value = "";
    if (e.target !== custom) renderDonation();
  });
  custom.addEventListener("input", () => {
    const radios = $$('input[name="amount"]', donate);
    radios.forEach((r) => (r.checked = false));
    if (custom.value === "" && !custom.validity.badInput) radios.find((r) => r.defaultChecked).checked = true;
    renderDonation();
  });

  donate.addEventListener("submit", (e) => {
    e.preventDefault();
    const n = amount();
    if (!validAmount(n)) {
      donateError.textContent = `Please enter an amount between ${money(MIN)} and ${money(MAX)}.`;
      custom.setAttribute("aria-invalid", "true");
      custom.focus();
      return;
    }
    const url = checkoutFor(n);
    if (url) {
      window.location.assign(url);
      return;
    }
    const anyConfigured = ["once", "monthly"].some(
      (f) => giving.checkoutUrl?.[f] || Object.keys(giving.links?.[f] || {}).length
    );
    if (anyConfigured) {
      $("#notice-title").textContent = "That option isn’t available online.";
      $("#notice-text").textContent = "No payment was taken. Try another amount or frequency, or tell us about your intended gift.";
    }
    notice.hidden = false;
  });

  $("#donate-pledge").addEventListener("click", () => {
    openForm();
    check("resources", "funding");
    if (designation.value !== "general") check("programs", designation.value);
    const line = `I would like to give ${money(amount())}${frequency() === "monthly" ? " every month" : ""} ${designation.value === "general" ? "to support the work where it’s needed most" : `to the ${target()} program`}.`;
    if (!proposal.value.includes(line)) proposal.value = proposal.value ? `${proposal.value}\n\n${line}` : line;
    updateCount();
    $("#partner").scrollIntoView();
  });

  $$("[data-give]").forEach((link) =>
    link.addEventListener("click", () => {
      designation.value = link.dataset.give;
      renderDonation();
    })
  );

  renderDonation();
})();
