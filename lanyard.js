// Draggable 3D lanyard: Three.js for rendering, a small verlet rope for the physics.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const CONFIGS = {
    indomatsumoto: {
        band: '--color-red', bandInk: '--color-light', frame: '--color-sky', back: '--color-sky', backInk: '--color-night',
        bandText: 'PT. INDOMATSUMOTO PRESS & DIES  ·  FULLSTACK ENGINEER  ·  ',
        front: { top: '--color-red', title: 'Indomatsumoto', sub: 'PRESS & DIES', fit: 'contain', bg: '--color-light', zoom: 1.3 },
        back: { photo: 'public/profile.png', title: 'Josef Marcelino', sub: 'FULLSTACK ENGINEER' },
    },
    company: {
        band: '--color-blue', bandInk: '--color-light', frame: '--color-blue', back: '--color-blue', backInk: '--color-light',
        bandText: 'PT. INTI UTAMA SOLUSINDO  ·  BACKEND ENGINEER  ·  ',
        front: { top: '--color-blue', title: 'Inti Utama Solusindo', sub: 'PHAROS GROUP', fit: 'contain', bg: '--color-light' },
        back: { photo: 'public/profile.png', title: 'Josef Marcelino', sub: 'BACKEND ENGINEER' },
    },
};
document.querySelectorAll('[data-lanyard]').forEach(holder => {
    const config = CONFIGS[holder.dataset.lanyard];
    if (!config) return;
    const hint = holder.querySelector('.lanyard-hint');
    if (location.protocol === 'file:') { // browsers block WebGL textures and modules on file:// pages
        if (hint) hint.textContent = 'Open with start-preview.bat to see the 3D lanyard';
        return;
    }
    init(holder, config).catch(error => { // on any failure the plain image stays
        console.warn('Lanyard failed to load:', error);
        if (hint) hint.textContent = '';
    });
});

async function init(holder, config) {
    const css = getComputedStyle(document.documentElement);
    const swatch = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const token = name => { // resolve a CSS token (oklch etc.) to an sRGB colour string
        swatch.clearRect(0, 0, 1, 1);
        swatch.fillStyle = css.getPropertyValue(name).trim();
        swatch.fillRect(0, 0, 1, 1);
        const [r, g, b] = swatch.getImageData(0, 0, 1, 1).data;
        return `rgb(${r}, ${g}, ${b})`;
    };
    const night = token('--color-night'), ink = token('--color-ink');
    const bandColor = token(config.band), bandInk = token(config.bandInk), frame = token(config.frame);
    const backColor = token(config.back), backInk = token(config.backInk), topColor = token(config.front.top), faceColor = token(config.front.bg), paper = token('--color-paper'), accent = token('--color-accent');

    await Promise.all([
        document.fonts.load('700 64px "Cormorant Garamond"'),
        document.fonts.load('800 28px "Nunito Sans"'),
    ]);
    const photo = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = holder.querySelector('img').src;
    });

    let backPhoto = null;
    if (config.back.photo) {
        backPhoto = await new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = reject;
            image.src = config.back.photo;
        });
    }

    // ---- textures ----
    const W = 1.6, H = 2.3;
    const roundRect = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
    function cardTexture(front) {
        const cv = document.createElement('canvas');
        cv.width = 640; cv.height = 920;
        const c = cv.getContext('2d');
        roundRect(c, 0, 0, 640, 920, 48); c.clip();
        c.fillStyle = front ? faceColor : backColor; c.fillRect(0, 0, 640, 920);
        c.textAlign = 'center';
        if (front) {
            c.fillStyle = topColor; c.fillRect(0, 0, 640, 18);
            c.strokeStyle = frame; c.lineWidth = 14; roundRect(c, 7, 7, 626, 906, 44); c.stroke();
            c.save();
            roundRect(c, 40, 110, 560, 560, 28); c.clip();
            const cover = config.front.fit === 'cover';
            if (!cover) { c.fillStyle = faceColor; c.fillRect(40, 110, 560, 560); }
            const pick = cover ? Math.max : Math.min;
            const s = pick(560 / photo.width, 560 / photo.height) * (config.front.zoom || 1);
            c.drawImage(photo, 320 - photo.width * s / 2, 390 - photo.height * s / 2 + (cover ? 40 : 0), photo.width * s, photo.height * s);
            c.restore();
            c.fillStyle = ink;
            c.font = '700 56px "Cormorant Garamond", serif'; c.fillText(config.front.title, 320, 762);
            c.font = '800 28px "Nunito Sans", sans-serif'; c.fillText(config.front.sub, 320, 818);
            c.fillStyle = accent; c.fillRect(280, 850, 80, 6);
        } else {
            c.fillStyle = backInk;
            if (backPhoto) { // small round profile photo + name
                c.save();
                c.beginPath(); c.arc(320, 330, 180, 0, Math.PI * 2); c.clip();
                const k = Math.max(360 / backPhoto.width, 360 / backPhoto.height);
                c.drawImage(backPhoto, 320 - backPhoto.width * k / 2, 150, backPhoto.width * k, backPhoto.height * k);
                c.restore();
                c.strokeStyle = backInk; c.lineWidth = 10; c.beginPath(); c.arc(320, 330, 185, 0, Math.PI * 2); c.stroke();
                c.font = '700 70px "Cormorant Garamond", serif'; c.fillText(config.back.title, 320, 640);
                c.font = '800 28px "Nunito Sans", sans-serif'; c.fillText(config.back.sub, 320, 700);
                c.fillStyle = accent; c.fillRect(280, 740, 80, 6);
            } else {
                c.font = '700 120px "Cormorant Garamond", serif'; c.fillText(config.back.title, 320, 470);
                c.font = '800 28px "Nunito Sans", sans-serif'; c.fillText(config.back.sub, 320, 530);
            }
        }
        const t = new THREE.CanvasTexture(cv);
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        return t;
    }
    const bandCanvas = document.createElement('canvas');
    bandCanvas.width = 1024; bandCanvas.height = 96;
    {
        const c = bandCanvas.getContext('2d');
        c.fillStyle = bandColor; c.fillRect(0, 0, 1024, 96);
        c.fillStyle = bandInk; c.font = '800 44px "Nunito Sans", sans-serif'; c.textBaseline = 'middle';
        c.fillText(config.bandText, 8, 50);
    }
    const bandTex = new THREE.CanvasTexture(bandCanvas);
    bandTex.colorSpace = THREE.SRGBColorSpace; bandTex.wrapS = THREE.RepeatWrapping; bandTex.repeat.set(config.bandText.length > 40 ? 1.6 : 2.4, 1);

    // ---- scene ----
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.z = 13.06; // shows 7 world units of height

    const mat = map => new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5, toneMapped: false });
    const card = new THREE.Group();
    const front = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat(cardTexture(true)));
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat(cardTexture(false)));
    front.position.z = 0.012; back.position.z = -0.012; back.rotation.y = Math.PI;
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(night) }));
    clip.position.set(0, H / 2 + 0.02, 0);
    card.add(front, back, clip);
    scene.add(card);

    const SAMPLES = 40, BAND_W = 0.15;
    function makeBand(z) { // one ribbon; its vertices are rewritten every frame
        const geo = new THREE.BufferGeometry();
        const pos = new Float32Array((SAMPLES + 1) * 2 * 3), uv = new Float32Array((SAMPLES + 1) * 2 * 2), idx = [];
        for (let i = 0; i <= SAMPLES; i++) {
            uv.set([i / SAMPLES, 0, i / SAMPLES, 1], i * 4);
            if (i < SAMPLES) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        }
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        geo.setIndex(idx);
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: bandTex, side: THREE.DoubleSide, toneMapped: false }));
        mesh.frustumCulled = false;
        scene.add(mesh);
        return { geo, pos, z };
    }
    const bands = [makeBand(-0.01), makeBand(-0.012)]; // a lanyard has two strands that meet at the clip

    holder.querySelector('img').hidden = true;
    renderer.domElement.setAttribute('aria-label', 'Draggable lanyard with an ID card. Pull it and let go.');
    renderer.domElement.setAttribute('role', 'img');
    holder.append(renderer.domElement);

    // ---- physics (units: world; y up) ----
    // Two strands hang from two anchors and meet at A (the clip). B is the bottom of the card.
    const SEG = 6, ANCHORS = [{ x: -0.55, y: 3.7 }, { x: 0.55, y: 3.7 }], JOIN = { x: 0, y: 0.7 }, SLACK = 1.12;
    const pts = [], edges = [], strands = [];
    const place = () => { // start positions
        let n = 0;
        ANCHORS.forEach(a => {
            for (let i = 0; i < SEG; i++) {
                const t = i / SEG, p = pts[n++];
                p.x = p.px = a.x + (JOIN.x - a.x) * t; p.y = p.py = a.y + (JOIN.y - a.y) * t;
            }
        });
        pts[n].x = pts[n].px = JOIN.x; pts[n].y = pts[n].py = JOIN.y;
        pts[n + 1].x = pts[n + 1].px = JOIN.x + 0.0001; pts[n + 1].y = pts[n + 1].py = JOIN.y - H;
    };
    for (let i = 0; i < ANCHORS.length * SEG + 2; i++) pts.push({ x: 0, y: 0, px: 0, py: 0, fixed: i % SEG === 0 && i < ANCHORS.length * SEG });
    const A = pts[ANCHORS.length * SEG], B = pts[ANCHORS.length * SEG + 1];
    place();
    ANCHORS.forEach((_, s) => {
        const ids = Array.from({ length: SEG }, (_, i) => s * SEG + i).concat(ANCHORS.length * SEG);
        strands.push(ids.map(id => pts[id]));
        for (let i = 0; i < ids.length - 1; i++) {
            const a = pts[ids[i]], b = pts[ids[i + 1]];
            edges.push([a, b, Math.hypot(b.x - a.x, b.y - a.y) * SLACK]);
        }
    });
    edges.push([A, B, H]);
    let halfW = 2.2, grab = null, target = { x: 0, y: 0 }, spin = 0;

    function reset() { place(); grab = null; spin = 0; }

    function step() {
        const g = -0.0085, damp = 0.988;
        const lim = v => Math.max(-0.3, Math.min(0.3, v)); // speed limit keeps a hard flick stable
        pts.forEach(p => {
            if (p.fixed) return;
            const vx = lim((p.x - p.px) * damp), vy = lim((p.y - p.py) * damp);
            p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + g;
        });
        for (let it = 0; it < 18; it++) {
            ANCHORS.forEach((a, s) => { pts[s * SEG].x = a.x; pts[s * SEG].y = a.y; });
            for (const [a, b, len] of edges) {
                const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6;
                if (d <= len && a !== A) continue; // rope strands may go slack, the card rod may not
                const diff = (d - len) / d;
                const wa = a.fixed ? 0 : (b.fixed ? 1 : 0.5), wb = b.fixed ? 0 : (a.fixed ? 1 : 0.5);
                a.x += dx * diff * wa; a.y += dy * diff * wa;
                b.x -= dx * diff * wb; b.y -= dy * diff * wb;
            }
            if (grab) { // pull the grabbed spot of the card towards the pointer
                const gx = A.x + (B.x - A.x) * grab, gy = A.y + (B.y - A.y) * grab;
                const ex = (target.x - gx) * 0.12, ey = (target.y - gy) * 0.12;
                A.x += ex * (1 - grab); A.y += ey * (1 - grab); B.x += ex * grab; B.y += ey * grab;
            }
        }
        if (pts.some(p => !Number.isFinite(p.x + p.y))) reset();
        [A, B].forEach(p => { const m = halfW - 0.9; if (Math.abs(p.x) > m) p.x = Math.sign(p.x) * m; });
    }

    function render() {
        const dx = B.x - A.x, dy = B.y - A.y;
        card.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, 0);
        card.rotation.z = Math.atan2(dx, -dy);
        const vx = ((A.x + B.x) - (A.px + B.px)) / 2; // sideways speed gives the card a 3D twist
        spin += ((-vx * 14) - card.rotation.y) * 0.08;
        card.rotation.y += spin * 0.5; spin *= 0.9;
        card.rotation.y = Math.max(-1.1, Math.min(1.1, card.rotation.y)) * 0.995;

        bands.forEach((band, s) => {
            const curve = new THREE.CatmullRomCurve3(strands[s].map(p => new THREE.Vector3(p.x, p.y, band.z)));
            const sample = curve.getPoints(SAMPLES);
            sample.forEach((p, i) => {
                const n = sample[Math.min(i + 1, SAMPLES)].clone().sub(sample[Math.max(i - 1, 0)]).normalize();
                const nx = -n.y * BAND_W / 2, ny = n.x * BAND_W / 2;
                band.pos.set([p.x + nx, p.y + ny, p.z, p.x - nx, p.y - ny, p.z], i * 6);
            });
            band.geo.attributes.position.needsUpdate = true;
        });
        renderer.render(scene, camera);
    }

    // ---- size, visibility, pointer ----
    function resize() {
        const w = holder.clientWidth, h = holder.clientHeight;
        if (!w || !h) return; // hidden (for example inside a collapsed section)
        renderer.setSize(w, h, false);
        camera.aspect = w / h; camera.updateProjectionMatrix();
        halfW = 3.5 * camera.aspect;
    }
    new ResizeObserver(resize).observe(holder); resize();

    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    function toWorld(event) {
        const r = renderer.domElement.getBoundingClientRect();
        ndc.set(((event.clientX - r.left) / r.width) * 2 - 1, -((event.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const hit = new THREE.Vector3();
        ray.ray.intersectPlane(plane, hit);
        return hit;
    }
    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', event => {
        ray.setFromCamera((ndc.set(((event.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth) * 2 - 1,
            -((event.clientY - canvas.getBoundingClientRect().top) / canvas.clientHeight) * 2 + 1), ndc), camera);
        const hit = ray.intersectObjects([front, back])[0];
        if (!hit) return;
        const local = card.worldToLocal(hit.point.clone());
        grab = Math.max(0.05, Math.min(0.95, (H / 2 - local.y) / H));
        const w = toWorld(event); target.x = w.x; target.y = w.y;
        canvas.setPointerCapture(event.pointerId);
        canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', event => {
        if (grab) { const w = toWorld(event); target.x = w.x; target.y = w.y; return; }
        ray.setFromCamera((ndc.set(((event.clientX - canvas.getBoundingClientRect().left) / canvas.clientWidth) * 2 - 1,
            -((event.clientY - canvas.getBoundingClientRect().top) / canvas.clientHeight) * 2 + 1), ndc), camera);
        canvas.style.cursor = ray.intersectObjects([front, back]).length ? 'grab' : 'default';
    });
    const release = () => { grab = null; canvas.style.cursor = 'default'; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    // give it a small nudge so visitors notice it moves
    A.px -= 0.03; B.px -= 0.03;

    let visible = true;
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(holder);
    (function loop() {
        requestAnimationFrame(loop);
        if (!visible) return;
        step(); render();
    })();
}
