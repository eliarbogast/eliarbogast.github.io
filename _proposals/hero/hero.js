/* Behaviour for the three hero proposals, plus the prototype switcher. */
(function () {
	'use strict';

	var hero = document.querySelector('.panel.hero');
	if (!hero) return;
	var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	/* ── Switcher: buttons, keys 1-3, ?v= in the URL ── */
	var names = ['orbit', 'hive', 'cells'];
	var buttons = document.querySelectorAll('.proto-switch button');
	function show(v) {
		if (names.indexOf(v) < 0) v = 'orbit';
		hero.dataset.v = v;
		buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === v); });
		try { history.replaceState(null, '', '?v=' + v + location.hash); } catch (e) {}
		if (v === 'cells') cells.start(); else cells.stop();
	}
	buttons.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.v); }); });
	window.addEventListener('keydown', function (e) {
		var i = '123'.indexOf(e.key);
		if (i >= 0 && !e.metaKey && !e.ctrlKey) show(names[i]);
	});

	/* ── A · Orbit: words spin, ring arc faces the pointer, photo tilts ── */
	(function () {
		var el = document.querySelector('.orbit');
		if (!el) return;
		var spin = 0, speed = 5, target = 5, hover = 0, hoverT = 0, last = performance.now();
		var rx = 0, ry = 0, trx = 0, try_ = 0;

		hero.addEventListener('pointermove', function (e) {
			var r = el.getBoundingClientRect();
			var dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
			el.style.setProperty('--ang', (Math.atan2(dy, dx) * 180 / Math.PI + 90) + 'deg');
			var inside = Math.hypot(dx, dy) < r.width / 2;
			hoverT = inside ? 1 : 0;
			target = inside ? 22 : 5;
			// tilt toward the pointer, capped; parallax the photo the other way
			var nx = Math.max(-1, Math.min(1, dx / (r.width / 2))), ny = Math.max(-1, Math.min(1, dy / (r.height / 2)));
			trx = inside ? -ny * 12 : 0;
			try_ = inside ? nx * 12 : 0;
			el.style.setProperty('--px', (inside ? -nx * 4 : 0) + '%');
			el.style.setProperty('--py', (inside ? -ny * 4 : 0) + '%');
		});
		hero.addEventListener('pointerleave', function () { hoverT = 0; target = 5; trx = try_ = 0; el.style.setProperty('--px', '0%'); el.style.setProperty('--py', '0%'); });

		function frame(t) {
			var dt = Math.min(0.05, (t - last) / 1000); last = t;
			speed += (target - speed) * 0.06;
			hover += (hoverT - hover) * 0.1;
			rx += (trx - rx) * 0.12; ry += (try_ - ry) * 0.12;
			if (!still) spin = (spin + speed * dt) % 360;
			el.style.setProperty('--spin', spin + 'deg');
			el.style.setProperty('--glow', hover.toFixed(3));
			el.style.setProperty('--rx', rx + 'deg');
			el.style.setProperty('--ry', ry + 'deg');
			requestAnimationFrame(frame);
		}
		requestAnimationFrame(frame);
	})();

	/* ── B · Hive: neighbours bloom on hover, or on first tap for touch ── */
	(function () {
		var hive = document.querySelector('.hive');
		if (!hive) return;
		var core = hive.querySelector('.hex.core');
		hive.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hive.classList.add('open'); });
		hive.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hive.classList.remove('open'); });
		hive.addEventListener('focusin', function () { hive.classList.add('open'); });
		hive.addEventListener('focusout', function (e) { if (!hive.contains(e.relatedTarget)) hive.classList.remove('open'); });
		core.addEventListener('click', function (e) {
			// On touch the first tap opens the hive; the second follows the link.
			if (!hive.classList.contains('open')) { e.preventDefault(); hive.classList.add('open'); }
		});
	})();

	/* ── C · Cells: portrait as a dot field that resolves into the photo under the pointer ── */
	var cells = (function () {
		var wrap = document.querySelector('.cells');
		var api = { start: function () {}, stop: function () {} };
		if (!wrap) return api;
		var cv = wrap.querySelector('canvas'), ctx = cv.getContext('2d');
		var img = new Image();
		img.src = wrap.dataset.src;
		var N = 46;                       // cells across
		var lum = new Float32Array(N * N), col = [];
		var mask = document.createElement('canvas'), mctx = mask.getContext('2d');
		var px = 0, size = 0, raf = 0, running = false, ready = false;
		var lens = { x: 0.5, y: 0.4, r: 0, tx: 0.5, ty: 0.4, tr: 0 }, pointerIn = false, burst = 0, t0 = performance.now();
		// crop: square around the face in the 1920x1080 source
		var crop = { x: 0.272 * 1920, y: 0.04 * 1080, s: 0.8 * 1080 };
		// luminance -> grove palette (bg, moss dark, moss, gold, bone)
		var PAL = [[11, 11, 9], [96, 116, 80], [132, 160, 120], [201, 185, 138], [236, 228, 206]];

		function sample() {
			var s = document.createElement('canvas'); s.width = s.height = N;
			var sc = s.getContext('2d');
			sc.drawImage(img, crop.x, crop.y, crop.s, crop.s, 0, 0, N, N);
			var d = sc.getImageData(0, 0, N, N).data;
			// The source has a flat pale sky: dot size is how far a pixel is from the sky colour,
			// so the person carries the dots and the sky drops away. Colour blends the real pixel
			// with the grove palette at its brightness.
			var sky = [d[4 * 2], d[4 * 2 + 1], d[4 * 2 + 2]];
			for (var i = 0; i < N * N; i++) {
				var R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2];
				var l = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
				var diff = Math.hypot(R - sky[0], G - sky[1], B - sky[2]) / 160;
				lum[i] = Math.min(1, Math.pow(diff, 0.8));
				var p = PAL[Math.min(4, 1 + Math.round(l * 3))], lift = 0.35 + 0.65 * l;
				col[i] = 'rgb(' + ((R * 0.45 + p[0] * 0.55) * (0.6 + lift * 0.6) | 0) + ',' +
					((G * 0.45 + p[1] * 0.55) * (0.6 + lift * 0.6) | 0) + ',' +
					((B * 0.45 + p[2] * 0.55) * (0.6 + lift * 0.6) | 0) + ')';
			}
			ready = true;
		}

		function resize() {
			var dpr = Math.min(window.devicePixelRatio || 1, 2);
			size = wrap.clientWidth;
			cv.width = cv.height = mask.width = mask.height = Math.round(size * dpr);
			px = cv.width;
		}

		function setLens(e) {
			var r = cv.getBoundingClientRect();
			lens.tx = (e.clientX - r.left) / r.width;
			lens.ty = (e.clientY - r.top) / r.height;
		}
		wrap.addEventListener('pointerenter', function (e) { pointerIn = true; setLens(e); });
		wrap.addEventListener('pointermove', setLens);
		wrap.addEventListener('pointerleave', function () { pointerIn = false; });
		wrap.addEventListener('pointerdown', function (e) { setLens(e); burst = 1; });

		function draw(t) {
			if (!ready) { raf = requestAnimationFrame(draw); return; }
			var time = (t - t0) / 1000;
			// idle: the lens drifts slowly over the face
			if (!pointerIn) {
				lens.tx = 0.5 + Math.cos(time * 0.35) * 0.16;
				lens.ty = 0.38 + Math.sin(time * 0.5) * 0.12;
			}
			lens.tr = pointerIn ? 0.26 : 0.13;
			burst *= 0.965;
			lens.x += (lens.tx - lens.x) * 0.12;
			lens.y += (lens.ty - lens.y) * 0.12;
			lens.r += (lens.tr + burst * 0.9 - lens.r) * 0.1;

			ctx.fillStyle = '#0b0b09';
			ctx.fillRect(0, 0, px, px);

			// dots: size from luminance, shrinking near the lens so the photo can show through
			var c = px / N, lx = lens.x * px, ly = lens.y * px, lr = lens.r * px;
			for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
				var k = j * N + i, x = (i + 0.5) * c, y = (j + 0.5) * c;
				var dd = Math.hypot(x - lx, y - ly) / (lr || 1);
				var near = Math.exp(-dd * dd * 1.6);
				var wave = still ? 0 : 0.06 * Math.sin(time * 1.6 - (i + j) * 0.18);
				var r = c * 0.5 * (0.12 + 0.88 * lum[k] + wave) * (1 - near * 0.9);
				if (r < 0.4) continue;
				ctx.fillStyle = col[k];
				ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
			}

			// photo through a soft round lens
			mctx.globalCompositeOperation = 'source-over';
			mctx.clearRect(0, 0, px, px);
			mctx.drawImage(img, crop.x, crop.y, crop.s, crop.s, 0, 0, px, px);
			mctx.globalCompositeOperation = 'destination-in';
			var g = mctx.createRadialGradient(lx, ly, lr * 0.25, lx, ly, lr * 1.05);
			g.addColorStop(0, 'rgba(0,0,0,1)');
			g.addColorStop(1, 'rgba(0,0,0,0)');
			mctx.fillStyle = g;
			mctx.fillRect(0, 0, px, px);
			ctx.drawImage(mask, 0, 0);

			if (running && !still) raf = requestAnimationFrame(draw);
		}

		img.onload = function () { sample(); if (running) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); } };
		window.addEventListener('resize', function () { if (running) resize(); });

		api.start = function () { if (running) return; running = true; resize(); raf = requestAnimationFrame(draw); };
		api.stop = function () { running = false; cancelAnimationFrame(raf); };
		return api;
	})();

	show(new URLSearchParams(location.search).get('v'));
})();
