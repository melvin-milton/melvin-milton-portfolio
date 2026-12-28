/**
 * Contact Me Page Controller
 * --------------------------------------------------------------------------
 * - Smooth-scrolls "Reach Out" CTA button to the contact form.
 * - Validates required fields and email format with clear inline feedback.
 * - Because this static portfolio has no configured backend API endpoint,
 *   submission opens the visitor's email client pre-addressed to
 *   melvinmilton123@gmail.com with clear, honest status feedback.
 */

(function () {
  "use strict";

  const RECIPIENT = "melvinmilton123@gmail.com";
  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const reachOutBtn = document.getElementById("reach-out-btn");
  const formCard = document.getElementById("contact-form-section");
  const form = document.getElementById("contact-form");
  const feedback = document.getElementById("form-feedback");

  const fields = {
    name: {
      input: document.getElementById("full-name"),
      error: document.getElementById("error-full-name"),
      label: "Full Name",
    },
    email: {
      input: document.getElementById("email-address"),
      error: document.getElementById("error-email-address"),
      label: "Email Address",
    },
    subject: {
      input: document.getElementById("message-subject"),
      error: document.getElementById("error-message-subject"),
      label: "Subject",
    },
    message: {
      input: document.getElementById("message-body"),
      error: document.getElementById("error-message-body"),
      label: "Message",
    },
  };

  function showFeedback(message, type) {
    if (!feedback) return;
    feedback.textContent = message;
    feedback.className = `form-feedback form-feedback--${type}`;
    feedback.hidden = false;
  }

  function clearFeedback() {
    if (!feedback) return;
    feedback.hidden = true;
    feedback.textContent = "";
  }

  function setFieldError(key, msg) {
    const field = fields[key];
    if (!field || !field.input || !field.error) return;
    field.input.setAttribute("aria-invalid", msg ? "true" : "false");
    field.error.textContent = msg || "";
  }

  function validateField(key) {
    const field = fields[key];
    if (!field || !field.input) return true;

    const value = field.input.value.trim();
    if (!value) {
      setFieldError(key, `${field.label} is required.`);
      return false;
    }

    if (key === "email" && !EMAIL_REGEX.test(value)) {
      setFieldError(key, "Please enter a valid email address.");
      return false;
    }

    setFieldError(key, "");
    return true;
  }

  if (reachOutBtn && formCard) {
    reachOutBtn.addEventListener("click", (event) => {
      event.preventDefault();
      formCard.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => {
        if (fields.name.input) {
          fields.name.input.focus({ preventScroll: true });
        }
      }, 450);
    });
  }

  if (!form) return;

  // Clear inline errors as user types
  Object.keys(fields).forEach((key) => {
    const input = fields[key].input;
    if (!input) return;
    input.addEventListener("input", () => {
      if (input.getAttribute("aria-invalid") === "true") {
        validateField(key);
      }
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    clearFeedback();

    const keys = Object.keys(fields);
    let firstInvalid = null;

    keys.forEach((key) => {
      const ok = validateField(key);
      if (!ok && !firstInvalid) {
        firstInvalid = fields[key].input;
      }
    });

    if (firstInvalid) {
      showFeedback("Please fix the highlighted fields before continuing.", "error");
      firstInvalid.focus();
      return;
    }

    const name = fields.name.input.value.trim();
    const email = fields.email.input.value.trim();
    const subject = fields.subject.input.value.trim();
    const message = fields.message.input.value.trim();

    const bodyText = [
      `Name: ${name}`,
      `Email: ${email}`,
      "",
      message,
    ].join("\n");

    const mailtoUrl = `mailto:${RECIPIENT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;

    // Honest feedback: no fake "sent" message — directs the user to finish sending in their email client
    showFeedback(
      `Ready to send! Opening your email app addressed to ${RECIPIENT} with your message pre-filled. Please press Send there to complete delivery.`,
      "info"
    );

    window.location.href = mailtoUrl;
  });
})();
