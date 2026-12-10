/*
	Dot-grid portrait for the home panel of eliarbogast.com

	The photo is sampled onto a grid of cells and drawn as dots: a dot's size is how far
	that pixel is from the flat sky colour, so the person carries the dots and the sky
	falls away. Its colour blends the real pixel with the grove palette.

	- A slow diagonal wave runs through the dot sizes.
	- Dots near the pointer swell a little, so the grid reacts as you move over it.
	- With prefers-reduced-motion, or while the background is paused, one still frame is drawn.
	- Drawing stops while the home panel is hidden.
*/

(function () {
	'use strict';

	var wrap = document.querySelector('.cells');
	if (!wrap) return;
	var cv = wrap.querySelector('canvas');
	if (!cv || !cv.getContext) return;
	var ctx = cv.getContext('2d');

	var N = 46;                                   // cells across
	var CROP = { x: 0.272, y: 0.04, s: 0.8 };     // square around the face (fractions of the 1920x1080 source)
	var PAL = [[96, 116, 80], [132, 160, 120], [201, 185, 138], [236, 228, 206]];

	var size = new Float32Array(N * N), col = [];
	var px = 0, raf = 0, visible = true, ready = false, t0 = performance.now();
	var ptr = { x: -1, y: -1, on: 0, k: 0 };
	var motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

	function still() {
		var t = document.getElementById('bg-toggle');
		return (motion && motion.matches) || (t && t.getAttribute('aria-pressed') === 'true');
	}

	var img = new Image();
	img.onload = function () { sample(); resize(); kick(); };
	img.src = wrap.getAttribute('data-src');

	function sample() {
		var s = document.createElement('canvas');
		s.width = s.height = N;
		var sc = s.getContext('2d');
		var w = img.naturalWidth, h = img.naturalHeight;
		sc.drawImage(img, CROP.x * w, CROP.y * h, CROP.s * h, CROP.s * h, 0, 0, N, N);
		var d = sc.getImageData(0, 0, N, N).data;
		var sky = [d[8], d[9], d[10]];
		for (var i = 0; i < N * N; i++) {
			var R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2];
			var l = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
			size[i] = Math.min(1, Math.pow(Math.hypot(R - sky[0], G - sky[1], B - sky[2]) / 160, 0.8));
			var p = PAL[Math.min(3, Math.round(l * 3))], f = 0.81 + 0.39 * l;
			col[i] = 'rgb(' + ((R * 0.45 + p[0] * 0.55) * f | 0) + ',' + ((G * 0.45 + p[1] * 0.55) * f | 0) + ',' + ((B * 0.45 + p[2] * 0.55) * f | 0) + ')';
		}
		ready = true;
		wrap.classList.add('is-ready');
	}

	function resize() {
		var dpr = Math.min(window.devicePixelRatio || 1, 2);
		var w = wrap.clientWidth;
		if (!w) return;
		cv.width = cv.height = px = Math.round(w * dpr);
	}

	function draw(t) {
		raf = 0;
		if (!ready || !px) return;
		var time = (t - t0) / 1000, calm = still();
		ptr.k += (ptr.on - ptr.k) * 0.08;

		ctx.clearRect(0, 0, px, px);
		var c = px / N, R = px * 0.22;
		for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
			var k = j * N + i, x = (i + 0.5) * c, y = (j + 0.5) * c;
			var wave = calm ? 0 : 0.06 * Math.sin(time * 1.6 - (i + j) * 0.18);
			var swell = 0;
			if (ptr.k > 0.01) {
				var dx = (x - ptr.x) / R, dy = (y - ptr.y) / R;
				swell = 0.35 * ptr.k * Math.exp(-(dx * dx + dy * dy));
			}
			var r = c * 0.5 * Math.min(1.05, 0.12 + 0.88 * size[k] + wave + swell);
			if (r < 0.4) continue;
			ctx.fillStyle = col[k];
			ctx.beginPath();
			ctx.arc(x, y, r, 0, 6.2832);
			ctx.fill();
		}

		// Keep animating while moving; when still, stop once the pointer swell has settled.
		if (visible && (!calm || Math.abs(ptr.on - ptr.k) > 0.01)) kick();
	}

	function kick() {
		if (!raf && visible) raf = requestAnimationFrame(draw);
	}

	function pointAt(e) {
		var r = cv.getBoundingClientRect();
		ptr.x = (e.clientX - r.left) / r.width * px;
		ptr.y = (e.clientY - r.top) / r.height * px;
		kick();
	}
	wrap.addEventListener('pointerenter', function (e) { ptr.on = 1; pointAt(e); });
	wrap.addEventListener('pointermove', pointAt);
	wrap.addEventListener('pointerleave', function () { ptr.on = 0; kick(); });

	// Pause while the home panel is hidden (other panels use display: none).
	if ('IntersectionObserver' in window) {
		var io = new IntersectionObserver(function (entries) {
			visible = entries[0].isIntersecting;
			if (visible) { resize(); kick(); }
		});
		io.observe(wrap);
	}

	var resizeTimer;
	window.addEventListener('resize', function () {
		clearTimeout(resizeTimer);
		resizeTimer = setTimeout(function () { resize(); kick(); }, 150);
	});
	if (motion && motion.addEventListener) motion.addEventListener('change', kick);
	var toggle = document.getElementById('bg-toggle');
	if (toggle) toggle.addEventListener('click', function () { setTimeout(kick, 0); });
})();
