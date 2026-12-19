// Nicola Vanoli · 2026. No framework, no template.
import { Field } from './field.js';

clearTimeout(window.__safe);

const root = document.documentElement;
const { gsap, ScrollTrigger, SplitText, Lenis } = window;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isMac = /Mac|iPhone|iPad/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent);

const EMAIL = 'nicolavanoli96@gmail.com';
const LINKS = {
	linkedin: 'https://www.linkedin.com/in/nicola-vanoli-015957195/',
	github: 'https://github.com/NicolaVanoli',
	cv: 'https://drive.google.com/uc?id=1fhv7kTz4VQBB-4XGx6V6Ojpi0V7dZuyA&export=download',
};

// If anything breaks before the page is up, show it as it is.
function showStatic() {
	root.classList.add('is-ready', 'is-safe');
	$('.loader')?.remove();
}

if (!gsap || !ScrollTrigger || !SplitText) {
	showStatic();
	throw new Error('Animation libraries did not load');
}

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/* Particle field ----------------------------------------------------------- */

const small = Math.min(innerWidth, innerHeight) < 700;
let field = null;
try {
	field = new Field($('.field'), { count: small ? 9000 : 16384, reduced, light: true, photo: $('.hero__frame img')?.getAttribute('src') });
	if (!field.ok) field = null;
} catch (err) {
	console.warn('Particle field disabled:', err);
	field = null;
}
if (!field) root.classList.add('no-gl');
$$('[data-hud-count]').forEach((el) => (el.textContent = field ? field.N.toLocaleString('en-US') : '0'));

/* Hero photo: the particles assemble into it, then it takes over ----------- */

// --dot is the radius of the halftone dots in a 6px grid: below 0 nothing
// shows, above ~4.3px the dots touch and the photo is whole.
const DOT_OFF = -1, DOT_ON = 4.8;
const photo = {
	frame: $('.hero__frame'),
	img: $('.hero__frame img'),
	intro: reduced || !field ? 1 : 0,
	hole: 0,
	shatter: 0,
	last: '',
};

function photoTick() {
	if (!photo.frame || scrollY > innerHeight * 1.6) return;
	const r = photo.frame.getBoundingClientRect();
	field?.setAnchor('portrait', { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height * 0.975 });
	// Scrolling away dissolves the photo back into its particles, just before they leave.
	const away = clamp((scrollY - innerHeight * 0.03) / (innerHeight * 0.17), 0, 1);
	const dot = DOT_OFF + (DOT_ON - DOT_OFF) * photo.intro * (1 - away) * (1 - 0.85 * photo.shatter);
	const hole = photo.hole * r.height * 0.22;
	const key = `${dot.toFixed(2)}|${hole.toFixed(1)}`;
	if (key === photo.last) return;
	photo.last = key;
	photo.img.style.setProperty('--dot', `${dot.toFixed(2)}px`);
	photo.img.style.setProperty('--hole', `${hole.toFixed(1)}px`);
	photo.frame.classList.toggle('is-whole', dot >= DOT_ON - 0.01 && hole < 0.5);
}

// The first act: a collision bursts, its particles fly into the photo, the photo appears.
function playIntro(delay = 0) {
	if (!field || reduced) { photo.intro = 1; return; }
	field.burst = 0;
	field.assemble = 0;
	gsap.timeline({ delay })
		.to(field, { burst: 1, duration: 1.7, ease: 'power2.out' }, 0)
		.to(field, { assemble: 1, duration: 2.4, ease: 'power3.inOut' }, 0.7)
		.to(photo, { intro: 1, duration: 1.3, ease: 'power2.inOut' }, 2.7);
}

// Hovering the photo opens a hole in it where the particles underneath swirl.
if (fine && !reduced && field && photo.frame) {
	photo.frame.addEventListener('pointermove', (e) => {
		const r = photo.frame.getBoundingClientRect();
		photo.img.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`);
		photo.img.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`);
	});
	photo.frame.addEventListener('pointerenter', () => gsap.to(photo, { hole: 1, duration: 0.7, ease: 'power3.out', overwrite: true }));
	photo.frame.addEventListener('pointerleave', () => gsap.to(photo, { hole: 0, duration: 0.9, ease: 'power3.inOut', overwrite: true }));
}

/* Smooth scroll ------------------------------------------------------------ */

let lenis = null;
if (!reduced && Lenis) {
	lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95 });
	lenis.on('scroll', ScrollTrigger.update);
	gsap.ticker.add((t) => lenis.raf(t * 1000));
	gsap.ticker.lagSmoothing(0);
}

const anchorOf = (el) => (el.parentElement?.classList.contains('pin-spacer') ? el.parentElement : el);
function go(target, { immediate = false } = {}) {
	const el = typeof target === 'string' ? $(target) : target;
	if (!el) return;
	const dest = anchorOf(el);
	if (lenis) lenis.scrollTo(dest, { immediate, force: true, duration: 1.8, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
	else window.scrollTo({ top: dest.getBoundingClientRect().top + scrollY, behavior: immediate || reduced ? 'auto' : 'smooth' });
}

/* Small UI helpers --------------------------------------------------------- */

let toastTimer;
function toast(msg) {
	const t = $('.toast');
	t.textContent = msg;
	t.classList.add('is-on');
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => t.classList.remove('is-on'), 2600);
}

async function copyEmail() {
	try {
		await navigator.clipboard.writeText(EMAIL);
		toast('Email copied to clipboard ✓');
	} catch {
		location.href = `mailto:${EMAIL}`;
	}
}

let chaosUntil = 0;
function chaos() {
	chaosUntil = performance.now() + 3500;
	toast('Entropy: maximum. It settles in a few seconds.');
}

let collisions = 0;
function collide(x = 0, y = 0) {
	field?.shock(x, y);
	if (field && !reduced && scrollY < innerHeight * 0.5) {
		gsap.killTweensOf(photo, 'shatter');
		gsap.timeline()
			.to(photo, { shatter: 1, duration: 0.12, ease: 'power2.out' })
			.to(photo, { shatter: 0, duration: 1.9, ease: 'power2.inOut' }, 0.5);
	}
	collisions++;
	const hint = $('.hero__hint');
	if (hint) hint.textContent = `Collisions: ${collisions}`;
}

/* Header label, HUD, morph ------------------------------------------------- */

const secs = $$('main > section[data-shape]').map((el) => ({ el, shape: el.dataset.shape, label: el.dataset.label }));
field?.setSequence(secs.map((s) => s.shape));

function measure() {
	const y = scrollY, m = innerHeight * 0.3;
	for (const s of secs) {
		const box = anchorOf(s.el).getBoundingClientRect();
		s.top = box.top + y;
		s.bottom = box.bottom + y;
		s.hs = s.top + m;
		s.he = s.bottom - m;
		if (s.hs > s.he) s.hs = s.he = (s.top + s.bottom) / 2;
	}
}
ScrollTrigger.addEventListener('refresh', measure);
measure();

// Position along the section sequence: integers hold a shape, fractions morph.
function coord() {
	const c = scrollY + innerHeight * 0.5;
	for (let i = 0; i < secs.length; i++) {
		const s = secs[i];
		if (c < s.hs) {
			if (i === 0) return 0;
			const p = secs[i - 1];
			return i - 1 + clamp((c - p.he) / Math.max(1, s.hs - p.he), 0, 1);
		}
		if (c <= s.he) return i;
	}
	return secs.length - 1;
}

let labelIndex = 0;
function setLabel(i) {
	if (i === labelIndex || !secs[i]) return;
	labelIndex = i;
	$('.bar__index').textContent = String(i).padStart(2, '0');
	const el = $('.bar__label');
	gsap.killTweensOf(el);
	gsap.to(el, {
		yPercent: -110, duration: 0.3, ease: 'power2.in',
		onComplete: () => {
			el.textContent = secs[i].label;
			gsap.fromTo(el, { yPercent: 110 }, { yPercent: 0, duration: 0.55, ease: 'expo.out' });
		},
	});
}

const pointer = { x: innerWidth / 2, y: innerHeight / 2, nx: 0, ny: 0, inside: false };
const par = { x: 0, y: 0 };
const hud = { x: $('[data-hud-x]'), y: $('[data-hud-y]'), p: $('[data-hud-progress]'), rail: $('[data-hud-rail]') };
const sign = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(3);
let morph = 0, turb = 0, hudFrame = 0, snap = true;

gsap.ticker.add((time, deltaMs) => {
	const dt = Math.min(deltaMs / 1000, 0.1);
	// Re-measure now and then: pins, fonts and lazy images all move sections.
	if (hudFrame % 30 === 0) measure();
	const target = coord();
	morph = reduced || snap ? target : morph + (target - morph) * (1 - Math.exp(-dt * 4.2));
	snap = false;
	if (Math.abs(target - morph) < 1e-4) morph = target;
	setLabel(Math.round(target));

	photoTick();
	if (field) {
		const v = lenis ? Math.abs(lenis.velocity) : 0;
		const want = Math.min(v / 45, 1.4) + (performance.now() < chaosUntil ? 3 : 0);
		turb += (want - turb) * (1 - Math.exp(-dt * 3));
		const k = 1 - Math.exp(-dt * 3);
		par.x += (pointer.nx - par.x) * k;
		par.y += (pointer.ny - par.y) * k;
		field.setParallax(reduced ? 0 : par.x, reduced ? 0 : par.y);
		field.setMorph(morph);
		field.setTurbulence(turb);
		field.render(dt);
	}

	if (++hudFrame % 3 === 0) {
		const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
		const p = clamp(scrollY / max, 0, 1);
		hud.p.textContent = String(Math.round(p * 100)).padStart(3, '0');
		hud.rail.style.transform = `scaleY(${p})`;
		hud.x.textContent = sign(pointer.nx);
		hud.y.textContent = sign(pointer.ny);
	}
});

addEventListener('pointermove', (e) => {
	pointer.x = e.clientX;
	pointer.y = e.clientY;
	pointer.nx = (e.clientX / innerWidth) * 2 - 1;
	pointer.ny = -((e.clientY / innerHeight) * 2 - 1);
	pointer.inside = true;
	field?.setMouse(pointer.nx, pointer.ny, e.pointerType === 'mouse' ? 1 : 0.7);
}, { passive: true });
root.addEventListener('mouseleave', () => field?.setMouse(10, 10, 0));
addEventListener('blur', () => field?.setMouse(10, 10, 0));

// A click (or a tap that did not turn into a scroll) triggers a collision.
let press = null;
addEventListener('pointerdown', (e) => {
	press = e.button === 0 && !e.target.closest('a, button, input, label, .card, .term, .palette, .menu, .projects, .bar') ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
	if (press && e.pointerType === 'mouse') { collide((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)); press = null; }
});
addEventListener('pointerup', (e) => {
	if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10 || performance.now() - press.t > 400) { press = null; return; }
	collide((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
	press = null;
});
addEventListener('pointercancel', () => (press = null));

addEventListener('resize', () => field?.resize());

/* Text: splits and reveals ------------------------------------------------- */

let heroChars = [];
let contactChars = [];

function setupText() {
	const heroLines = $$('.hero__line');
	heroLines.forEach((l) => {
		const s = new SplitText(l, { type: 'chars', charsClass: 'char' });
		heroChars.push(...s.chars);
		l.classList.add('is-split');
	});
	gsap.set(heroLines, { overflow: 'hidden' });
	if (!reduced) gsap.set(heroChars, { yPercent: 118 });

	$$('.contact__word').forEach((w) => contactChars.push(...new SplitText(w, { type: 'chars', charsClass: 'char' }).chars));

	if (reduced) {
		$$('[data-reveal]').forEach((el) => el.classList.add('is-split'));
		return;
	}

	$$('[data-reveal]').forEach((el) => {
		SplitText.create(el, {
			type: 'lines',
			mask: 'lines',
			linesClass: 'line',
			autoSplit: true,
			onSplit(self) {
				el.classList.add('is-split');
				return gsap.from(self.lines, {
					yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.09,
					scrollTrigger: { trigger: el, start: 'top 86%', once: true },
				});
			},
		});
	});

	$$('[data-fade]').forEach((el) => {
		gsap.from(el, { y: 50, opacity: 0, duration: 1.3, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
	});

	const sig = new SplitText('.signal__text', { type: 'words', wordsClass: 'w' });
	gsap.fromTo(sig.words, { opacity: 0.1 }, {
		opacity: 1, ease: 'none', stagger: 0.1,
		scrollTrigger: { trigger: '.signal__text', start: 'top 78%', end: 'bottom 42%', scrub: true },
	});

	gsap.from('.contact__title .char', {
		yPercent: 105, rotate: 8, duration: 1.4, ease: 'expo.out', stagger: 0.04,
		scrollTrigger: { trigger: '.contact__title', start: 'top 85%', once: true },
	});
	gsap.set('.contact__word', { overflow: 'hidden', verticalAlign: 'top' });

	gsap.to('.hero__title', {
		yPercent: -18, opacity: 0.25, ease: 'none',
		scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
	});

	gsap.from('.stat', { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.stats', start: 'top 90%', once: true } });
	gsap.from('.skill', { y: 50, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: '.skills', start: 'top 85%', once: true } });
	gsap.from('.skill__meter i', { scaleX: 0, duration: 1.6, ease: 'expo.out', stagger: 0.1, scrollTrigger: { trigger: '.skills', start: 'top 80%', once: true } });
	gsap.from('.project', { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: '.projects', start: 'top 88%', once: true } });
	gsap.from('.card', { y: 90, rotationX: -18, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: '.lab__grid', start: 'top 88%', once: true } });
	gsap.from('.contact__links li', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.07, scrollTrigger: { trigger: '.contact__links', start: 'top 95%', once: true } });
}

// Variable-font proximity: letters near the cursor get thin and narrow.
function proximity(chars, scope, radius) {
	if (!fine || reduced || !chars.length) return;
	const st = chars.map(() => ({ w: 800, s: 125 }));
	let active = false;
	ScrollTrigger.create({ trigger: scope, start: 'top bottom', end: 'bottom top', onToggle: (self) => (active = self.isActive) });
	gsap.ticker.add(() => {
		if (!active || !pointer.inside) return;
		const rects = chars.map((c) => c.getBoundingClientRect());
		chars.forEach((c, i) => {
			const r = rects[i];
			const d = Math.hypot(pointer.x - (r.left + r.width / 2), pointer.y - (r.top + r.height / 2));
			const k = clamp(1 - d / radius, 0, 1);
			const e = k * k * (3 - 2 * k);
			const s = st[i];
			s.w += (800 - 640 * e - s.w) * 0.14;
			s.s += (125 - 58 * e - s.s) * 0.14;
			c.style.fontWeight = s.w.toFixed(0);
			c.style.fontStretch = `${s.s.toFixed(1)}%`;
		});
	});
}

/* Hero --------------------------------------------------------------------- */

function heroIn() {
	root.classList.add('is-ready');
	if (reduced) return;
	const tl = gsap.timeline();
	tl.to(heroChars, { yPercent: 0, duration: 1.6, ease: 'expo.out', stagger: 0.05 }, 0)
		.from('.hero__eyebrow, .hero__role, .hero__creds li, .hero__fluent, .hero__photo figcaption, .hero__foot > *', { y: 30, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: 0.07 }, 0.4)
		.from('.bar, .hud', { opacity: 0, duration: 1.2, ease: 'power2.out' }, 0.7);
}

function roller() {
	const track = $('.roller__track');
	if (!track || reduced) return;
	const n = track.children.length;
	const tl = gsap.timeline({ repeat: -1 });
	for (let i = 1; i < n; i++) tl.to(track, { yPercent: -(100 / n) * i, duration: 0.8, ease: 'expo.inOut' }, '+=1.4');
	tl.set(track, { yPercent: 0 });
}

/* Loader ------------------------------------------------------------------- */

async function runLoader() {
	const loader = $('.loader');
	if (!loader) return false;
	if (reduced) { loader.remove(); return false; }
	lenis?.stop();
	const count = $('.loader__count span');
	const bar = $('.loader__bar i');
	const label = $('.loader__label');
	const o = { v: 0 };
	const set = () => {
		count.textContent = String(Math.round(o.v)).padStart(3, '0');
		bar.style.transform = `scaleX(${o.v / 100})`;
	};
	const steps = ['Colliding protons', 'Tracking particles', 'Loading the model', 'Assembling Nicola'];
	const ready = Promise.race([Promise.all([document.fonts.ready, field?.ready]), new Promise((r) => setTimeout(r, 4500))]);
	await gsap.to(o, { v: 78, duration: 1.15, ease: 'power2.inOut', onUpdate: () => { set(); label.textContent = steps[Math.min(3, Math.floor(o.v / 26))]; } });
	await ready;
	await gsap.to(o, { v: 100, duration: 0.45, ease: 'power2.out', onUpdate: set });
	label.textContent = steps[3];
	const tl = gsap.timeline();
	tl.to(count, { yPercent: -105, duration: 0.7, ease: 'power3.in' })
		.to('.loader__mid, .loader__top', { opacity: 0, duration: 0.4 }, '<')
		.to(loader, { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.15, ease: 'expo.inOut' }, '-=0.15')
		.add(() => playIntro(), '-=0.95')
		.add(heroIn, '-=0.65');
	await tl;
	loader.remove();
	lenis?.start();
	return true;
}

/* Journey: pinned horizontal track ---------------------------------------- */

function setupJourney() {
	const mm = gsap.matchMedia();
	mm.add('(min-width: 900px)', () => {
		const track = $('.journey__track');
		const fill = $('.journey__fill'), train = $('.journey__train'), stops = $$('.journey__stops li');
		const dist = () => Math.max(0, track.scrollWidth - innerWidth);
		const tween = gsap.to(track, {
			x: () => -dist(),
			ease: 'none',
			scrollTrigger: {
				trigger: '.journey',
				start: 'top top',
				end: () => `+=${dist()}`,
				pin: true,
				scrub: 0.8,
				invalidateOnRefresh: true,
				anticipatePin: 1,
				onUpdate: (self) => {
					const p = self.progress;
					fill.style.transform = `scaleX(${p})`;
					train.style.left = `${p * 100}%`;
					stops.forEach((s, i) => s.classList.toggle('is-on', p >= i / (stops.length - 1) - 0.03));
				},
			},
		});
		$$('.station').forEach((st) => ScrollTrigger.create({ trigger: st, containerAnimation: tween, start: 'left 70%', end: 'right 30%', toggleClass: 'is-active' }));
		$$('.station__visual--img img').forEach((img) =>
			gsap.fromTo(img, { xPercent: -7 }, { xPercent: 7, ease: 'none', scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } })
		);
		$$('.station__visual--ner mark').forEach((m, i) =>
			gsap.from(m, { backgroundColor: 'rgba(0,0,0,0)', boxShadow: 'inset 0 0 0 0px rgba(0,0,0,0)', duration: 0.6, delay: i * 0.25, scrollTrigger: { trigger: m.closest('.station'), containerAnimation: tween, start: 'left 60%', once: true } })
		);
	});
}

/* Marquees ----------------------------------------------------------------- */

function setupMarquees() {
	const items = $$('.marquee').map((m) => {
		const inner = $('.marquee__inner', m);
		inner.innerHTML += inner.innerHTML;
		const dir = Number(m.dataset.dir) || 1;
		const tw = reduced ? null : gsap.fromTo(inner, { xPercent: dir > 0 ? 0 : -50 }, { xPercent: dir > 0 ? -50 : 0, duration: 46, ease: 'none', repeat: -1 });
		return { inner, tw, skew: gsap.quickTo(inner, 'skewX', { duration: 0.5, ease: 'power3' }) };
	});
	if (reduced) return;
	gsap.ticker.add(() => {
		const v = lenis ? lenis.velocity : 0;
		for (const it of items) {
			it.tw.timeScale(1 + Math.min(Math.abs(v) * 0.25, 8));
			it.skew(clamp(-v * 0.35, -12, 12));
		}
	});
}

/* HUD hides over the footer ------------------------------------------------ */

function setupTheme() {
	ScrollTrigger.create({
		trigger: '.foot',
		start: 'top bottom',
		onToggle: (self) => gsap.to('.hud', { autoAlpha: self.isActive ? 0 : 1, duration: 0.4, overwrite: 'auto' }),
	});
}

/* Work: each project opens its image right under its row ------------------ */

function setupProjects() {
	const list = $('.projects');
	if (!list) return;
	const hover = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 900px)');
	let open = null, refreshTimer;
	const set = (li) => {
		if (open === li) return;
		open?.classList.remove('is-open');
		open = li;
		li?.classList.add('is-open');
		list.classList.toggle('has-open', !!li);
		// The list changes height: let the triggers below catch up once it settles.
		clearTimeout(refreshTimer);
		refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 950);
	};
	$$('.project', list).forEach((li) => {
		const a = $('a', li), img = $('.project__img', li);
		a.addEventListener('pointerenter', (e) => { if (hover.matches && e.pointerType === 'mouse') set(li); });
		a.addEventListener('focus', () => { if (hover.matches) set(li); });
		a.addEventListener('pointermove', (e) => {
			if (open !== li || reduced) return;
			const r = img.getBoundingClientRect();
			if (!r.height) return;
			img.style.setProperty('--px', `${(((e.clientX - r.left) / r.width - 0.5) * -2.4).toFixed(2)}%`);
			img.style.setProperty('--py', `${((clamp((e.clientY - r.top) / r.height, 0, 1) - 0.5) * -2.4).toFixed(2)}%`);
		});
	});
	list.addEventListener('pointerleave', () => set(null));
	list.addEventListener('focusout', (e) => { if (!list.contains(e.relatedTarget)) set(null); });
	// Warm the images up before anyone hovers.
	ScrollTrigger.create({ trigger: list, start: 'top bottom+=400', once: true, onEnter: () => $$('.project__img', list).forEach((img) => (img.loading = 'eager')) });
}

/* Lab cards: tilt and glare ----------------------------------------------- */

function setupCards() {
	if (!fine || reduced) return;
	$$('.card').forEach((card) => {
		const rx = gsap.quickTo(card, 'rotationX', { duration: 0.7, ease: 'power3' });
		const ry = gsap.quickTo(card, 'rotationY', { duration: 0.7, ease: 'power3' });
		card.addEventListener('pointermove', (e) => {
			const r = card.getBoundingClientRect();
			const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
			ry((x - 0.5) * 18);
			rx(-(y - 0.5) * 18);
			card.style.setProperty('--mx', `${x * 100}%`);
			card.style.setProperty('--my', `${y * 100}%`);
		});
		card.addEventListener('pointerleave', () => { rx(0); ry(0); });
	});
}

/* Magnetic buttons --------------------------------------------------------- */

function setupMagnetic() {
	if (!fine || reduced) return;
	$$('.magnetic').forEach((el) => {
		const inner = el.firstElementChild;
		const q = (t, p) => gsap.quickTo(t, p, { duration: 0.9, ease: 'elastic.out(1, 0.35)' });
		const [x, y, ix, iy] = [q(el, 'x'), q(el, 'y'), q(inner, 'x'), q(inner, 'y')];
		el.addEventListener('pointermove', (e) => {
			const r = el.getBoundingClientRect();
			const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
			x(dx * 0.35); y(dy * 0.35); ix(dx * 0.15); iy(dy * 0.15);
		});
		el.addEventListener('pointerleave', () => { x(0); y(0); ix(0); iy(0); });
	});
}

/* Cursor ------------------------------------------------------------------- */

function setupCursor() {
	if (!fine) return;
	root.classList.add('has-cursor');
	const cur = $('.cursor'), dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
	const r = { x: pointer.x, y: pointer.y };
	gsap.ticker.add((t, d) => {
		const k = 1 - Math.exp((-d / 1000) * 16);
		r.x += (pointer.x - r.x) * k;
		r.y += (pointer.y - r.y) * k;
		dot.style.transform = `translate3d(${pointer.x}px, ${pointer.y}px, 0)`;
		ring.style.transform = `translate3d(${r.x}px, ${r.y}px, 0)`;
	});
	document.addEventListener('pointerover', (e) => {
		const t = e.target.closest('[data-cursor], a, button, .card, input, .skill');
		const text = t?.dataset.cursor;
		cur.classList.toggle('is-label', !!text);
		cur.classList.toggle('is-hover', !!t && !text);
		if (text) label.textContent = text;
	});
	root.addEventListener('mouseleave', () => gsap.to(cur, { opacity: 0, duration: 0.3 }));
	root.addEventListener('mouseenter', () => gsap.to(cur, { opacity: 1, duration: 0.3 }));
}

/* Menu --------------------------------------------------------------------- */

const menu = $('#menu');
const menuBtn = $('.bar__menu');
let menuOpen = false;
const circle = (p) => `circle(${p}% at calc(100% - 60px) 38px)`;

function openMenu() {
	if (menuOpen) return;
	menuOpen = true;
	menu.hidden = false;
	root.classList.add('menu-open');
	menuBtn.setAttribute('aria-expanded', 'true');
	$('.bar__menu-label').textContent = 'Close';
	lenis?.stop();
	gsap.killTweensOf(menu);
	gsap.fromTo(menu, { clipPath: circle(0) }, { clipPath: circle(150), duration: reduced ? 0 : 1.1, ease: 'expo.inOut' });
	if (!reduced) {
		gsap.fromTo('.menu__list li', { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.06, delay: 0.35 });
		gsap.fromTo('.menu__side > *', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: 0.05, delay: 0.55 });
	}
	setTimeout(() => $('.menu__list a')?.focus({ preventScroll: true }), 300);
}

function closeMenu({ focus = true } = {}) {
	if (!menuOpen) return;
	menuOpen = false;
	root.classList.remove('menu-open');
	menuBtn.setAttribute('aria-expanded', 'false');
	$('.bar__menu-label').textContent = 'Menu';
	lenis?.start();
	gsap.killTweensOf(menu);
	gsap.to(menu, { clipPath: circle(0), duration: reduced ? 0 : 0.9, ease: 'expo.inOut', onComplete: () => (menu.hidden = true) });
	if (focus) menuBtn.focus({ preventScroll: true });
}

menuBtn.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));

/* Command palette ---------------------------------------------------------- */

const commands = [
	{ group: 'Go to', glyph: '↳', label: 'Home', hint: 'Back to the portrait', keys: 'top start hero photo', run: () => go('#top') },
	{ group: 'Go to', glyph: '↳', label: 'Manifesto', hint: 'Signal and noise', keys: 'signal', run: () => go('#signal') },
	{ group: 'Go to', glyph: '↳', label: 'About me', hint: 'Mathematics, physics, then data', keys: 'who bio degrees mathematics physics msc bsc', run: () => go('#about') },
	{ group: 'Go to', glyph: '↳', label: 'Journey', hint: 'Five stations, one line', keys: 'career experience timeline education', run: () => go('#journey') },
	{ group: 'Go to', glyph: '↳', label: 'Toolbox', hint: 'From GLMs to LLMs', keys: 'skills stack python sql genai llm', run: () => go('#stack') },
	{ group: 'Go to', glyph: '↳', label: 'Generative AI', hint: 'LLMs, fine-tuning, conversational assistants', keys: 'genai gen ai llm gpt openai nlp chatbot prompt', run: () => go('#about') },
	{ group: 'Go to', glyph: '↳', label: 'Selected work', hint: 'Projects on GitHub', keys: 'projects portfolio', run: () => go('#work') },
	{ group: 'Go to', glyph: '↳', label: 'The lab', hint: 'Apps you can play with', keys: 'apps', run: () => go('#lab') },
	{ group: 'Go to', glyph: '↳', label: 'Contact', hint: "Let's talk", keys: 'email hire talk', run: () => go('#contact') },
	{ group: 'Play', glyph: '✳', label: 'Trigger a collision', hint: 'Or click anywhere on the page', keys: 'collide cern boom particles', run: () => collide(0, 0) },
	{ group: 'Play', glyph: '≋', label: 'Particle chaos', hint: 'Shake the field for a few seconds', keys: 'chaos entropy noise shake', run: chaos },
	{ group: 'Play', glyph: '☺', label: 'Tell me a data science joke', hint: 'From a hand-curated dataset', keys: 'joke funny laugh', run: () => { go('#joke'); setTimeout(nextJoke, 900); } },
	{ group: 'Play', glyph: '♞', label: 'Chess Club', hint: 'Elo leaderboard of our club', keys: 'chess elo', run: () => (location.href = 'chess/') },
	{ group: 'Play', glyph: '◷', label: 'Chess Clock', hint: 'Works offline', keys: 'chess timer', run: () => (location.href = 'chess/clock.html') },
	{ group: 'Play', glyph: '◐', label: 'Antipode', hint: 'Find the other side of the world', keys: 'globe game map', run: () => (location.href = 'globe/') },
	{ group: 'Reach out', glyph: '@', label: 'Copy email address', hint: EMAIL, keys: 'mail contact', run: copyEmail },
	{ group: 'Reach out', glyph: 'in', label: 'LinkedIn', hint: 'Open profile', keys: 'social', run: () => open(LINKS.linkedin, '_blank', 'noopener') },
	{ group: 'Reach out', glyph: 'gh', label: 'GitHub', hint: 'All the code', keys: 'code repos', run: () => open(LINKS.github, '_blank', 'noopener') },
	{ group: 'Reach out', glyph: '↓', label: 'Download CV', hint: 'PDF on Google Drive', keys: 'resume curriculum', run: () => open(LINKS.cv, '_blank', 'noopener') },
];

const pal = $('.palette');
const palInput = $('.palette__input');
const palList = $('.palette__list');
let palOpen = false, palItems = [], palActive = 0, palReturn = null;

function renderPalette() {
	const q = palInput.value.trim().toLowerCase();
	palItems = commands.filter((c) => !q || `${c.label} ${c.hint} ${c.keys} ${c.group}`.toLowerCase().includes(q));
	palActive = clamp(palActive, 0, Math.max(0, palItems.length - 1));
	palList.innerHTML = '';
	if (!palItems.length) {
		palList.innerHTML = '<li class="palette__empty">No match. Try “genai”, “joke” or “cv”.</li>';
		return;
	}
	let group = '';
	palItems.forEach((c, i) => {
		if (c.group !== group) {
			group = c.group;
			const g = document.createElement('li');
			g.className = 'palette__group mono';
			g.setAttribute('role', 'presentation');
			g.textContent = group;
			palList.append(g);
		}
		const li = document.createElement('li');
		li.className = 'palette__item';
		li.id = `pal-${i}`;
		li.setAttribute('role', 'option');
		li.setAttribute('aria-selected', String(i === palActive));
		li.innerHTML = `<span class="palette__glyph mono"></span><span class="palette__text"></span>`;
		li.firstChild.textContent = c.glyph;
		li.lastChild.textContent = c.label;
		const small = document.createElement('small');
		small.textContent = c.hint;
		li.lastChild.append(small);
		li.addEventListener('pointermove', () => { if (palActive !== i) { palActive = i; markPalette(); } });
		li.addEventListener('click', () => runCommand(c));
		palList.append(li);
	});
	palInput.setAttribute('aria-activedescendant', `pal-${palActive}`);
}

function markPalette() {
	$$('.palette__item', palList).forEach((li) => li.setAttribute('aria-selected', String(li.id === `pal-${palActive}`)));
	palInput.setAttribute('aria-activedescendant', `pal-${palActive}`);
	$(`#pal-${palActive}`)?.scrollIntoView({ block: 'nearest' });
}

function openPalette() {
	if (palOpen) return;
	if (menuOpen) closeMenu({ focus: false });
	palOpen = true;
	palReturn = document.activeElement;
	pal.hidden = false;
	palInput.value = '';
	palActive = 0;
	renderPalette();
	lenis?.stop();
	if (!reduced) {
		gsap.fromTo('.palette__box', { y: -16, scale: 0.97, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.5, ease: 'expo.out' });
		gsap.fromTo('.palette__backdrop', { opacity: 0 }, { opacity: 1, duration: 0.4 });
	}
	palInput.focus({ preventScroll: true });
}

function closePalette() {
	if (!palOpen) return;
	palOpen = false;
	pal.hidden = true;
	lenis?.start();
	palReturn?.focus?.({ preventScroll: true });
}

function runCommand(c) {
	closePalette();
	setTimeout(() => c.run(), 60);
}

palInput.addEventListener('input', () => { palActive = 0; renderPalette(); });
palInput.addEventListener('keydown', (e) => {
	if (e.key === 'ArrowDown') { e.preventDefault(); palActive = (palActive + 1) % Math.max(1, palItems.length); markPalette(); }
	else if (e.key === 'ArrowUp') { e.preventDefault(); palActive = (palActive - 1 + palItems.length) % Math.max(1, palItems.length); markPalette(); }
	else if (e.key === 'Enter') { e.preventDefault(); if (palItems[palActive]) runCommand(palItems[palActive]); }
	else if (e.key === 'Tab') { e.preventDefault(); }
});
$$('[data-close-palette]').forEach((el) => el.addEventListener('click', closePalette));
$$('[data-open-palette]').forEach((el) => el.addEventListener('click', openPalette));

/* Keyboard ----------------------------------------------------------------- */

let typed = '';
addEventListener('keydown', (e) => {
	const inField = e.target.closest?.('input, textarea, [contenteditable]');
	if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
		e.preventDefault();
		palOpen ? closePalette() : openPalette();
		return;
	}
	if (e.key === 'Escape') {
		if (palOpen) closePalette();
		else if (menuOpen) closeMenu();
		return;
	}
	if (inField || e.metaKey || e.ctrlKey || e.altKey) return;
	if (e.key === '/' && !palOpen) { e.preventDefault(); openPalette(); return; }
	if (e.key.length === 1) {
		typed = (typed + e.key.toLowerCase()).slice(-8);
		if (typed.endsWith('cern')) { collide(0, 0); toast('Collision at 13.6 TeV. Welcome to CERN.'); typed = ''; }
		if (typed.endsWith('chaos')) { chaos(); typed = ''; }
	}
});

/* Anchor links ------------------------------------------------------------- */

document.addEventListener('click', (e) => {
	const a = e.target.closest('a[href^="#"]');
	if (!a || a.classList.contains('skip')) return;
	const id = a.getAttribute('href');
	const el = id.length > 1 && $(id);
	if (!el) return;
	e.preventDefault();
	if (menuOpen) closeMenu({ focus: false });
	go(el);
	history.replaceState(null, '', id === '#top' ? location.pathname : id);
});

/* Joke terminal ------------------------------------------------------------ */

let jokes = null, jokeLast = -1, jokeCount = 0, typing = null;
async function loadJokes() {
	if (jokes) return jokes;
	const get = async (url) => {
		const r = await fetch(url);
		if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
		return (await r.text()).split('\n').map((s) => s.trim()).filter(Boolean);
	};
	try { jokes = await get('https://raw.githubusercontent.com/NicolaVanoli/xai-research/main/jokes.txt'); }
	catch { jokes = await get('assets/data/jokes.txt').catch(() => []); }
	return jokes;
}

async function nextJoke() {
	const out = $('[data-joke]');
	out.textContent = 'thinking…';
	const list = await loadJokes();
	if (!list.length) { out.textContent = 'The jokes are on a coffee break. Try again in a moment.'; return; }
	let i;
	do i = Math.floor(Math.random() * list.length); while (list.length > 1 && i === jokeLast);
	jokeLast = i;
	jokeCount++;
	$('[data-joke-count]').textContent = `sample ${jokeCount} · n = ${list.length}`;
	typing?.kill();
	const text = list[i];
	if (reduced) { out.textContent = text; return; }
	const o = { n: 0 };
	typing = gsap.to(o, { n: text.length, duration: Math.min(2.4, text.length * 0.022), ease: 'none', onUpdate: () => (out.textContent = text.slice(0, Math.round(o.n))) });
}
$('[data-joke-next]').addEventListener('click', nextJoke);

/* Misc --------------------------------------------------------------------- */

$$('[data-copy]').forEach((el) => el.addEventListener('click', copyEmail));

function setupClock() {
	const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
	const tick = () => $$('[data-clock]').forEach((el) => (el.textContent = fmt.format(new Date())));
	tick();
	setInterval(tick, 20000);
}

function setupCounters() {
	$$('[data-count]').forEach((el) => {
		const n = Number(el.dataset.count);
		const sfx = el.dataset.suffix ? `<small>${el.dataset.suffix}</small>` : '';
		const show = (v) => (el.innerHTML = v + sfx);
		show(n);
		if (reduced) return;
		show(0);
		ScrollTrigger.create({
			trigger: el, start: 'top 98%', once: true,
			onEnter: () => {
				const o = { p: 0 };
				// Big numbers count up; single digits roll like a slot machine.
				gsap.to(o, {
					p: 1, duration: n >= 10 ? 1.8 : 1.3, ease: n >= 10 ? 'expo.out' : 'power2.out',
					onUpdate: () => show(n >= 10 ? Math.round(o.p * n) : o.p < 0.85 ? Math.floor(Math.random() * 10) : n),
				});
			},
		});
	});
}

if (!isMac) {
	$$('.bar__kbd, .menu__tip kbd').forEach((k) => (k.textContent = 'Ctrl K'));
}

console.log(
	'%c✳ Hi, curious one.%c\nNo framework, no template: WebGL2 by hand, GSAP and Lenis.\nPress ⌘K (or /) to explore, click to collide, or type "cern".',
	'font: 700 15px system-ui; color: #ff5a1f',
	'font: 12px ui-monospace, monospace; color: inherit'
);

/* Boot --------------------------------------------------------------------- */

async function boot() {
	await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
	setupText();
	proximity(heroChars, '.hero', 300);
	proximity(contactChars, '.contact', 300);
	setupJourney();
	setupMarquees();
	setupTheme();
	setupProjects();
	setupCards();
	setupMagnetic();
	setupCursor();
	setupCounters();
	setupClock();
	roller();
	ScrollTrigger.refresh();
	measure();

	let hash = null;
	try { hash = location.hash.length > 1 ? $(decodeURIComponent(location.hash)) : null; } catch { hash = null; }
	if (hash) go(hash, { immediate: true });
	else window.scrollTo(0, 0);
	snap = true;

	const played = await runLoader();
	if (!played) {
		heroIn();
		playIntro(0.2);
	}
	if (document.readyState === 'complete') ScrollTrigger.refresh();
	requestAnimationFrame(measure);
}

addEventListener('load', () => ScrollTrigger.refresh());

boot().catch((err) => {
	console.error(err);
	lenis?.start();
	showStatic();
});

if (/[?&]debug\b/.test(location.search)) window.__nv = { secs, coord, measure, get field() { return field; } };
