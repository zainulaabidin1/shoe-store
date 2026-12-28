'use strict';

const root = (document.body.dataset.root || "/").replace(/\/?$/, '/');
const cartPath = document.body.dataset.cart || root + "cart";
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const shortLandscape = matchMedia('(orientation: landscape) and (max-height: 520px)');
const motionEnabled = () => document.documentElement.classList.contains('motion') && !reducedMotion.matches;
const parse = html => new DOMParser().parseFromString(html, 'text/html');
const pad = number => String(number).padStart(2, '0');

function openPanel(id) {
  const dialog = document.getElementById(id);
  if (!dialog?.showModal) return null;
  if (!dialog.open) {
    document.querySelector('dialog[open]')?.close();
    dialog.showModal();
  }
  if (id === 'Search') dialog.querySelector('input')?.focus();
  return dialog;
}

const clamp = (number, min = 0, max = 1) => Math.min(max, Math.max(min, number));
const ease = value => value * value * (3 - 2 * value);

class LaunchDeck extends HTMLElement {
  connectedCallback() {
    if (this.initialized) return;
    this.initialized = true;
    this.slides = [...this.querySelectorAll('[data-slide]')];
    this.stage = this.querySelector('.hero-stage');
    this.index = 0;
    this.show(0);
    this.addEventListener('click', event => {
      const step = event.target.closest('[data-step]');
      if (step) this.go(this.index + Number(step.dataset.step));
      if (event.target.closest('.scroll-cue')) {
        if (this.matches('[data-scrub]') && this.index < this.slides.length - 1) this.go(this.index + 1);
        else this.closest('.shopify-section')?.nextElementSibling?.scrollIntoView();
      }
    });
    this.addEventListener('keydown', event => {
      if (!event.target.closest('.slide-controls')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      this.go(this.index + (event.key === 'ArrowRight' ? 1 : -1));
    });
    this.addEventListener('shopify:block:select', event => {
      const index = this.slides.findIndex(slide => slide.dataset.slide === event.detail.blockId);
      if (index >= 0) this.show(index);
    });
    if (this.hasAttribute('data-scroll-deck') && !window.Shopify?.designMode) {
      const refresh = () => {
        const usesScroll = motionEnabled() && !shortLandscape.matches;
        this.toggleAttribute('data-scrub', usesScroll);
        if (usesScroll) this.scrub();
        else this.show(this.index);
      };
      reducedMotion.addEventListener('change', refresh);
      shortLandscape.addEventListener('change', refresh);
      this.cleanup = () => {
        reducedMotion.removeEventListener('change', refresh);
        shortLandscape.removeEventListener('change', refresh);
      };
      refresh();
    }
  }

  disconnectedCallback() {
    this.cleanup?.();
    this.initialized = false;
  }

  go(requested) {
    const index = (requested + this.slides.length) % this.slides.length;
    if (!this.matches('[data-scrub]')) {
      this.show(index);
      return;
    }
    const rect = this.getBoundingClientRect();
    const travel = rect.height - this.stage.offsetHeight;
    const top = parseFloat(getComputedStyle(this.stage).top) || 0;
    const segment = travel / (this.slides.length - 1);
    const destination = scrollY + rect.top - top + index * segment;
    this.show(index);
    scrollTo({ top: index === 0 ? Math.max(0, destination - 24) : destination, behavior: 'instant' });
    this.scrub();
  }

  show(index) {
    this.index = index;
    this.slides.forEach((slide, position) => {
      slide.inert = position !== index;
      if (slide.inert) slide.querySelector('details[open]')?.removeAttribute('open');
    });
    const counter = this.querySelector('.counter b');
    if (counter) counter.textContent = pad(index + 1);
    this.style.setProperty('--step', index);
  }

  scrub() {
    if (!this.matches('[data-scrub]')) return;
    const rect = this.getBoundingClientRect();
    const top = parseFloat(getComputedStyle(this.stage).top) || 0;
    if (rect.top > innerHeight || rect.bottom < top) return;
    const travel = rect.height - this.stage.offsetHeight;
    if (travel <= 0) return;
    const last = this.slides.length - 1;
    const progress = clamp((top - rect.top) / travel) * last;
    const index = Math.min(last, Math.round(progress));
    if (index !== this.index) {
      // Keep keyboard focus on a usable element during a scroll-driven slide change.
      if (this.slides[this.index].contains(document.activeElement)) {
        this.querySelector('[data-step="1"]')?.focus({ preventScroll: true });
      }
      this.show(index);
    }
    this.slides.forEach((slide, position) => {
      const distance = progress - position;
      const reach = clamp(Math.abs(distance) / .82);
      const movement = ease(clamp((Math.abs(distance) - .04) / .80));
      const departure = distance > 0;
      slide.style.setProperty('--shift', (departure ? -1 : 1) * movement * 64 + '%');
      slide.style.setProperty('--softness', movement * 13 + 'px');
      slide.style.setProperty('--shoe-scale', 1 - movement * .14);
      slide.style.setProperty('--shoe-opacity', 1 - ease(reach));
      slide.style.setProperty('--copy-opacity', 1 - ease(clamp(Math.abs(distance) / .57)));
      slide.style.setProperty('--slide-visibility', Math.abs(distance) < .84 ? 'visible' : 'hidden');
      slide.style.setProperty('--layer', departure ? 1 : 2);
    });
    this.style.setProperty('--deck-progress', progress / last);
  }
}

customElements.define('launch-deck', LaunchDeck);

class ProductRecommendations extends HTMLElement {
  async connectedCallback() {
    try {
      const response = await fetch(this.dataset.url);
      if (!response.ok) return;
      const content = parse(await response.text()).querySelector('.accessories, product-recommendations');
      if (!content) return;
      this.replaceChildren(...(content.matches('.accessories') ? [content] : content.childNodes));
      syncSaved();
    } catch {
      // The product page is already usable.
    }
  }
}
customElements.define('product-recommendations', ProductRecommendations);

const reveal = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.classList.remove('queued');
    reveal.unobserve(target);
  }
}, { threshold: 0.1 });

function initMotion(scope = document) {
  if (!motionEnabled()) return;
  for (const item of scope.querySelectorAll('[data-reveal]')) {
    if (item.getBoundingClientRect().top > innerHeight) {
      item.classList.add('queued');
      reveal.observe(item);
    }
  }
}

let scheduled = false;
function updateScroll() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    updatePurchaseBar();
    if (!motionEnabled()) return;
    for (const deck of document.querySelectorAll('launch-deck')) {
      deck.scrub();
      const rect = deck.getBoundingClientRect();
      if (rect.bottom > 0 && innerWidth >= 750) {
        deck.style.setProperty('--drift', Math.min(10, Math.max(0, -rect.top / 18)) + 'px');
      }
    }
    for (const story of document.querySelectorAll('.tech-grid')) {
      const frames = [...story.querySelectorAll('[data-tech-frame]')];
      const chapters = [...story.querySelectorAll('[data-chapter]')];
      if (!frames.length) continue;
      const readingLine = innerHeight * (innerWidth < 750 ? .77 : .6);
      const active = Math.max(0, chapters.findLastIndex(chapter => chapter.getBoundingClientRect().top < readingLine));
      if (story.dataset.activeChapter === String(active)) continue;
      story.dataset.activeChapter = active;
      frames.forEach((frame, index) => frame.classList.toggle('after', index > active));
      const progress = story.querySelector('progress');
      if (progress) progress.value = active + 1;
    }
  });
}
addEventListener('scroll', updateScroll, { passive: true });
addEventListener('resize', updateScroll, { passive: true });

function updatePurchaseBar() {
  for (const bar of document.querySelectorAll('[data-mobile-purchase]')) {
    const form = bar.parentElement.querySelector('.buy');
    if (!form) continue;
    const bounds = (form.querySelector('[data-add]') || form).getBoundingClientRect();
    const gallery = bar.closest('[data-product-stage]').querySelector('.gallery').getBoundingClientRect();
    const buyerIsViewingOptions = bounds.bottom < innerHeight - 12 && bounds.top > 72;
    bar.hidden = innerWidth >= 750 || buyerIsViewingOptions || gallery.top > innerHeight - 200;
  }
}

function pickMedia(stage, id) {
  const frames = [...(stage?.querySelectorAll('.gallery-frame[data-media]') || [])];
  if (!frames.some(frame => frame.dataset.media === id)) return;
  for (const frame of frames) {
    frame.hidden = frame.dataset.media !== id;
    if (frame.hidden) frame.querySelector('video')?.pause();
  }
  const counter = stage.querySelector('[data-media-count]');
  if (counter) counter.textContent = (frames.findIndex(frame => frame.dataset.media === id) + 1) + ' / ' + frames.length;
  for (const thumb of stage.querySelectorAll('[data-media-to]')) thumb.setAttribute('aria-pressed', String(thumb.dataset.mediaTo === id));
}

function initBuy(scope = document) {
  for (const form of scope.querySelectorAll('form[data-buy]')) {
    if (form.dataset.enhanced) continue;
    form.dataset.enhanced = 'true';
    const native = form.querySelector('[data-variant]');
    if (!native) continue;
    const variants = JSON.parse(form.querySelector('[data-variants]').textContent);
    const groups = [...form.querySelectorAll('[data-position]')];
    const active = variants.find(variant => String(variant.id) === native.value) || variants[0];
    if (!active) continue;
    const selected = [...active.options];
    const add = form.querySelector('[data-add]');
    const readout = form.querySelector('.variant-top');

    function renderVariant(updateUrl = true) {
      const variant = variants.find(entry => entry.options.every((value, index) => value === selected[index]));
      native.value = variant?.id ?? '';
      const option = native.selectedOptions[0]?.dataset;
      for (const [index, group] of groups.entries()) {
        group.querySelector('[data-option-label]').textContent = selected[index] || '';
        for (const pill of group.querySelectorAll('[data-value]')) {
          const value = pill.dataset.value;
          pill.setAttribute('aria-pressed', String(value === selected[index]));
          const available = variants.some(entry => entry.available && entry.options[index] === value &&
            entry.options.slice(0, index).every((choice, position) => choice === selected[position]));
          pill.toggleAttribute('data-unavailable', !available);
        }
      }
      add.disabled = !variant?.available;
      add.querySelector('span').textContent = variant ? (variant.available ? 'Add to bag' : 'Sold out') : 'Unavailable';
      readout.querySelector('[data-price]').textContent = option?.price || '—';
      const stickyPrice = form.parentElement.querySelector('[data-mobile-price]');
      if (stickyPrice) stickyPrice.textContent = option?.price || '—';
      const compare = readout.querySelector('[data-compare]');
      compare.textContent = option?.compare || '';
      compare.hidden = !option?.compare;
      readout.querySelector('[data-low]').hidden = option?.low !== 'true';
      readout.querySelector('[data-sku]').textContent = option?.sku || '';
      const express = form.querySelector('.express');
      if (express) express.hidden = !variant?.available;
      if (option) {
        const quantity = form.querySelector('input[name=quantity]');
        quantity.min = option.min;
        quantity.step = option.step;
        if (option.max) quantity.max = option.max;
        else quantity.removeAttribute('max');
        if (!quantity.validity.valid) quantity.value = option.min;
      }
      if (option?.media) pickMedia(form.closest('[data-product-stage]'), option.media);
      if (updateUrl && variant && form.closest('.product-page')) {
        const url = new URL(location.href);
        url.searchParams.set('variant', variant.id);
        history.replaceState({}, '', url);
      }
    }

    // The native selector is the no-script fallback and remains the submitted input.
    native.closest('label').hidden = true;
    form.querySelector('.option-groups').hidden = false;
    renderVariant(false);
    form.addEventListener('click', event => {
      const pill = event.target.closest('[data-value]');
      if (!pill) return;
      const position = Number(pill.closest('[data-position]').dataset.position);
      selected[position] = pill.dataset.value;
      const exact = variants.find(entry => entry.options.every((value, index) => value === selected[index]));
      if (!exact) {
        const prefix = selected.slice(0, position + 1);
        const matches = variants.filter(entry => prefix.every((value, index) => entry.options[index] === value));
        const fallback = matches.find(entry => entry.available) || matches[0];
        if (fallback) selected.splice(0, selected.length, ...fallback.options);
      }
      renderVariant();
    });
  }
}

let busy = false;
async function mutateBag(path, body, target, revealBag = false) {
  if (busy) return;
  busy = true;
  const error = target.querySelector('.form-error');
  if (error) error.textContent = '';
  target.setAttribute('aria-busy', 'true');
  const submit = target.querySelector('[type=submit]:not([name=checkout])');
  const originalDisabled = submit?.disabled;
  if (submit) submit.disabled = true;
  try {
    // Request the drawer in the same Shopify mutation to keep totals and discounts authoritative.
    body.set('sections', 'cart-drawer');
    body.set('sections_url', cartPath);
    const response = await fetch(root + path, { method: 'POST', body, headers: { Accept: 'application/json' } });
    const data = await response.json();
    if (!response.ok || data.status) throw new Error(data.description || data.message || 'Unable to update your bag.');
    let html = data.sections?.['cart-drawer'];
    if (!html) {
      const fallback = await fetch(cartPath + '?section_id=cart-drawer');
      if (fallback.ok) html = await fallback.text();
    }
    const content = html && parse(html).querySelector('[data-bag-content]');
    if (!content) {
      location.assign(cartPath);
      return;
    }
    const panel = document.getElementById('Cart');
    const main = document.querySelector('.cart-page [data-bag-content]');
    if (main) {
      const copy = content.cloneNode(true);
      copy.querySelector('.bag-total a[href="' + CSS.escape(cartPath) + '"]')?.remove();
      main.replaceWith(copy);
    }
    panel.querySelector('[data-bag-content]')?.replaceWith(content);
    document.querySelectorAll('[data-count]').forEach(count => { count.textContent = content.dataset.bagCount; });
    if (revealBag) openPanel('Cart');
    if (panel.open && !panel.contains(document.activeElement)) panel.querySelector('[data-close]')?.focus();
  } catch (failure) {
    if (error) error.textContent = failure.message;
  } finally {
    busy = false;
    target.removeAttribute('aria-busy');
    if (submit?.isConnected) submit.disabled = originalDisabled;
  }
}

let quickRequest;
async function quickShop(anchor) {
  const dialog = openPanel('Quick');
  if (!dialog) {
    location.assign(anchor.href);
    return;
  }
  quickRequest?.abort();
  quickRequest = new AbortController();
  const body = dialog.querySelector('[data-quick-body]');
  const url = new URL(anchor.href);
  url.searchParams.set('section_id', 'quick-product');
  body.textContent = 'Loading…';
  try {
    const response = await fetch(url, { signal: quickRequest.signal });
    if (!response.ok) throw new Error();
    const content = parse(await response.text()).querySelector('[data-quick-content]');
    if (!content) throw new Error();
    body.replaceChildren(content);
    initBuy(body);
  } catch (error) {
    if (error.name !== 'AbortError') location.assign(anchor.href);
  }
}

async function changeHighVariant(select) {
  const region = select.closest('[data-product-url]');
  const form = select.form;
  const error = form.querySelector('.form-error');
  const fields = [...region.querySelectorAll('select')];
  const url = new URL(region.dataset.productUrl, location.origin);
  url.searchParams.set('section_id', region.dataset.section);
  url.searchParams.set('option_values', fields.map(field => field.value).join(','));
  fields.forEach(field => { field.disabled = true; });
  const add = form.querySelector('[data-add]');
  const wasDisabled = add.disabled;
  add.disabled = true;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error();
    const updated = parse(await response.text()).querySelector('form[data-buy]');
    if (!updated) throw new Error();
    const onProductPage = Boolean(form.closest('.product-page'));
    form.replaceWith(updated);
    if (onProductPage) {
      url.searchParams.delete('section_id');
      history.replaceState({}, '', url);
    }
    const stickyPrice = updated.parentElement.querySelector('[data-mobile-price]');
    if (stickyPrice) stickyPrice.textContent = updated.querySelector('.variant-top [data-price]').textContent;
    const field = updated.querySelectorAll('[data-option-value]')[fields.indexOf(select)];
    field?.focus();
    const media = updated.querySelector('[data-current-media]')?.value;
    if (media) pickMedia(updated.closest('[data-product-stage]'), media);
  } catch {
    error.textContent = 'We couldn’t load this option. Please try again.';
    fields.forEach(field => { field.disabled = false; });
    add.disabled = wasDisabled;
  }
}

const saved = new Map();
try {
  for (const [url, title] of JSON.parse(localStorage.getItem('strata-saved') || '[]')) {
    if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) saved.set(url, String(title));
  }
} catch {
  // Saving still works within the current page.
}

function syncSaved() {
  document.querySelectorAll('[data-save]').forEach(button => button.setAttribute('aria-pressed', String(saved.has(button.dataset.save))));
  const list = document.querySelector('[data-saved]');
  if (!list) return;
  list.replaceChildren();
  if (!saved.size) list.textContent = 'Save a shoe to find it here later.';
  for (const [url, title] of saved) {
    const row = document.createElement('div');
    row.className = 'between saved-row';
    const link = document.createElement('a');
    link.href = url;
    link.textContent = title;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'under';
    remove.dataset.save = url;
    remove.textContent = 'Remove';
    row.append(link, remove);
    list.append(row);
  }
}

document.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return;
  if (event.target instanceof HTMLDialogElement && event.target.open) {
    const bounds = event.target.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.target.close();
  }
  const menuLink = event.target.closest('#Menu a[href]');
  if (menuLink && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) menuLink.closest('dialog').close();
  const trigger = event.target.closest('[data-open]');
  if (trigger && !event.metaKey && !event.ctrlKey && !event.shiftKey && openPanel(trigger.dataset.open)) event.preventDefault();
  event.target.closest('[data-close]')?.closest('dialog')?.close();
  const quick = event.target.closest('[data-quick]');
  if (quick && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    event.preventDefault();
    quickShop(quick);
  }
  const save = event.target.closest('[data-save]');
  if (save) {
    const url = save.dataset.save;
    if (saved.has(url)) saved.delete(url);
    else saved.set(url, save.dataset.title);
    try { localStorage.setItem('strata-saved', JSON.stringify([...saved])); } catch {}
    syncSaved();
  }
  const quantity = event.target.closest('[data-quantity]');
  if (quantity) {
    const input = quantity.parentElement.querySelector('input');
    if (quantity.dataset.quantity === '1') input.stepUp();
    else input.stepDown();
    if (input.value) input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const remove = event.target.closest('[data-remove]');
  if (remove && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
    event.preventDefault();
    mutateBag('cart/change.js', new URLSearchParams({ id: remove.dataset.remove, quantity: '0' }), remove.closest('form'));
  }
  const mediaStep = event.target.closest('[data-media-step]');
  if (mediaStep) stepMedia(mediaStep.closest('[data-product-stage]'), Number(mediaStep.dataset.mediaStep));
  const thumb = event.target.closest('[data-media-to]');
  if (thumb) pickMedia(thumb.closest('[data-product-stage]'), thumb.dataset.mediaTo);
  const sample = event.target.closest('[data-sample-src]');
  if (sample) {
    const body = openPanel('Quick')?.querySelector('[data-quick-body]');
    if (!body) return;
    const image = new Image(600, 600);
    image.src = sample.dataset.sampleSrc;
    image.alt = sample.dataset.sampleTitle;
    const title = document.createElement('h3');
    title.textContent = sample.dataset.sampleTitle;
    const copy = document.createElement('p');
    copy.textContent = 'Sample colorway. Available products will appear here once the store catalog is published.';
    body.replaceChildren(image, title, copy);
  }
  const zoom = event.target.closest('[data-zoom]');
  if (zoom) {
    const body = openPanel('Zoom')?.querySelector('[data-zoom-body]');
    if (!body) return;
    const image = new Image();
    image.src = zoom.dataset.zoom;
    image.alt = zoom.querySelector('img')?.alt || 'Product photo';
    body.replaceChildren(image);
  }
});

function stepMedia(stage, direction) {
  const frames = [...stage.querySelectorAll('.gallery-frame[data-media]')];
  if (!frames.length) return;
  const current = frames.findIndex(frame => !frame.hidden);
  pickMedia(stage, frames[(current + direction + frames.length) % frames.length].dataset.media);
}

let swipeStart;
document.addEventListener('touchstart', event => {
  const target = event.target.closest('.gallery-main');
  if (!target || event.touches.length !== 1 || event.target.closest('video, iframe, model-viewer')) return;
  const { clientX, clientY } = event.touches[0];
  swipeStart = { target, x: clientX, y: clientY };
}, { passive: true });

document.addEventListener('touchend', event => {
  if (!swipeStart) return;
  const { target, x, y } = swipeStart;
  swipeStart = null;
  const { clientX, clientY } = event.changedTouches[0];
  const distance = clientX - x;
  if (Math.abs(distance) > 44 && Math.abs(distance) > Math.abs(clientY - y) * 1.35) {
    if (event.cancelable) event.preventDefault();
    stepMedia(target.closest('[data-product-stage]'), distance > 0 ? -1 : 1);
  }
}, { passive: false });

document.addEventListener('touchcancel', () => { swipeStart = null; });

document.addEventListener('submit', event => {
  const form = event.target;
  if (form.matches('[data-cart-form]') && event.submitter?.name === 'update') {
    event.preventDefault();
    const body = new URLSearchParams();
    for (const input of form.querySelectorAll('[data-key]')) body.set('updates[' + input.dataset.key + ']', input.value);
    mutateBag('cart/update.js', body, form);
    return;
  }
  if (!form.matches('[data-ajax]') || event.submitter?.closest('shopify-accelerated-checkout')) return;
  event.preventDefault();
  mutateBag('cart/add.js', new URLSearchParams(new FormData(form)), form, true);
});

document.addEventListener('change', event => {
  const input = event.target;
  if (input.matches('[data-option-value]')) changeHighVariant(input);
});

const search = document.querySelector('[data-predictive]');
if (search) {
  const query = search.querySelector('input');
  const results = search.querySelector('[data-suggestions]');
  let debounce;
  let request;
  query.addEventListener('input', () => {
    clearTimeout(debounce);
    request?.abort();
    results.textContent = '';
    if (query.value.trim().length < 2) return;
    debounce = setTimeout(async () => {
      request = new AbortController();
      const url = new URL(search.dataset.predictive + '.json', location.origin);
      url.search = new URLSearchParams({ q: query.value, 'resources[type]': 'product', 'resources[limit]': '5' }).toString();
      try {
        const response = await fetch(url, { signal: request.signal });
        if (!response.ok) return;
        const data = await response.json();
        for (const product of data.resources.results.products) {
          const link = document.createElement('a');
          link.className = 'row suggestion';
          link.href = product.url;
          if (product.image) {
            const image = new Image(48, 48);
            image.src = product.image;
            image.alt = '';
            link.append(image);
          }
          link.append(document.createTextNode(product.title));
          results.append(link);
        }
      } catch {
        // Shoppers can still submit the full search form.
      }
    }, 200);
  });
}

function initialize(scope = document) {
  initBuy(scope);
  initMotion(scope);
  syncSaved();
  updateScroll();
}

document.addEventListener('shopify:section:load', event => initialize(event.target));
initialize();
