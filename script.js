/* =========================================================
   SITES BY MAX: quiz flow, forms, reveals
   ========================================================= */

const WEB3FORMS_KEY = "56f08e83-dc6c-4f55-8520-8ddd4957a587";

// storage throws when the browser blocks cookies; the page has to work without it
const store = {
  get(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  },
};

/* Resolves only once the form service confirms it has the message. Throws if it's
   offline, over its limit, or takes too long, so callers never thank someone for a lost lead. */
async function sendLead(fields) {
  const res = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ access_key: WEB3FORMS_KEY, ...fields }),
    signal: AbortSignal.timeout?.(20000),
  });
  const out = await res.json();
  if (!out.success) throw new Error(out.message || "send failed");
}

/* ---------- quiz ---------- */

const quiz = document.getElementById("quiz");
const dots = document.getElementById("quizDots");
const answers = { name: "", business: "", phone: "", notes: "", email: "" };

const QUESTION_ORDER = ["name", "business", "phone", "notes", "email"];

const BACK_TARGETS = {
  name: "opener",
  business: "name",
  phone: "business",
  notes: "phone",
  email: "notes",
};

const backBtn = document.getElementById("quizBack");

let quizReady = false;       // the visitor has scrolled or waited long enough to be asked
let quizStarted = false;
let quizSending = false;
let headedToContact = false; // going to the contact form beats being asked
let contactInView = false;
let focusBeforeQuiz = null;

/* The quiz would cover the contact form, so it stays closed while that's on screen.
   One that's already started comes back, with its answers, when they scroll away. */
function updateQuiz() {
  quiz.classList.toggle("is-open", quizReady && !contactInView && (quizStarted || !headedToContact));
}

function showStep(id) {
  quiz.querySelectorAll(".quiz-step").forEach((s) => s.classList.remove("is-active"));
  const step = quiz.querySelector(`[data-step="${id}"]`);
  step.classList.add("is-active");

  const heading = step.querySelector(".quiz-q");
  if (heading) quiz.setAttribute("aria-labelledby", heading.id);

  backBtn.hidden = !(id in BACK_TARGETS);

  const qIndex = QUESTION_ORDER.indexOf(id);
  dots.classList.toggle("is-visible", qIndex > -1);
  if (qIndex > -1) {
    dots.querySelectorAll("span").forEach((d, i) => d.classList.toggle("is-done", i <= qIndex));
    const input = step.querySelector("input");
    if (input) setTimeout(() => input.focus(), 120);
  }

  if (id === "business") {
    document.getElementById("qBusinessLabel").textContent = answers.name
      ? `What kind of business do you run, ${answers.name}?`
      : "What kind of business do you run?";
  }
}

function dismissQuiz() {
  store.set("sbm_quiz_done", "1");
  quizReady = false;
  updateQuiz();
  quiz.classList.add("is-dismissed");
  const focusIsOurs = quiz.contains(document.activeElement) || document.activeElement === document.body;
  if (focusIsOurs && focusBeforeQuiz) focusBeforeQuiz.focus({ preventScroll: true });
  setTimeout(() => quiz.remove(), 900);
}

function validEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

function validPhone(v) {
  const digits = v.replace(/\D/g, "");
  return /^[0-9()+\-.\s]+$/.test(v) && digits.length >= 7 && digits.length <= 15;
}

function revealReturningNote() {
  const returningNote = document.getElementById("contactReturningNote");
  if (returningNote) returningNote.hidden = false;
}

async function submitQuizLead() {
  if (quizSending) return; // a second tap or Enter would send the lead twice
  quizSending = true;

  const btn = quiz.querySelector('[data-action="finish"]');
  const sendError = quiz.querySelector("#qSendError");
  btn.textContent = "Sending…";
  sendError.hidden = true;

  try {
    await sendLead({
      subject: `Quiz lead: ${answers.name || "someone"} (${answers.business || "unknown business"})`,
      from_name: "Sites by Max quiz",
      name: answers.name,
      business: answers.business,
      phone: answers.phone,
      message: answers.notes,
      email: answers.email,
    });
  } catch (err) {
    sendError.hidden = false;
    btn.textContent = "Send it";
    quizSending = false;
    return;
  }

  // not "sbm_quiz_lead": older visits could save that one without the lead being sent
  store.set("sbm_quiz_sent", "1");
  revealReturningNote();
  quiz.querySelector("#qDoneLine").textContent = answers.name ? `Talk soon, ${answers.name}.` : "Talk soon.";
  showStep("done");
  setTimeout(dismissQuiz, 1400);
}

/* ties the message to its field, so screen readers read them together */
function setFieldError(inputId, errorId, show) {
  const input = document.getElementById(inputId);
  document.getElementById(errorId).hidden = !show;
  if (show) {
    input.setAttribute("aria-invalid", "true");
    input.setAttribute("aria-describedby", errorId);
  } else {
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
  }
}

function advanceFrom(stepId) {
  if (stepId === "name") {
    answers.name = document.getElementById("qName").value.trim();
    showStep("business");
  } else if (stepId === "business") {
    answers.business = document.getElementById("qBusiness").value.trim();
    showStep("phone");
  } else if (stepId === "phone") {
    const v = document.getElementById("qPhone").value.trim();
    setFieldError("qPhone", "qPhoneError", !validPhone(v));
    if (!validPhone(v)) return;
    answers.phone = v;
    showStep("notes");
  } else if (stepId === "notes") {
    answers.notes = document.getElementById("qNotes").value.trim();
    showStep("email");
  } else if (stepId === "email") {
    const v = document.getElementById("qEmail").value.trim();
    setFieldError("qEmail", "qEmailError", !validEmail(v));
    if (!validEmail(v)) return;
    answers.email = v;
    submitQuizLead();
  }
}

function initQuiz() {
  if (store.get("sbm_quiz_done")) {
    document.body.classList.add("quiz-done");
    quiz.remove();
    return;
  }

  /* non-blocking: slide the widget in once the visitor scrolls, or after a pause */
  let timer = null;
  function showQuiz() {
    clearTimeout(timer);
    window.removeEventListener("scroll", onScroll);
    quizReady = true;
    updateQuiz();
  }
  function onScroll() {
    if (window.scrollY > 300) showQuiz();
  }
  timer = setTimeout(showQuiz, 6000);
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ...unless they're on their way to the contact form, or already there */
  headedToContact = location.hash === "#contact";
  document.querySelectorAll('a[href="#contact"]').forEach((link) => {
    link.addEventListener("click", () => {
      headedToContact = true;
      updateQuiz();
    });
  });
  new IntersectionObserver((entries) => {
    contactInView = entries[entries.length - 1].isIntersecting;
    if (contactInView) headedToContact = true;
    updateQuiz();
  }).observe(document.getElementById("contact"));

  quiz.addEventListener("focusin", (e) => {
    if (e.relatedTarget && !quiz.contains(e.relatedTarget)) focusBeforeQuiz = e.relatedTarget;
  });

  quiz.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const stepEl = btn.closest(".quiz-step") || quiz.querySelector(".quiz-step.is-active");
    const step = stepEl.dataset.step;

    if (action === "yes") {
      quizStarted = true;
      showStep("name");
    }
    if (action === "no") dismissQuiz();
    if (action === "back") {
      const prev = BACK_TARGETS[step];
      if (prev) showStep(prev);
    }
    if (action === "next" || action === "finish") advanceFrom(step);
    if (action === "skip-field") {
      if (step === "phone") {
        answers.phone = "";
        setFieldError("qPhone", "qPhoneError", false);
        showStep("notes");
      } else if (step === "notes") {
        answers.notes = "";
        showStep("email");
      }
    }
  });

  quiz.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.tagName === "INPUT") {
      e.preventDefault();
      advanceFrom(e.target.closest(".quiz-step").dataset.step);
    }
  });

  document.getElementById("quizSkip").addEventListener("click", () => dismissQuiz());

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && quiz.classList.contains("is-open")) dismissQuiz();
  });
}

initQuiz();

if (store.get("sbm_quiz_sent")) revealReturningNote();

/* ---------- contact form ---------- */

const form = document.getElementById("contactForm");
const note = document.getElementById("formNote");

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (form.querySelector(".hp").checked) return; // honeypot

  if (!form.reportValidity()) return;

  const btn = document.getElementById("contactSubmit");
  btn.disabled = true;
  btn.textContent = "Sending…";
  note.textContent = "";

  const data = Object.fromEntries(new FormData(form).entries());
  delete data.botcheck;

  try {
    await sendLead({
      subject: `Website inquiry: ${data.name} (${data.business})`,
      from_name: "Sites by Max contact form",
      ...data,
    });
    form.reset();
    note.textContent = "Got it. I'll get back to you soon, usually the same day.";
    btn.textContent = "Sent";
  } catch (err) {
    note.textContent = "Hmm, that didn't send. Mind trying again in a minute?";
    btn.disabled = false;
    btn.textContent = "Send it over";
  }
});

/* ---------- work-card image fallbacks ---------- */

document.querySelectorAll(".work-shot img").forEach((img) => {
  const showFallback = () => {
    const shot = img.closest(".work-shot");
    if (shot) shot.classList.add("is-fallback");
    (img.closest("picture") || img).remove();
  };
  if (img.complete && img.naturalWidth === 0) showFallback();
  else img.addEventListener("error", showFallback, { once: true });
});

/* ---------- scroll reveals ---------- */

/* Sections are visible by default and only hidden here, while still below the screen.
   If this script never runs, nothing goes missing. */
if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const reveals = Array.from(document.querySelectorAll(".reveal")).filter(
    (el) => el.getBoundingClientRect().top > window.innerHeight
  );
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  reveals.forEach((el) => {
    el.classList.add("is-waiting");
    io.observe(el);
  });
}

/* ---------- footer year ---------- */

document.getElementById("year").textContent = new Date().getFullYear();
