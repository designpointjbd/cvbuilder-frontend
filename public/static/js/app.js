/* Europass CV Builder — small progressive enhancements. */
(function () {
  "use strict";

  function onReady(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }

  /* ---------------------------------------------------------------- toasts */
  function toast(message, variant) {
    var container = document.getElementById("toast-container");
    if (!container) return;
    var el = document.createElement("div");
    el.className = "toast align-items-center text-bg-" + (variant || "dark") + " border-0";
    el.setAttribute("role", "alert");
    el.setAttribute("aria-live", "assertive");
    el.setAttribute("aria-atomic", "true");
    el.innerHTML =
      '<div class="d-flex"><div class="toast-body"></div>' +
      '<button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button></div>';
    el.querySelector(".toast-body").textContent = message;
    container.appendChild(el);
    var instance = window.bootstrap ? new window.bootstrap.Toast(el, { delay: 5000 }) : null;
    if (instance) instance.show();
    else el.classList.add("show");
    el.addEventListener("hidden.bs.toast", function () { el.remove(); });
  }

  /* ------------------------------------------------------- password toggle */
  function initPasswordToggles(root) {
    root.querySelectorAll("[data-toggle-password]").forEach(function (button) {
      if (button.dataset.bound === "1") return;
      button.dataset.bound = "1";
      button.addEventListener("click", function () {
        var input = document.getElementById(button.getAttribute("data-toggle-password"));
        if (!input) return;
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        button.textContent = show ? "Hide" : "Show";
        button.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
    });
  }

  /* ------------------------------------------------------ password strength */
  function scorePassword(value) {
    var score = 0;
    if (!value) return 0;
    if (value.length >= 10) score++;
    if (value.length >= 14) score++;
    if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
    if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score++;
    return Math.min(score, 4);
  }

  function initStrengthMeters(root) {
    root.querySelectorAll("[data-strength-for]").forEach(function (meter) {
      var input = document.getElementById(meter.getAttribute("data-strength-for"));
      if (!input || meter.dataset.bound === "1") return;
      meter.dataset.bound = "1";
      var bar = meter.querySelector(".ep-strength-bar span");
      var label = meter.querySelector(".ep-strength-label");
      var labels = ["Password strength", "Weak", "Fair", "Good", "Strong"];
      function update() {
        var score = scorePassword(input.value);
        meter.hidden = input.value.length === 0;
        meter.setAttribute("data-score", String(score));
        if (bar) bar.style.width = score === 0 ? "0%" : (score * 25) + "%";
        if (label) label.textContent = labels[score];
      }
      input.addEventListener("input", update);
      update();
    });
  }

  /* ------------------------------------------------------- avatar preview */
  function initAvatarPreview(root) {
    root.querySelectorAll('input[type="file"][accept*="image"], #id_avatar').forEach(function (input) {
      if (input.dataset.bound === "1") return;
      input.dataset.bound = "1";
      input.addEventListener("change", function () {
        var file = input.files && input.files[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
          toast("That image is larger than 5 MB.", "danger");
          return;
        }
        var preview = document.querySelector("[data-avatar-preview]");
        if (!preview) return;
        var reader = new FileReader();
        reader.onload = function (event) {
          preview.innerHTML = "";
          var img = document.createElement("img");
          img.src = event.target.result;
          img.alt = "";
          preview.appendChild(img);
        };
        reader.readAsDataURL(file);
      });
    });
  }

  /* --------------------------------------------------------- auto-dismiss */
  function initAlerts(root) {
    root.querySelectorAll(".alert-dismissible").forEach(function (alert) {
      if (alert.dataset.bound === "1") return;
      alert.dataset.bound = "1";
      window.setTimeout(function () {
        if (!alert.isConnected || !window.bootstrap) return;
        var instance = window.bootstrap.Alert.getOrCreateInstance(alert);
        instance.close();
      }, 7000);
    });
  }

  /* ------------------------------------------------------ CV editor preview */
  var CV_SUMMARY_PLACEHOLDER =
    "Your professional summary will appear here — two to four lines about your experience, strengths and what you want next.";

  function syncCvPreview() {
    if (!document.getElementById("cv-preview")) return;

    var role = document.getElementById("id_target_role");
    var summary = document.getElementById("id_summary");
    var template = document.getElementById("id_template");

    var roleOut = document.querySelector("[data-preview-role]");
    if (roleOut) roleOut.textContent = ((role && role.value) || "").trim() || "Your target role";

    if (summary) {
      var summaryOut = document.querySelector("[data-preview-summary]");
      var counter = document.querySelector("[data-summary-count]");
      var value = summary.value || "";
      if (summaryOut) summaryOut.textContent = value.trim() || CV_SUMMARY_PLACEHOLDER;
      if (counter) counter.textContent = String(value.length);
    }

    if (template) {
      var preview = document.getElementById("cv-preview");
      preview.className = preview.className.replace(/ep-cv-preview-\S+/g, "").trim();
      preview.className += " ep-cv-preview-" + template.value;
      var templateOut = document.querySelector("[data-preview-template]");
      if (templateOut && template.selectedIndex >= 0) {
        templateOut.textContent = template.options[template.selectedIndex].text;
      }
    }
  }

  function refreshCvPreview() {
    var preview = document.getElementById("cv-preview");
    if (!preview || !window.htmx || !preview.dataset.previewUrl) {
      syncCvPreview();
      return;
    }
    window.htmx
      .ajax("GET", preview.dataset.previewUrl, { target: "#cv-preview", swap: "outerHTML" })
      .then(function () {
        syncCvPreview();
      });
  }

  function initCvEditor() {
    if (!document.getElementById("cv-preview")) return;

    ["id_target_role", "id_summary", "id_template"].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener("input", syncCvPreview);
      input.addEventListener("change", syncCvPreview);
    });

    syncCvPreview();
  }

  /* ------------------------------------------------------ CV delete modal */
  function initCvDelete(root) {
    var modalEl = document.getElementById("deleteCvModal");
    if (!modalEl || !window.bootstrap) return;

    var modal = window.bootstrap.Modal.getOrCreateInstance(modalEl);
    var form = modalEl.querySelector("[data-delete-form]");
    var title = modalEl.querySelector("[data-delete-title]");

    root.querySelectorAll("[data-cv-delete]").forEach(function (link) {
      if (link.dataset.bound === "1") return;
      link.dataset.bound = "1";
      link.addEventListener("click", function (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        if (form) form.action = link.getAttribute("data-cv-action") || "#";
        if (title) title.textContent = link.getAttribute("data-cv-title") || "This CV";
        modal.show();
      });
    });
  }

  /* -------------------------------------------------------------- htmx UX */
  function initHtmx() {
    if (!window.htmx) return;

    document.body.addEventListener("htmx:responseError", function (event) {
      var status = event.detail.xhr ? event.detail.xhr.status : 0;
      if (status === 429) {
        toast("Too many requests. Please slow down and try again shortly.", "warning");
      } else if (status >= 500) {
        toast("Something went wrong on our side. Please try again.", "danger");
      } else {
        toast("We couldn't process that request. Please check the form and try again.", "danger");
      }
    });

    document.body.addEventListener("htmx:sendError", function () {
      toast("Network error — check your connection and try again.", "danger");
    });

    document.body.addEventListener("htmx:afterSettle", function (event) {
      var target = event.detail.target || document;
      initPasswordToggles(target);
      initStrengthMeters(target);
      initAvatarPreview(target);
      initAlerts(target);
      initCvDelete(target);
    });

    document.body.addEventListener("cv-updated", refreshCvPreview);
  }

  function init(root) {
    initPasswordToggles(root);
    initStrengthMeters(root);
    initAvatarPreview(root);
    initAlerts(root);
    initCvDelete(root);
  }

  onReady(function () {
    init(document);
    initCvEditor();
    initHtmx();
  });

  window.epToast = toast;
})();
