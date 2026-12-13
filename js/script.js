/*!
 * Let's Talk BCN - page behaviour. Plain JavaScript, no libraries; load it with `defer`.
 */
(() => {
	'use strict';

	const root = document.documentElement;
	const reducedMotionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
	const supportsSmoothScroll = 'scrollBehavior' in root.style;
	const SWING = 'cubic-bezier(0.37, 0, 0.63, 1)'; // jQuery's default "swing" easing

	// Labels for controls created or enhanced here, chosen by <html lang>.
	const STRINGS = {
		es: { openMenu: 'Abrir menú', closeMenu: 'Cerrar menú', toTop: 'Volver arriba', languages: 'Cambiar idioma', prev: 'Opinión anterior', next: 'Opinión siguiente', slide: 'opinión', of: 'de' },
		ca: { openMenu: 'Obre el menú', closeMenu: 'Tanca el menú', toTop: 'Torna a dalt', languages: "Canvia l'idioma", prev: 'Opinió anterior', next: 'Opinió següent', slide: 'opinió', of: 'de' },
		en: { openMenu: 'Open menu', closeMenu: 'Close menu', toTop: 'Back to top', languages: 'Change language', prev: 'Previous testimonial', next: 'Next testimonial', slide: 'testimonial', of: 'of' }
	};
	const text = STRINGS[(root.getAttribute('lang') || '').slice(0, 2).toLowerCase()] || STRINGS.en;

	const CHEVRON_SVG = '<svg class="icon-svg" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';


	/* Helpers
	   ------------------------------------------------------------------ */

	function prefersReducedMotion() {
		return !!(reducedMotionQuery && reducedMotionQuery.matches);
	}

	function isActivateKey(event) {
		return event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar';
	}

	function isEscapeKey(event) {
		return event.key === 'Escape' || event.key === 'Esc';
	}

	// True when `node` is inside `parent` (but not `parent` itself).
	function contains(parent, node) {
		return !!node && node !== parent && parent.contains(node);
	}

	function isVisible(el) {
		return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
	}

	// Button semantics + Enter/Space for controls that aren't a <button>.
	// Native buttons only get a missing label.
	function asButton(elements, label) {
		for (const el of elements) {
			if (el.tagName !== 'BUTTON') {
				if (!el.hasAttribute('role')) { el.setAttribute('role', 'button'); }
				if (!el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '0'); }
				el.addEventListener('keydown', (event) => {
					if (isActivateKey(event)) {
						event.preventDefault();
						el.click();
					}
				});
			}
			if (label && !el.hasAttribute('aria-label')) { el.setAttribute('aria-label', label); }
		}
	}

	function focusElement(el) {
		try { el.focus({ preventScroll: true }); } catch (err) { el.focus(); }
	}

	// Elements whose visibility is still transitioning in can't take focus
	// yet; retry for a few frames.
	function focusWhenReady(el, attemptsLeft = 20) {
		if (!el) { return; }
		focusElement(el);
		if (document.activeElement !== el && attemptsLeft > 0) {
			window.requestAnimationFrame(() => focusWhenReady(el, attemptsLeft - 1));
		}
	}

	// Focus a scroll target; non-focusable ones get a temporary tabindex="-1"
	// (Bootstrap's reboot removes the outline for it).
	function moveFocusTo(el) {
		if (!el.matches('a[href], button, input, select, textarea, [tabindex]')) {
			el.setAttribute('tabindex', '-1');
			el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
		}
		focusElement(el);
	}

	// Smooth scroll (instant with reduced motion), then move focus there.
	// The pinned-header offset comes from scroll-padding-top (initHeader).
	function scrollToElement(el) {
		const isPageTop = el === root || el === document.body;
		if (supportsSmoothScroll && !prefersReducedMotion()) {
			if (isPageTop) {
				window.scrollTo({ top: 0, behavior: 'smooth' });
			} else {
				el.scrollIntoView({ behavior: 'smooth', block: 'start' });
			}
		} else {
			const previous = root.style.scrollBehavior;
			root.style.scrollBehavior = 'auto'; // beat any CSS scroll-behavior: smooth
			if (isPageTop) { window.scrollTo(0, 0); } else { el.scrollIntoView(true); }
			root.style.scrollBehavior = previous;
		}
		moveFocusTo(isPageTop ? document.body : el);
	}

	// rAF-throttled width changes (mobile URL-bar height changes are ignored).
	const widthCallbacks = [];
	let lastWidth = window.innerWidth;
	let resizeQueued = false;

	function onWidthChange(callback) {
		widthCallbacks.push(callback);
	}

	window.addEventListener('resize', () => {
		if (resizeQueued) { return; }
		resizeQueued = true;
		window.requestAnimationFrame(() => {
			resizeQueued = false;
			if (window.innerWidth === lastWidth) { return; }
			lastWidth = window.innerWidth;
			for (const callback of widthCallbacks) { callback(); }
		});
	}, { passive: true });

	// Small show/hide effects in the style of jQuery's fadeIn/fadeOut and
	// slideDown/slideUp (instant with reduced motion). Starting one first
	// completes the element's running effect, like jQuery's .stop(true, true).
	const effects = new WeakMap();

	function finishEffect(el) {
		const effect = effects.get(el);
		if (effect) {
			effects.delete(el);
			effect.animation.cancel();
			effect.done();
		}
	}

	function runEffect(el, keyframes, duration, done) {
		if (prefersReducedMotion() || typeof el.animate !== 'function') {
			done();
			return;
		}
		const animation = el.animate(keyframes, { duration, easing: SWING });
		const effect = { animation, done };
		effects.set(el, effect);
		animation.onfinish = () => {
			if (effects.get(el) === effect) {
				effects.delete(el);
				done();
			}
		};
	}

	function isHidden(el) {
		return window.getComputedStyle(el).display === 'none';
	}

	function fade(el, show, duration) {
		finishEffect(el);
		if (show !== isHidden(el)) { return; } // already shown / hidden
		if (show) { el.style.display = 'block'; }
		runEffect(el, { opacity: show ? [0, 1] : [1, 0] }, duration, () => {
			if (!show) { el.style.display = 'none'; }
		});
	}

	function slide(el, open, duration) {
		finishEffect(el);
		if (open !== isHidden(el)) { return; }
		if (open) { el.style.display = 'block'; }
		const style = window.getComputedStyle(el);
		const full = { height: style.height, paddingTop: style.paddingTop, paddingBottom: style.paddingBottom, marginTop: style.marginTop, marginBottom: style.marginBottom };
		const none = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px' };
		const overflow = el.style.overflow;
		el.style.overflow = 'hidden';
		runEffect(el, open ? [none, full] : [full, none], duration, () => {
			el.style.overflow = overflow;
			if (!open) { el.style.display = 'none'; }
		});
	}


	/* Fixed header + scroll-to-top button
	   ------------------------------------------------------------------ */

	function initHeader() {
		const header = document.querySelector('.main-header');
		if (!header) { return; }
		const toTopButtons = document.querySelectorAll('.scroll-to-top');
		const unpinnedQuery = window.matchMedia ? window.matchMedia('(max-width: 767px)') : null;
		let threshold = 0;
		let isFixed = null;
		let lastScrollPadding = '';
		let queued = false;

		// Content-box height, rounded like offsetHeight.
		function contentHeight(el) {
			const style = window.getComputedStyle(el);
			return el.offsetHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - parseFloat(style.borderTopWidth) - parseFloat(style.borderBottomWidth);
		}

		// All layout reads live here (init, load, fonts, width change), never in the scroll path.
		// .fixed-header pins above 767px (matching the CSS max-width: 767px rule) without changing
		// header height, so we avoid toggling classes and triggering extra forced reflows during load.
		function measure() {
			const height = header.offsetHeight;
			threshold = contentHeight(header);
			const pinned = unpinnedQuery ? !unpinnedQuery.matches : window.innerWidth > 767;
			const nextPadding = pinned && height ? height + 'px' : '';
			if (nextPadding !== lastScrollPadding) {
				lastScrollPadding = nextPadding;
				// Keeps anchor targets and focused elements out from under the pinned header.
				root.style.scrollPaddingTop = nextPadding;
			}
		}

		function update() {
			queued = false;
			const fixed = (window.pageYOffset || root.scrollTop) >= threshold;
			if (fixed === isFixed) { return; }
			isFixed = fixed;
			header.classList.toggle('fixed-header', fixed);
			for (const button of toTopButtons) { fade(button, fixed, 300); }
		}

		function remeasure() {
			measure();
			update();
		}

		remeasure();
		window.addEventListener('scroll', () => {
			if (queued) { return; }
			queued = true;
			window.requestAnimationFrame(update);
		}, { passive: true });
		onWidthChange(remeasure);
		if (document.readyState !== 'complete') { window.addEventListener('load', remeasure, { once: true }); }
		if (document.fonts && document.fonts.ready) { document.fonts.ready.then(remeasure); }
	}


	/* Desktop language submenu
	   Hover is pure CSS. This adds click/Enter toggling (li.is-open, which the
	   CSS must also show), Escape, close on focus-out / outside click, and
	   keeps aria-expanded in sync.
	   ------------------------------------------------------------------ */

	function initDesktopDropdown() {
		for (const item of document.querySelectorAll('.main-header .main-menu .navigation li.dropdown')) {
			const link = item.querySelector(':scope > a');
			if (!link || !item.querySelector(':scope > ul')) { continue; }
			let hovered = false;
			let pinned = false;

			const sync = () => {
				item.classList.toggle('is-open', pinned);
				link.setAttribute('aria-expanded', String(pinned || hovered));
			};

			const close = () => {
				if (pinned) { pinned = false; sync(); }
			};

			link.setAttribute('aria-expanded', 'false');
			link.addEventListener('click', (event) => {
				event.preventDefault(); // href is "#" (or "javascript:")
				pinned = !pinned;
				sync();
			});

			item.addEventListener('mouseenter', () => { hovered = true; sync(); });
			item.addEventListener('mouseleave', () => { hovered = false; sync(); });
			item.addEventListener('focusout', (event) => {
				if (!contains(item, event.relatedTarget)) { close(); }
			});
			item.addEventListener('keydown', (event) => {
				if (pinned && isEscapeKey(event)) {
					close();
					link.focus();
				}
			});

			document.addEventListener('click', (event) => {
				if (pinned && !contains(item, event.target)) { close(); }
			});
		}
	}


	/* Mobile menu
	   ------------------------------------------------------------------ */

	function initMobileMenu() {
		const menu = document.querySelector('.mobile-menu');
		const source = document.querySelector('.main-header .nav-outer .main-menu');
		const toggler = document.querySelector('.mobile-nav-toggler');
		if (!menu || !source || !toggler) { return null; }
		const closeBtn = menu.querySelector('.close-btn');
		const body = document.body;

		// Copy the desktop nav into the panel.
		const copy = document.createElement('div');
		for (const child of source.children) { copy.appendChild(child.cloneNode(true)); }
		copy.querySelectorAll('.navbar-header').forEach((el) => el.remove());              // Bootstrap toggler: never visible, inert here
		copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));            // no duplicate IDs
		copy.querySelectorAll('.collapse').forEach((el) => el.classList.remove('collapse')); // stay visible without the #navbarSupportedContent CSS rule
		for (const item of copy.querySelectorAll('li.dropdown')) {
			if (!item.querySelector(':scope > ul')) { continue; }
			const btn = document.createElement('div');
			btn.className = 'dropdown-btn';
			btn.setAttribute('role', 'button');
			btn.setAttribute('tabindex', '0');
			btn.setAttribute('aria-expanded', 'false');
			btn.setAttribute('aria-label', text.languages);
			btn.innerHTML = CHEVRON_SVG;
			// Right after the link so the tab order is link, toggle, submenu items.
			const link = item.querySelector(':scope > a');
			if (link) {
				link.setAttribute('aria-expanded', 'false');
				link.after(btn);
			}
		}
		const outer = menu.querySelector('.menu-outer');
		if (outer) { outer.append(...copy.children); }

		// Submenu: the chevron button and the parent link both toggle it.
		function toggleSubmenu(item) {
			const btn = item.querySelector(':scope > .dropdown-btn');
			const open = !btn || btn.getAttribute('aria-expanded') !== 'true';
			if (btn) {
				btn.classList.toggle('open', open);
				btn.setAttribute('aria-expanded', String(open));
			}
			const link = item.querySelector(':scope > a');
			if (link) { link.setAttribute('aria-expanded', String(open)); }
			for (const submenu of item.querySelectorAll(':scope > ul')) { slide(submenu, open, 500); }
		}

		// Nearest element matching `selector` from the event target, inside the panel.
		function closestInMenu(event, selector) {
			const el = event.target instanceof Element ? event.target.closest(selector) : null;
			return contains(menu, el) ? el : null;
		}

		menu.addEventListener('click', (event) => {
			const btn = closestInMenu(event, 'li.dropdown > .dropdown-btn');
			if (btn) { toggleSubmenu(btn.parentElement); }
			const link = closestInMenu(event, 'li.dropdown > a');
			if (link) {
				event.preventDefault();
				toggleSubmenu(link.parentElement);
			}
			if (closestInMenu(event, '.menu-backdrop, .close-btn')) { close(true); }
		});
		menu.addEventListener('keydown', (event) => {
			const btn = closestInMenu(event, 'li.dropdown > .dropdown-btn');
			if (btn && isActivateKey(event)) {
				event.preventDefault();
				toggleSubmenu(btn.parentElement);
			}
		});

		// Open / close.
		if (!menu.id) { menu.id = 'mobile-menu'; }
		asButton([toggler], text.openMenu);
		if (closeBtn) { asButton([closeBtn], text.closeMenu); }
		toggler.setAttribute('aria-controls', menu.id);
		toggler.setAttribute('aria-expanded', 'false');

		function isOpen() {
			return body.classList.contains('mobile-menu-visible');
		}

		function focusableItems() {
			return Array.from(menu.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]')).filter(isVisible);
		}

		function onKeydown(event) {
			if (isEscapeKey(event)) {
				event.preventDefault();
				close(true);
				return;
			}
			if (event.key !== 'Tab') { return; }
			// Keep Tab inside the open panel.
			const items = focusableItems();
			const first = items[0];
			const last = items[items.length - 1];
			const active = document.activeElement;
			if (!first) { return; }
			if (!contains(menu, active)) {
				event.preventDefault();
				first.focus();
			} else if (event.shiftKey && active === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && active === last) {
				event.preventDefault();
				first.focus();
			}
		}

		function open() {
			if (isOpen()) { return; }
			body.classList.add('mobile-menu-visible');
			toggler.setAttribute('aria-expanded', 'true');
			document.addEventListener('keydown', onKeydown);
			focusWhenReady(closeBtn || focusableItems()[0]);
		}

		// restoreFocus is false when focus goes somewhere else (a section).
		function close(restoreFocus) {
			if (!isOpen()) { return; }
			body.classList.remove('mobile-menu-visible');
			toggler.setAttribute('aria-expanded', 'false');
			document.removeEventListener('keydown', onKeydown);
			if (restoreFocus && isVisible(toggler)) { toggler.focus(); }
		}

		toggler.addEventListener('click', open);

		// The panel only exists for small screens; close it if the viewport grows.
		onWidthChange(() => {
			if (isOpen() && !isVisible(toggler)) { close(false); }
		});

		return { element: menu, close };
	}


	/* In-page anchors and .scroll-to-target
	   ------------------------------------------------------------------ */

	function initScrollLinks(mobileMenu) {
		document.addEventListener('click', (event) => {
			if (!(event.target instanceof Element)) { return; }

			const link = event.target.closest('a[href^="#"]');
			if (link) {
				const hash = link.getAttribute('href');
				const target = hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
				if (target) { // not for "#" (submenu parent, handled above)
					event.preventDefault();
					if (mobileMenu && contains(mobileMenu.element, link)) { mobileMenu.close(false); }
					scrollToElement(target);
				}
			}

			const trigger = event.target.closest('.scroll-to-target');
			if (trigger) {
				let target;
				try { target = document.querySelector(trigger.getAttribute('data-target') || 'html'); } catch (err) { target = null; }
				if (target) {
					event.preventDefault();
					scrollToElement(target);
				}
			}
		});

		asButton(document.querySelectorAll('.scroll-to-top'), text.toTop);
	}


	/* Testimonial carousel
	   The track is a native horizontal scroller with scroll snap (CSS), so
	   touch swipe, trackpad and keyboard scrolling are the browser's own.
	   This adds the arrows, mouse dragging, autoplay and endless looping. To
	   loop without clones, the slides are rotated in place with CSS `order`
	   whenever scrolling settles, and the scroll position is compensated in
	   the same task so nothing moves on screen.
	   ------------------------------------------------------------------ */

	function initTestimonials() {
		const carousel = document.querySelector('.testimonial-carousel-three');
		const track = carousel && carousel.querySelector('.testimonial-track');
		if (!track || !track.children.length) { return; }
		const slides = Array.from(track.children);
		const count = slides.length;
		const nav = carousel.querySelector('.testimonial-nav');
		const prevBtn = carousel.querySelector('[data-direction="previous"]');
		const nextBtn = carousel.querySelector('[data-direction="next"]');
		const AUTOPLAY_DELAY = 5000;

		slides.forEach((slide, i) => {
			if (!slide.hasAttribute('role')) { slide.setAttribute('role', 'group'); }
			if (!slide.hasAttribute('aria-roledescription')) { slide.setAttribute('aria-roledescription', text.slide); }
			if (!slide.hasAttribute('aria-label')) { slide.setAttribute('aria-label', (i + 1) + ' ' + text.of + ' ' + count); }
		});
		if (prevBtn) { asButton([prevBtn], text.prev); }
		if (nextBtn) { asButton([nextBtn], text.next); }

		// Announces the slide reached by the user (not by autoplay) once scrolling settles.
		const status = document.createElement('p');
		status.className = 'visually-hidden';
		status.setAttribute('role', 'status');
		carousel.appendChild(status);

		let perView = 1;      // slides per view, from --per-view in the CSS
		let slot = 0;         // width of one slide, px
		let loop = false;     // more slides than fit (otherwise there is nothing to scroll)
		let start = 0;        // DOM index of the slide shown first in visual order
		let pending = null;   // visual position a scripted scroll is heading to
		let requested = 0;    // when that scroll was requested (performance.now())
		let queued = 0;       // arrow steps to replay once the slides have been rotated again
		let settled = 0;      // slide that was current when scrolling last settled
		let autoMove = false; // the scroll in flight was started by autoplay
		let drag = null;
		let unlockFrame = 0;
		let timer = 0;
		let hovering = false;
		let focused = false;
		let measuredWidth = -1;

		const mod = (i) => ((i % count) + count) % count;
		const maxPosition = () => count - perView;
		const restPosition = () => Math.floor((count - perView) / 2); // room to scroll both ways
		const position = () => (slot ? Math.round(track.scrollLeft / slot) : 0);
		const current = () => mod(start + position());

		function measure() {
			perView = Math.max(1, parseInt(window.getComputedStyle(track).getPropertyValue('--per-view'), 10) || 1);
			slot = track.clientWidth / perView;
			loop = count > perView;
			if (nav) { nav.hidden = !loop; }
		}

		function setStart(index) {
			start = index;
			slides.forEach((slide, i) => { slide.style.order = loop ? String(mod(i - start)) : ''; });
		}

		function instantScroll(left) {
			const behavior = track.style.scrollBehavior;
			track.style.scrollBehavior = 'auto';
			track.scrollLeft = left;
			track.style.scrollBehavior = behavior;
		}

		function unlock() {
			if (!unlockFrame) { return; }
			window.cancelAnimationFrame(unlockFrame);
			unlockFrame = 0;
			track.style.overflowX = '';
			track.style.scrollSnapType = '';
		}

		// Rotate the slides so slide `index` sits at visual position `pos`,
		// scrolling by the same amount so nothing moves. `lock` hides the
		// overflow for two frames (iOS Safari otherwise paints the rotated
		// layout once before the compensating scroll lands).
		function park(index, pos, lock) {
			const newStart = mod(index - pos);
			if (!loop || newStart === start) { return; }
			unlock();
			const before = slides[index].getBoundingClientRect().left;
			track.style.scrollSnapType = 'none';
			if (lock) { track.style.overflowX = 'hidden'; }
			setStart(newStart);
			instantScroll(track.scrollLeft + slides[index].getBoundingClientRect().left - before);
			if (lock) {
				unlockFrame = window.requestAnimationFrame(() => {
					unlockFrame = window.requestAnimationFrame(() => {
						unlockFrame = 0;
						track.style.overflowX = '';
						track.style.scrollSnapType = '';
					});
				});
			} else {
				track.style.scrollSnapType = '';
			}
		}

		// Show slide `index` first, at rest, without animation.
		function jumpTo(index) {
			unlock();
			pending = null;
			queued = 0;
			track.style.scrollSnapType = 'none';
			setStart(loop ? mod(index - restPosition()) : 0);
			instantScroll(loop ? restPosition() * slot : 0);
			track.style.scrollSnapType = '';
			settled = loop ? index : 0;
		}

		function scrollToPosition(pos, byUser) {
			pending = pos;
			requested = window.performance.now();
			autoMove = !byUser;
			track.scrollTo({ left: pos * slot, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
		}

		// One slide back (-1) or forward (+1). Rapid clicks build on the slide
		// already being scrolled to.
		function step(direction, byUser) {
			layout();
			if (!loop || drag) { return; }
			unlock();
			let target = (pending !== null ? pending : position()) + direction;
			if (target < 0 || target > maxPosition()) {
				if (pending !== null) {
					queued += direction; // replayed when this scroll settles
					return;
				}
				park(current(), direction > 0 ? 0 : maxPosition(), false);
				target = position() + direction;
			}
			scrollToPosition(target, byUser);
		}

		function settle() {
			if (drag || layout()) { return; }
			// A settle short of a scroll requested a moment ago belongs to an earlier
			// scroll (e.g. a compensating one); the requested one is still running.
			if (pending !== null && Math.abs(track.scrollLeft - pending * slot) >= 1 && window.performance.now() - requested < 150) { return; }
			pending = null;
			const index = current();
			if (index !== settled) {
				if (!autoMove) { status.textContent = text.slide.charAt(0).toUpperCase() + text.slide.slice(1) + ' ' + (index + 1) + ' ' + text.of + ' ' + count; }
				settled = index;
			}
			autoMove = false;
			park(index, restPosition(), !queued);
			if (queued) {
				const direction = Math.sign(queued);
				queued -= direction;
				step(direction, true);
			}
			schedule();
		}

		// Autoplay: every 5 s, not with reduced motion, paused while hovered,
		// touched, dragged or focused, and while the page is hidden.
		function schedule() {
			window.clearTimeout(timer);
			timer = loop && !prefersReducedMotion() ? window.setTimeout(tick, AUTOPLAY_DELAY) : 0;
		}

		function tick() {
			if (hovering || focused || drag || pending !== null || document.hidden) {
				schedule();
				return;
			}
			step(1, false);
		}

		// (Re)measure when the track width changes, keeping the current slide.
		// The browser may already have re-snapped by then, so the slide comes
		// from the last settle, not from the scroll position. Returns true if it
		// had to lay out again.
		function layout() {
			const width = track.clientWidth;
			if (width === measuredWidth) { return false; }
			measuredWidth = width;
			measure();
			jumpTo(settled);
			schedule();
			return true;
		}

		if (prevBtn) { prevBtn.addEventListener('click', () => step(-1, true)); }
		if (nextBtn) { nextBtn.addEventListener('click', () => step(1, true)); }

		if ('onscrollend' in window) {
			track.addEventListener('scrollend', settle);
		} else {
			// No scrollend (Safari before 26.2): settle 100 ms after the last scroll
			// event, but never while a finger is still on the track, so the slides
			// are not rotated (and scrollLeft reset) in the middle of a touch.
			let settleTimer = 0;
			let touching = false;
			const settleSoon = () => {
				window.clearTimeout(settleTimer);
				settleTimer = window.setTimeout(() => { if (!touching) { settle(); } }, 100);
			};
			const release = () => { touching = false; settleSoon(); };
			track.addEventListener('scroll', settleSoon, { passive: true });
			track.addEventListener('touchstart', () => { touching = true; window.clearTimeout(settleTimer); }, { passive: true });
			track.addEventListener('touchend', release, { passive: true });
			track.addEventListener('touchcancel', release, { passive: true });
		}

		// Mouse dragging (touch and pens scroll natively).
		track.addEventListener('pointerdown', (event) => {
			if (event.pointerType !== 'mouse' || event.button !== 0) { return; }
			layout();
			if (!loop) { return; }
			event.preventDefault(); // no text selection while dragging
			unlock();
			drag = { id: event.pointerId, x: event.clientX, left: track.scrollLeft };
			track.setPointerCapture(event.pointerId);
			track.style.scrollSnapType = 'none';
			track.style.scrollBehavior = 'auto';
			track.classList.add('is-dragging');
		});
		track.addEventListener('pointermove', (event) => {
			if (drag && event.pointerId === drag.id) { track.scrollLeft = drag.left - (event.clientX - drag.x); }
		});
		const endDrag = (event) => {
			if (!drag || event.pointerId !== drag.id) { return; }
			const distance = event.clientX - drag.x;
			const from = Math.round(drag.left / slot);
			drag = null;
			track.classList.remove('is-dragging');
			track.style.scrollBehavior = '';
			track.style.scrollSnapType = '';
			// Past 30 px, go on to the next slide in the drag direction.
			const exact = track.scrollLeft / slot;
			let target = Math.abs(distance) <= 30 ? from : (distance < 0 ? Math.ceil(exact) : Math.floor(exact));
			target = Math.min(Math.max(target, 0), maxPosition());
			if (Math.abs(target * slot - track.scrollLeft) < 1) {
				pending = null;
				settle();
			} else {
				scrollToPosition(target, true);
			}
		};
		track.addEventListener('pointerup', endDrag);
		track.addEventListener('pointercancel', endDrag);
		track.addEventListener('lostpointercapture', endDrag);

		carousel.addEventListener('pointerenter', () => { hovering = true; });
		carousel.addEventListener('pointerleave', () => { hovering = false; schedule(); });
		carousel.addEventListener('focusin', () => { focused = true; });
		carousel.addEventListener('focusout', (event) => {
			if (!contains(carousel, event.relatedTarget)) {
				focused = false;
				schedule();
			}
		});
		if (reducedMotionQuery && reducedMotionQuery.addEventListener) { reducedMotionQuery.addEventListener('change', schedule); }

		layout();
		if ('ResizeObserver' in window) {
			new ResizeObserver(layout).observe(track);
		} else {
			onWidthChange(layout);
		}
	}


	/* Reveal animations
	   Elements with class "wow" get the animate.css class already on them
	   (fadeInUp, fadeInRight) played once when they first enter the viewport,
	   with data-wow-duration / data-wow-delay. Nothing is hidden by CSS, so
	   without this script (or with reduced motion) everything just shows.
	   ------------------------------------------------------------------ */

	function initReveal() {
		const boxes = document.querySelectorAll('.wow');
		if (!boxes.length) { return; }
		if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
			for (const box of boxes) {
				box.style.visibility = 'visible';
				box.style.animationName = 'none';
			}
			return;
		}

		const show = (box) => {
			observer.unobserve(box);
			box.style.visibility = 'visible';
			box.style.animationName = ''; // back to the class's animation
			box.classList.add('animated');
		};

		const observer = new IntersectionObserver((entries) => {
			for (const entry of entries) {
				if (entry.isIntersecting) { show(entry.target); }
			}
		});

		for (const box of boxes) {
			const duration = box.getAttribute('data-wow-duration');
			const delay = box.getAttribute('data-wow-delay');
			const iterations = box.getAttribute('data-wow-iteration');
			if (duration) { box.style.animationDuration = duration; }
			if (delay) { box.style.animationDelay = delay; }
			if (iterations) { box.style.animationIterationCount = iterations; }
			box.style.visibility = 'hidden';
			box.style.animationName = 'none';
			observer.observe(box);
		}

		// Printing does not scroll anything into view: show the boxes still waiting,
		// without the entrance animation (its 0% frame would print them transparent).
		window.addEventListener('beforeprint', () => {
			for (const box of boxes) {
				if (box.style.visibility === 'hidden') {
					observer.unobserve(box);
					box.style.visibility = 'visible';
				}
			}
		});
	}


	/* Start
	   ------------------------------------------------------------------ */

	function init() {
		const mobileMenu = initMobileMenu();
		initDesktopDropdown();
		initHeader();
		initScrollLinks(mobileMenu);
		initTestimonials();
		initReveal();
	}

	// With `defer` the DOM is parsed by now; start immediately so the reveal
	// elements are hidden as early as possible.
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}
})();
