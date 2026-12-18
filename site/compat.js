/* ES5 bootstrap: older engines never parse the modern application. */
(function (w, d) {
  'use strict';
  var root = d.documentElement;
  var version = '15';
  var basic = /(?:^|[?&])view=basic(?:&|$)/.test(w.location.search);
  function modern() {
    try {
      return !basic && w.CSS && w.CSS.supports('display', 'grid') &&
        w.CSS.supports('color', 'var(--test)') && w.CSS.supports('selector(:is(*))') &&
        w.Promise && w.fetch && w.FormData && Object.fromEntries &&
        w.Element && w.Element.prototype.closest && w.requestAnimationFrame &&
        w.matchMedia && w.HTMLFormElement && w.HTMLFormElement.prototype.reportValidity;
    } catch (e) { return false; }
  }
  function on(el, event, fn) {
    if (!el) return;
    if (el.addEventListener) el.addEventListener(event, fn, false);
    else if (el.attachEvent) el.attachEvent('on' + event, function () { fn(w.event); });
  }
  function prevent(e) { if (e.preventDefault) e.preventDefault(); else e.returnValue = false; }
  function add(el, cls) { if ((' ' + el.className + ' ').indexOf(' ' + cls + ' ') < 0) el.className += ' ' + cls; }
  function remove(el, cls) { el.className = (' ' + el.className + ' ').replace(' ' + cls + ' ', ' ').replace(/^\s+|\s+$/g, ''); }
  function write(el, value) { if ('textContent' in el) el.textContent = value; else el.innerText = value; }
  function show(el) { el.removeAttribute('hidden'); }
  function fallback() {
    if (root.getAttribute('data-compat') === 'basic') return;
    root.setAttribute('data-compat', 'basic');
    var primary = d.getElementById('site-css'), legacyHref = '/legacy.css?v=' + version;
    if (primary) {
      if (primary.getAttribute('href') !== legacyHref) primary.setAttribute('href', legacyHref);
    } else {
      var css = d.createElement('link'); css.rel = 'stylesheet'; css.href = legacyHref;
      (d.head || d.getElementsByTagName('head')[0]).appendChild(css);
    }
    // Static, keyboard-accessible navigation that does not depend on modern JS.
    var menu = d.getElementById('menu-toggle'), nav = d.getElementById('nav-links');
    if (menu && nav) {
      function setMenu(open) {
        if (open) add(nav, 'open'); else remove(nav, 'open');
        menu.setAttribute('aria-expanded', open ? 'true' : 'false');
        menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
        write(menu, open ? '×' : '☰');
      }
      on(menu, 'click', function () { setMenu(menu.getAttribute('aria-expanded') !== 'true'); });
      on(nav, 'click', function (e) {
        var target = e.target || e.srcElement;
        while (target && target !== nav && String(target.tagName).toUpperCase() !== 'A') target = target.parentNode;
        if (target && target !== nav) setMenu(false);
      });
      on(d, 'keydown', function (e) {
        if (e.keyCode === 27 && menu.getAttribute('aria-expanded') === 'true') { setMenu(false); menu.focus(); }
      });
      setMenu(false); add(root, 'legacy-nav-ready');
    }

    // Keep ordinary links visible and keyboard accessible, including on small screens.
    var summaries = d.getElementsByTagName('summary');
    if (!('open' in d.createElement('details'))) {
      function activate(summary) {
        var details = summary.parentNode;
        var open = summary.getAttribute('aria-expanded') === 'true';
        summary.setAttribute('aria-expanded', open ? 'false' : 'true');
        if (open) { add(details, 'legacy-closed'); remove(details, 'legacy-expanded'); } else { remove(details, 'legacy-closed'); add(details, 'legacy-expanded'); }
      }
      for (var i = 0; i < summaries.length; i++) {
        (function (summary) {
          summary.setAttribute('role', 'button');
          summary.setAttribute('tabindex', '0');
          summary.setAttribute('aria-expanded', 'false');
          add(summary.parentNode, 'legacy-closed');
          on(summary, 'click', function () { activate(summary); });
          on(summary, 'keydown', function (e) {
            if (e.keyCode === 13 || e.keyCode === 32) { prevent(e); activate(summary); }
          });
        }(summaries[i]));
      }
    }
    // A visitor explicitly choosing the simplified view can continue using it.
    if (basic) {
      var links = d.getElementsByTagName('a');
      for (var j = 0; j < links.length; j++) {
        var h = links[j].getAttribute('href');
        if (h && /^\/(?!\/)/.test(h) && h.indexOf('?') === -1) {
          var parts = h.split('#');
          links[j].setAttribute('href', parts[0] + '?view=basic' + (parts.length > 1 ? '#' + parts[1] : ''));
        }
      }
    }
    var form = d.getElementById('enquiry-form');
    if (!form) return;
    var note = d.getElementById('preview-note'), submit = d.getElementById('submit'), status = d.getElementById('form-status');
    function value(name) {
      var field = form.elements[name];
      return field && field.value ? field.value.replace(/^\s+|\s+$/g, '') : '';
    }
    function message(text) { write(status, text); show(status); }
    function invalid(text, name) { message(text); if (form.elements[name]) form.elements[name].focus(); }
    write(note, 'This browser uses the lightweight enquiry form. Complete it to open a draft in your email app, then send it to us. You can also call or email us directly.');
    show(note); write(submit, 'Open email draft'); submit.disabled = false;
    if (form.elements.start && form.elements.start.type === 'text') form.elements.start.setAttribute('placeholder', 'YYYY-MM-DD (optional)');
    on(form, 'submit', function (e) {
      prevent(e);
      if (!value('parent') || value('parent').length > 100) return invalid('Please enter your name (up to 100 characters).', 'parent');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('email')) || value('email').length > 150) return invalid('Please enter a valid email address.', 'email');
      if (!value('service')) return invalid('Please select the service you are interested in.', 'service');
      if (!form.elements.privacy.checked) return invalid('Please confirm that you have read the Privacy Policy.', 'privacy');
      if (value('website')) return message('Please contact us directly by email or phone.');
      if (value('message').length > 1500) return invalid('Please keep your message to 1,500 characters.', 'message');
      var body = ['Hello Fun Learning,', '', 'I would like to enquire about childcare.', '',
        'Parent / carer: ' + value('parent'), 'Email: ' + value('email'),
        'Phone: ' + (value('phone') || 'Not provided'), 'Child’s first name: ' + (value('child') || 'Not provided'),
        'Age: ' + (value('age') || 'Not provided'), 'Interest: ' + value('service'),
        'Preferred start: ' + (value('start') || 'Not provided'), 'Message: ' + (value('message') || 'Not provided'),
        '', 'Kind regards,', value('parent')].join('\n');
      var uri = 'mailto:info@fun-learning.org.uk?subject=' + encodeURIComponent('Childcare enquiry') + '&body=' + encodeURIComponent(body);
      if (uri.length > 2000) return message('Your draft is too long. Please shorten it or email us directly.');
      message('Your email draft is ready. Please check and send it from your email app. Nothing has been sent by the website yet.');
      w.location.href = uri;
    });
  }
  // Defer runs after the document is parsed, including in IE 10–11.
  function start() {
    if (!modern()) { fallback(); return; }
    var script = d.createElement('script');
    script.src = '/app.js?v=14'; script.async = true; script.onerror = fallback;
    (d.head || d.getElementsByTagName('head')[0]).appendChild(script);
  }
  if (d.readyState === 'loading') on(d, 'DOMContentLoaded', start); else start();
}(window, document));
