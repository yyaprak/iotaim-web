(function () {
  const STORAGE_KEY = 'iotaim_lang';
  const API_BASE_URL = window.IOTAIM_API_URL || 'https://api.iotaim.com';
  const translations = window.IOTAIM_TRANSLATIONS || {};

  function getNested(obj, path) {
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : null), obj);
  }

  function applyLanguage(lang) {
    const dict = translations[lang] || translations.tr;
    if (!dict) return;

    document.documentElement.lang = lang;
    document.documentElement.setAttribute('data-lang', lang);
    document.title = dict.metaTitle || document.title;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const value = getNested(dict, key);
      if (value !== null) {
        el.textContent = value;
      }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      const value = getNested(dict, key);
      if (value !== null) {
        el.setAttribute('placeholder', value);
      }
    });

    document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
      const isActive = btn.getAttribute('data-lang-btn') === lang;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-pressed', String(isActive));
    });

    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  function initLanguage() {
    const isEnPath = window.location.pathname.startsWith('/en');
    const pageLang = document.documentElement.getAttribute('data-lang') || (isEnPath ? 'en' : 'tr');
    applyLanguage(pageLang);
  }

  function initNavbar() {
    const navbar = document.getElementById('navbar');
    const toggle = document.getElementById('nav-toggle');
    const nav = document.getElementById('primary-nav');

    if (navbar) {
      const onScroll = () => {
        navbar.classList.toggle('is-scrolled', window.scrollY > 12);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    if (toggle && nav) {
      toggle.addEventListener('click', () => {
        const isOpen = nav.classList.toggle('is-open');
        toggle.setAttribute('aria-expanded', String(isOpen));
      });

      nav.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          nav.classList.remove('is-open');
          toggle.setAttribute('aria-expanded', 'false');
        });
      });
    }
  }

  function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -30px 0px' }
    );

    items.forEach((item) => observer.observe(item));
  }

  function initContactForm() {
    const form = document.getElementById('contact-form');
    const feedback = document.getElementById('form-feedback');
    if (!form || !feedback) return;

    const submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const lang = document.documentElement.getAttribute('data-lang') || 'tr';
      const dict = translations[lang] || translations.tr;

      const name = form.elements.name.value.trim();
      const email = form.elements.email.value.trim();
      const vertical = form.elements.vertical ? form.elements.vertical.value : 'custom';
      const message = form.elements.message.value.trim();
      const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

      const turnstileField = form.querySelector('[name="cf-turnstile-response"]');
      const turnstileToken = turnstileField ? turnstileField.value.trim() : '';

      feedback.classList.remove('is-success', 'is-error');

      if (!name || !emailValid || !message) {
        feedback.textContent = dict.contact.formErrorRequired;
        feedback.classList.add('is-error');
        return;
      }

      if (!turnstileToken) {
        feedback.textContent = dict.contact.formErrorTurnstile;
        feedback.classList.add('is-error');
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = dict.contact.formSending;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/contact`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            email,
            vertical,
            message,
            turnstile_token: turnstileToken
          })
        });

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        feedback.textContent = dict.contact.formSuccess;
        feedback.classList.add('is-success');
        form.reset();
      } catch (_) {
        feedback.textContent = dict.contact.formErrorSend;
        feedback.classList.add('is-error');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = dict.contact.formSubmit;
        }
        if (window.turnstile && typeof window.turnstile.reset === 'function') {
          window.turnstile.reset();
        }
      }
    });
  }

  function loadFontsAsync() {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400..500&family=Outfit:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }

  document.addEventListener('DOMContentLoaded', () => {
    loadFontsAsync();
    initLanguage();
    initNavbar();
    initReveal();
    initContactForm();
  });
})();
