const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Loading screen: the seven elements fill left to right, then fade out.
const loader = document.getElementById('loader');
(function runLoader() {
    let seen = false;
    try { seen = sessionStorage.getItem('loaderSeen'); } catch (e) {}
    if (reduceMotion || seen || location.hash) { loader.remove(); return; }

    const scene = document.getElementById('scene-image');
    const start = performance.now();
    const DURATION = 2200;
    let finished = false;
    function finish() {
        if (finished) return;
        finished = true;
        loader.classList.add('is-done');
        try { sessionStorage.setItem('loaderSeen', '1'); } catch (e) {}
        setTimeout(() => loader.remove(), 700);
    }
    function step(now) {
        if (finished) return;
        const time = Math.min((now - start) / DURATION, 1);
        const progress = scene.complete ? time : Math.min(time, 0.85);
        loader.style.setProperty('--progress', progress);
        if (progress === 1) finish(); else requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    loader.addEventListener('click', finish);
    setTimeout(finish, 6000); // never trap the visitor on a slow connection
})();

// Smooth scrolling (Lenis). Without it the page falls back to native scrolling.
const lenis = (!reduceMotion && window.Lenis) ? new Lenis({ lerp: 0.09 }) : null;
if (lenis) {
    const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
}
document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
        const target = document.querySelector(link.getAttribute('href'));
        if (!target) return;
        event.preventDefault();
        if (lenis) glideTo(pageTop(target));
        else target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    });
});

function pageTop(element) { return element.getBoundingClientRect().top + window.scrollY; }

// Eased glide to a page position; longer trips take a little more time.
function glideTo(y) {
    clearTimeout(settleTimer);
    const screens = Math.abs(y - window.scrollY) / window.innerHeight;
    lenis.scrollTo(y, {
        duration: Math.min(0.9 + screens * 0.15, 1.8),
        easing: t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
    });
}

// Elastic sections: scrolling is free inside a section. When it stops between two sections,
// a small push springs back and a bigger one carries on to the next section's default view.
let settleTimer = 0;
(function setupElasticSections() {
    if (!lenis) return;
    const PUSH = 60; // px past an edge needed to change section
    const sections = [...document.querySelectorAll('.hero, .section, .contact')];

    function settle(direction) {
        if (lenis.isStopped || !direction) return;
        const y = lenis.targetScroll;
        const tops = sections.map(pageTop);
        const next = tops.findIndex(top => top > y + 1);
        if (next < 1) return;
        const nextTop = tops[next];
        // Last resting position of the current section: its end, or its top if it fits on screen.
        const currentEnd = Math.max(tops[next - 1], nextTop - window.innerHeight);
        if (y <= currentEnd + 1) return;
        const goNext = direction > 0 ? y - currentEnd > PUSH : nextTop - y < PUSH;
        lenis.scrollTo(goNext ? nextTop : currentEnd, { duration: 0.9, easing: t => 1 - (1 - t) ** 4 });
    }
    function settleSoon(direction, delay) {
        clearTimeout(settleTimer);
        settleTimer = setTimeout(() => settle(direction), delay);
    }

    window.addEventListener('wheel', event => {
        if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        settleSoon(Math.sign(event.deltaY), 140);
    }, { passive: true });

    // Touch: wait until the finger is up and the momentum has run out.
    let touchFrom = null, touching = false;
    const settleTouch = () => settleSoon(Math.sign(window.scrollY - touchFrom), 160);
    window.addEventListener('touchstart', () => {
        clearTimeout(settleTimer);
        touching = true;
        touchFrom = window.scrollY;
    }, { passive: true });
    const touchDone = event => {
        if (event.touches.length) return;
        touching = false;
        settleTouch();
    };
    window.addEventListener('touchend', touchDone, { passive: true });
    window.addEventListener('touchcancel', touchDone, { passive: true });
    window.addEventListener('scroll', () => {
        if (touchFrom === null || touching || lenis.isScrolling === 'smooth') return;
        settleTouch();
    }, { passive: true });
    window.addEventListener('wheel', () => { touchFrom = null; }, { passive: true });
    window.addEventListener('keydown', () => { touchFrom = null; clearTimeout(settleTimer); });
})();

// Navbar: open and transparent at the very top, floating pill once scrolled.
(function setupNavbar() {
    const navbar = document.querySelector('.navbar');
    const update = () => navbar.classList.toggle('is-top', window.scrollY < 8);
    window.addEventListener('scroll', update, { passive: true });
    update();
})();

// Animated scene: parallax, drifting motes and glints on the water.
(function animateScene() {
    if (reduceMotion) return;
    const scene = document.querySelector('.scene');
    const canvas = document.getElementById('motes');
    const ctx = canvas.getContext('2d');
    const W = canvas.width = 1100, H = canvas.height = 619;
    const styles = getComputedStyle(document.documentElement);
    const light = styles.getPropertyValue('--color-light').trim();
    const gold = styles.getPropertyValue('--color-accent').trim();
    const rand = (min, max) => min + Math.random() * (max - min);
    const motes = Array.from({ length: 45 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(1, 3), vx: rand(8, 26), phase: rand(0, 6.3) }));
    // Glints sit on the river, to the right of the city (image coordinates).
    const glints = Array.from({ length: 40 }, () => ({ x: rand(850, 1080), y: rand(260, 370), phase: rand(0, 6.3) }))
        .concat(Array.from({ length: 30 }, () => ({ x: rand(380, 760), y: rand(320, 410), phase: rand(0, 6.3) })));

    let visible = true, last = 0;
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas.closest('.hero'));

    function frame(now) {
        requestAnimationFrame(frame);
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        if (!visible) return;
        scene.style.transform = `translateY(${window.scrollY * 0.3}px)`;
        ctx.clearRect(0, 0, W, H);
        const t = now / 1000;
        ctx.fillStyle = light;
        glints.forEach(g => {
            ctx.globalAlpha = Math.max(0, Math.sin(t * 2.2 + g.phase)) ** 6;
            ctx.fillRect(g.x, g.y, 6, 1.5);
        });
        ctx.fillStyle = gold;
        motes.forEach(m => {
            m.x = (m.x + m.vx * dt) % W;
            m.y = (m.y - m.vx * 0.3 * dt + H) % H;
            ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t + m.phase));
            ctx.beginPath();
            ctx.arc(m.x, m.y + Math.sin(t + m.phase) * 6, m.r, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    requestAnimationFrame(frame);
})();

// Background music: official uploads, played through the YouTube player. Nothing plays until the visitor presses play.
// Paste each track's 11-character YouTube video ID here (the part after "v=" in the link).
const MUSIC_TRACKS = [
    { title: 'Say My Name', id: '-ePbSQjKrEE' },
    { title: 'Another Day in Mondstadt', id: 'O_9_rI8Jyhg' },
].filter(track => track.id);

(function setupMusic() {
    const dock = document.getElementById('music');
    if (!MUSIC_TRACKS.length) return; // nothing configured: the dock stays hidden
    dock.hidden = false;

    const $ = id => document.getElementById(id);
    const playBtn = $('m-play'), seek = $('m-seek');
    let player = null, ready = false, current = 0, wantPlay = false, failures = 0, seeking = false, timer = null;

    const fmt = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
    function showTrack() { $('m-title').textContent = MUSIC_TRACKS[current].title; }
    function showPlaying(on) {
        playBtn.setAttribute('aria-pressed', on);
        playBtn.setAttribute('aria-label', on ? 'Pause music' : 'Play music');
    }
    function tick() {
        if (!ready || seeking) return;
        const duration = player.getDuration() || 0;
        seek.max = Math.max(1, Math.floor(duration));
        seek.value = Math.floor(player.getCurrentTime() || 0);
        $('m-cur').textContent = fmt(player.getCurrentTime() || 0);
        $('m-dur').textContent = fmt(duration);
    }

    function loadApi() {
        if (document.getElementById('yt-api')) return;
        window.onYouTubeIframeAPIReady = () => {
            player = new YT.Player('yt-player', {
                height: '200', width: '200',
                playerVars: { playsinline: 1, controls: 0, rel: 0 },
                events: {
                    onReady: () => { ready = true; player.setVolume(35); if (wantPlay) startTrack(); },
                    onStateChange: event => {
                        if (event.data === YT.PlayerState.ENDED) go(1);
                        if (event.data === YT.PlayerState.PLAYING) { failures = 0; showPlaying(true); tick(); }
                        if (event.data === YT.PlayerState.PAUSED) showPlaying(false);
                    },
                    onError: () => { // video removed or embedding blocked: try the next one
                        if (++failures >= MUSIC_TRACKS.length) { wantPlay = false; showPlaying(false); dock.hidden = true; return; }
                        go(1);
                    },
                },
            });
        };
        const tag = document.createElement('script');
        tag.id = 'yt-api';
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.append(tag);
        timer = setInterval(tick, 500);
    }

    function startTrack() { player.loadVideoById(MUSIC_TRACKS[current].id); }
    function go(step) {
        current = (current + step + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
        showTrack();
        seek.value = 0; $('m-cur').textContent = '0:00';
        if (wantPlay && ready) startTrack();
    }

    playBtn.addEventListener('click', () => {
        wantPlay = !wantPlay;
        if (wantPlay) {
            loadApi(); // only loaded once someone asks for music
            showPlaying(true);
            if (ready) { player.getPlayerState() === YT.PlayerState.PAUSED ? player.playVideo() : startTrack(); }
        } else {
            if (ready) player.pauseVideo();
            showPlaying(false);
        }
    });
    $('m-prev').addEventListener('click', () => go(-1));
    $('m-next').addEventListener('click', () => go(1));

    seek.addEventListener('input', () => { seeking = true; $('m-cur').textContent = fmt(+seek.value); });
    seek.addEventListener('change', () => { if (ready) player.seekTo(+seek.value, true); seeking = false; });

    showTrack();
})();

// Earlier experience: only the newest job shows first.
(function setupEarlier() {
    const button = document.getElementById('earlier-btn'), panel = document.getElementById('earlier');
    button.addEventListener('click', () => {
        const open = panel.hidden;
        panel.hidden = !open;
        button.setAttribute('aria-expanded', open);
        button.textContent = open ? 'Hide earlier experience' : 'Show earlier experience';
    });
})();

//Project data
const contentData = {
    project: [
        {
            id:1,
            title: "Bot Discord Reminder",
            short_desc: "A Python-based Discord bot designed to automate schedule reminders and improve productivity.",
            desc: "Developed to address the challenge of forgetting university classes and Zoom meetings, this bot leverages Discord’s always-on presence to deliver timely reminders. Built with Python, it ensures users stay organized through customizable alerts and interactive features.",
            source_code: "https://github.com/Marszell/bot_discord_reminder",
            image: "./public/project1.png",
            tech:[
                "Python"
            ],
            key_features:[
                "Create and manage personalized reminders.",
                "User tagging for guaranteed notifications.",
                "View and track all active reminders.",
                "Interactive chat functionality (private or group).",
                "Simple, user-friendly commands for seamless interaction.",
            ],
        },
        {
            id:2,
            title: "E-Commerce",
            short_desc: "A full-stack e-commerce platform inspired by Codashop, built with Next.js and PostgreSQL.",
            desc: "This university project involved creating a feature-rich e-commerce site for game top-ups, complete with an admin dashboard. The platform supports secure transactions, inventory management, and user-friendly navigation, developed using Next.js, PostgreSQL, Prisma, and bcrypt for authentication.",
            source_code: "https://github.com/Marszell/nextadmin",
            image: "./public/dashboard user_2.jpg",
            tech:[
                "Nextjs",
                "Postgresql",
                "Prisma",
                "CSS",
            ],
            key_features:[
                "Secure item purchases and game top-ups.",
                "Advanced search functionality for games and items.",
                "Bcrypt-secured admin access and user data protection.",
                "Admin portal with CRUD operations for games, items, and transactions.",
                "Comprehensive transaction monitoring and reporting.",
            ],
        },
        {
            id:3,
            title: "Admin Dashboard",
            short_desc: "A dynamic admin dashboard built with Next.js, focusing on UI/UX best practices and data visualization.",
            desc: "Developed as part of a Next.js course, this project highlights my ability to create interactive, full-stack dashboards. It includes real-time data tracking, order management, and customer insights, with a polished UI featuring Skeleton loading states.",
            source_code: "https://github.com/Marszell/course-nextjs",
            image: "./public/project3.JPG",
            tech:[
                "Nextjs",
                "Postgresql",
                "CSS",
            ],
            key_features:[
                "Monitor real-time user transactions and orders.",
                "Visualize company growth with interactive charts.",
                "Track customer demographics and engagement metrics.",
                "Responsive design with optimized performance.",
            ],
        },
        {
            id:4,
            title: "Todo List",
            short_desc: "A CRUD-based task management app built with Next.js and PostgreSQL.",
            desc: "Designed to replace ad-hoc note-taking on messaging apps, this tool helps users organize tasks efficiently. It includes secure authentication, editable tasks, and status tracking, showcasing my full-stack development skills.",
            source_code:"https://github.com/Marszell/todo-list",
            image:"./public/todo.JPG",
            tech:[
                "Nextjs",
                "Postgresql",
                "Prisma",
                "CSS",
            ],
            key_features:[
                "Create, edit, and delete tasks with ease.",
                "Mark tasks as complete/incomplete dynamically.",
                "Bcrypt-secured user accounts.",
                "Clean, intuitive interface for seamless usability.",
            ],
        },
        {
            id:6,
            title: "PixelHub",
            short_desc: "A blockchain-based digital art commission platform connecting clients and artists through on-chain escrow payments.",
            desc: "A thesis project that bridges clients and digital artists with a trustless commission workflow. Payments are locked in a Solidity escrow smart contract until work is submitted and approved, delivered artwork is stored permanently on IPFS via Pinata, and users authenticate with their Ethereum wallet instead of a username/password. The platform also includes a gallery feed, likes, and per-order chat between client and artist.",
            source_code: "https://github.com/Marszell/pixelhub-b26",
            image: "./public/project6.jpg",
            tech:[
                "Nextjs",
                "Postgresql",
                "Prisma",
                "Solidity",
                "Ethers.js",
                "NextAuth",
            ],
            key_features:[
                "Wallet-based authentication via Sign-In with Ethereum (SIWE), no username/password.",
                "On-chain escrow smart contracts (EscrowFactory & RemotePayment) automating deposit, work submission, approval, and refund flows.",
                "Automatic deadlines with fallback refund/auto-release if either party goes unresponsive.",
                "Dispute resolution flow handled by a neutral arbiter.",
                "Artwork storage on IPFS via Pinata, ensuring delivered files can't be deleted or altered.",
                "Artist gallery/feed with likes and real-time chat per order.",
            ],
        },
        {
            id:7,
            title: "Daily Management",
            short_desc: "A daily expense tracker and shopping list manager built with a Spring Boot REST API and Next.js frontend.",
            desc: "A full-stack daily utility app for keeping personal spending and shopping needs organized. The Java/Spring Boot backend exposes a REST API backed by PostgreSQL to record money entries and shopping items, while the Next.js frontend presents a spending summary panel alongside a shopping list where each item carries an urgency level and status.",
            source_code: "https://github.com/Marszell/Daily-Management",
            image: "./public/project7.jpg",
            tech:[
                "Java",
                "Nextjs",
                "Postgresql",
            ],
            key_features:[
                "Log daily expenses with price, note, and date.",
                "Spending summary panel to review recorded expenses at a glance.",
                "Shopping list with urgency levels and pending/done status tracking.",
                "REST API backend built with Spring Boot and Spring Data JPA.",
                "PostgreSQL persistence for both expense and shopping data.",
            ],
        },
        {
            id:5,
            title: "PortoV1",
            short_desc: "A responsive portfolio website with parallax effects, created as part of a Dibimbing course assignment.",
            desc: "This project demonstrates foundational frontend skills, combining HTML, CSS, and JavaScript to build a visually engaging portfolio. The parallax scrolling and mobile-friendly design highlight my attention to detail and creativity.",
            source_code:"https://github.com/Marszell/Marszell.github.io",
            image:"./public/PortoV1.JPG",
            tech:[
                "HTML",
                "CSS",
                "Javascript",
            ],
            key_features:[
                "Parallax effects for enhanced visual appeal.",
                "Fully responsive layout for all devices.",
                "Clean, modern design to showcase projects effectively.",
            ],
        },
    ],
    certificates: [
        {
            image:"./public/Sertifikat Dicoding.JPG",
        },
        {
            image:"./public/Sertifikat Dibimbing.JPG",
        },
        {
            image:"./public/Sertifikat Dicoding Java.JPG",
        },
        {
            image:"./public/Achievements Binus Online Learning.jpg",
        }
    ],
    Techstack: [
        {
            title:"HTML",
            image:"./public/icon/html.png",
        },
        {
            title:"CSS",
            image:"./public/icon/css.png",
        },
        {
            title:"Javascript",
            image:"./public/icon/javascript.png",
        },
        {
            title:"Python",
            image:"./public/icon/python.png",
        },
        {
            title:"Nextjs",
            image:"./public/icon/nextjs.png",
        },
        {
            title:"Java",
            image:"./public/icon/java.png",
        },
        {
            title:"Golang",
            image:"./public/icon/golang.png",
        },
        {
            title:"Postgresql",
            image:"./public/icon/postgresql.png",
        },
        {
            title:"SQL",
            image:"./public/icon/sql.png",
        },
        {
            title:"Booststrap",
            image:"./public/icon/bootstrap.png",
        },
        {
            title:"Lua",
            image:"./public/icon/lua.png",
        },
    ],
    Tools: [
        {
            title:"WebStorm",
            image:"./public/icon/webstorm.png",
        },
        {
            title:"DataGrip",
            image:"./public/icon/datagrip.jpg",
        },
        {
            title:"Github",
            image:"./public/icon/github.png",
        },
        {
            title:"Postman API",
            image:"./public/icon/postman.png",
        },
        {
            title:"Figma",
            image:"./public/icon/figma.png",
        },
        {
            title:"VSC",
            image:"./public/icon/vsc.png",
        },
    ],
};

function createProjectHTML(project) {
    return `
        <article class="showproject">
            <div class="project-image">
                <img src="${project.image}" alt="${project.title} screenshot" loading="lazy">
            </div>
            <div class="quest">
                <h3>${project.title}</h3>
                <p>${project.short_desc}</p>
                <a class="btn" href="project-details.html?id=${project.id}">View details</a>
            </div>
        </article>
    `;
}

function createTechStackToolsHTML(item) {
    return `
        <div class="showtech-tools">
            <img src="${item.image}" alt="" loading="lazy">
            <h4>${item.title}</h4>
        </div>
    `;
}

function createCertificateHTML(item) {
    const name = item.image.split('/').pop().replace(/\.\w+$/, '');
    return `
        <button class="certificate-item" aria-label="View ${name}">
            <img src="${item.image}" alt="${name}" class="certificate-image" loading="lazy">
        </button>
    `;
}

// Project preview limit before "See More" is needed
const PROJECT_PREVIEW_COUNT = 6;
let isProjectExpanded = false;

// Function to generate the See More / See Less toggle button
function createToggleButtonHTML(expanded) {
    return `
        <div class="toggle-projects-wrapper">
            <button class="button-cv toggle-projects-btn">
                <span class="front text">${expanded ? 'See Less' : 'See More'}</span>
            </button>
        </div>
    `;
}

// Function to display content based on the selected tab
function displayContent(tab) {
    const container = document.getElementById('showproject-container');
    container.innerHTML = ''; // Clear existing content

    const data = contentData[tab];
    if (tab === 'certificates') {
        data.forEach(item => {
            const itemHTML = createCertificateHTML(item);
            container.insertAdjacentHTML('beforeend', itemHTML);
        });

    } else if (tab === 'Techstack' || tab === 'Tools') {
        data.forEach(item => {
            const itemHTML = createTechStackToolsHTML(item);
            container.insertAdjacentHTML('beforeend', itemHTML);
        });
    } else {
        const visibleProjects = isProjectExpanded ? data : data.slice(0, PROJECT_PREVIEW_COUNT);
        visibleProjects.forEach(item => {
            const itemHTML = createProjectHTML(item);
            container.insertAdjacentHTML('beforeend', itemHTML);
        });

        if (data.length > PROJECT_PREVIEW_COUNT) {
            container.insertAdjacentHTML('beforeend', createToggleButtonHTML(isProjectExpanded));
        }
    }
}

const modal = document.getElementById('modal-wrapper');

function closeModal() {
    modal.classList.remove('is-open');
    if (lenis) lenis.start();
}

// Delegated click handling so it keeps working after the container is re-rendered
document.getElementById('showproject-container').addEventListener('click', (event) => {
    const certificate = event.target.closest('.certificate-item');
    if (certificate) {
        const image = certificate.querySelector('img');
        document.getElementById('modal-image').src = image.src;
        document.getElementById('modal-image').alt = image.alt;
        modal.classList.add('is-open');
        if (lenis) lenis.stop();
        return;
    }

    if (event.target.closest('.toggle-projects-btn')) {
        isProjectExpanded = !isProjectExpanded;
        displayContent('project');
    }
});

// Add event listeners to tabs
document.querySelectorAll('.tab-button').forEach(button => {
    button.addEventListener('click', () => {
        document.querySelectorAll('.tab-button').forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');
        const tab = button.getAttribute('data-tab');
        if (tab === 'project') {
            isProjectExpanded = false;
        }
        displayContent(tab);
    });
});

modal.addEventListener('click', event => {
    if (event.target === modal || event.target.closest('.close')) closeModal();
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeModal();
});

displayContent('project');
