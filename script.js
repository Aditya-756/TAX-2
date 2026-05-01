const counters = document.querySelectorAll(".counter");
const contactForm = document.getElementById("contactForm");
const formMessage = document.getElementById("formMessage");
const year = document.getElementById("year");
const menu = document.getElementById("mainMenu");

if (year) {
  year.textContent = new Date().getFullYear();
}

const counterObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;

      const node = entry.target;
      const target = Number(node.dataset.count || 0);
      const started = performance.now();
      const duration = 1300;

      function tick(now) {
        const progress = Math.min((now - started) / duration, 1);
        const value = Math.floor(target * (1 - Math.pow(1 - progress, 3)));
        node.textContent = value.toLocaleString("en-IN");

        if (progress < 1) {
          requestAnimationFrame(tick);
        }
      }

      requestAnimationFrame(tick);
      counterObserver.unobserve(node);
    });
  },
  { threshold: 0.45 }
);

counters.forEach((counter) => counterObserver.observe(counter));

if (contactForm && formMessage) {
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    formMessage.textContent = "Thanks. Your consultation request is ready for follow-up.";
    contactForm.reset();
  });
}

document.querySelectorAll(".nav-link").forEach((link) => {
  link.addEventListener("click", () => {
    if (window.innerWidth < 992 && window.bootstrap && menu) {
      bootstrap.Collapse.getOrCreateInstance(menu, { toggle: false }).hide();
    }
  });
});
