{
const $ = (s) => document.querySelector(s);
const make = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text ?? "" }, props);
const root = document.documentElement;

/* ---------- Skins ---------- */
const SKINS = ["phosphor", "dos", "paper"];
let colors = {};
const readColors = () => {
  const s = getComputedStyle(root);
  colors = { r: s.getPropertyValue("--hot"), g: s.getPropertyValue("--ink"), b: s.getPropertyValue("--dim") };
};
let redraw = () => {};
const setSkin = (name) => {
  root.dataset.skin = name;
  try { localStorage.setItem("skin", name); } catch {}
  const b = $("#skin");
  if (b) { b.replaceChildren("Theme", make("span", ": " + name)); b.setAttribute("aria-label", "Change theme, now " + name); }
  readColors();
  redraw();
};
$("#skin")?.addEventListener("click", () => setSkin(SKINS[(SKINS.indexOf(root.dataset.skin) + 1) % SKINS.length]));

/* ---------- Links ---------- */
const list = $("#links");
if (list) for (const [name, url] of Object.entries(LINKS)) if (url) {
  const li = make("li");
  li.append(make("a", name, { href: url, target: "_blank", rel: "noopener" }));
  list.append(li);
}

/* ---------- Text-mode car: draw shapes small, then print each pixel as a character ---------- */
const canvas = $("#car");
let speed = 1;
if (canvas) {
  const out = canvas.getContext("2d");
  const small = document.createElement("canvas");
  const c = small.getContext("2d", { willReadFrequently: true });
  const RAMP = " .:-=+*oxO#%@";
  const FS = 15, CH = 10;
  let CW = 6, W = 0, H = 0, cols = 0, rows = 0, dist = 0;
  const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let running = !still, visible = true, last = 0;
  // red = accent colour, green = ink, blue = dim
  const path = (color, d) => { c.fillStyle = color; c.fill(new Path2D(d)); };

  const wheel = (x) => {
    c.fillStyle = "#000"; c.beginPath(); c.arc(x, 82, 23, 0, 7); c.fill();
    c.strokeStyle = "rgb(0,120,0)"; c.lineWidth = 7; c.beginPath(); c.arc(x, 83, 15, 0, 7); c.stroke();
    c.strokeStyle = "rgb(0,255,0)"; c.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a = dist / 18 + i * 1.2566;
      c.beginPath(); c.moveTo(x, 83); c.lineTo(x + Math.cos(a) * 10, 83 + Math.sin(a) * 10); c.stroke();
    }
  };
  const car = () => {
    const g = c.createLinearGradient(402, 0, 640, 0);
    g.addColorStop(0, "rgba(190,0,0,.8)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.fill(new Path2D("M402 52L640 34V100H520L402 62Z"));
    path("rgb(0,165,0)", "M10 74L12 50Q40 42 92 41L142 16Q172 7 216 10L262 39L385 44Q401 46 403 56V78L392 85H20Z");
    path("rgb(0,90,0)", "M10 70H403V78L392 85H20Z");
    path("#000", "M122 38L149 21Q178 15 211 17L242 39Z");
    path("rgb(0,165,0)", "M176 14H183V40H176Z");
    c.strokeStyle = "rgb(0,255,0)"; c.lineWidth = 3;
    c.stroke(new Path2D("M12 50Q40 42 92 41L142 16Q172 7 216 10L262 39L385 44"));
    c.lineWidth = 2; c.strokeStyle = "#000";
    c.stroke(new Path2D("M176 41V80M262 41L258 80M195 52H208"));
    path("rgb(255,0,0)", "M390 48H404V62H390Z"); path("rgb(255,0,0)", "M9 50H20V63H9Z");
    wheel(86); wheel(326);
  };
  const scene = () => {
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#000"; c.fillRect(0, 0, cols, rows);
    c.setTransform(1 / CW, 0, 0, 1 / CH, 0, 0);
    const ground = H - 74, s = Math.min(W * (W < 700 ? 0.82 : 0.58), 800) / 420;
    const x0 = W < 700 ? W * 0.03 : W * 0.24;
    // hills
    for (const [k, h, col] of [[0.06, 120, "rgb(0,0,52)"], [0.16, 66, "rgb(0,0,88)"]]) {
      c.fillStyle = col; c.beginPath(); c.moveTo(0, ground);
      for (let x = 0; x <= W + 12; x += 12) {
        const u = (x + dist * k) / 150;
        c.lineTo(x, ground - h * (0.62 + 0.24 * Math.sin(u) + 0.14 * Math.sin(u * 2.7 + h)));
      }
      c.lineTo(W + 12, ground); c.fill();
    }
    // telephone poles
    c.fillStyle = "rgb(0,0,150)";
    const gap = 380;
    for (let x = W + 60 - ((dist * 0.6) % gap); x > -60; x -= gap) {
      c.fillRect(x, ground - 150, 7, 150); c.fillRect(x - 24, ground - 138, 55, 9);
    }
    // road
    c.fillStyle = "rgb(0,0,190)"; c.fillRect(0, ground, W, 9);
    c.fillStyle = "rgb(210,0,0)";
    for (let x = W + 80 - (dist % 130); x > -80; x -= 130) c.fillRect(x, ground + 32, 66, 9);
    c.translate(x0, ground - 100 * s + 1); c.scale(s, s); car();
  };
  const print = () => {
    scene();
    const px = c.getImageData(0, 0, cols, rows).data;
    out.clearRect(0, 0, W, H);
    out.font = FS + "px VT323, monospace"; out.textBaseline = "top";
    for (const [k, ch] of [["b", 2], ["g", 1], ["r", 0]]) {
      out.fillStyle = colors[k];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const i = (y * cols + x) * 4, v = px[i + ch];
        if (v < 20 || v < px[i + (ch + 1) % 3] || v < px[i + (ch + 2) % 3]) continue;
        out.fillText(RAMP[Math.min(RAMP.length - 1, Math.floor((v / 256) * RAMP.length))], x * CW, y * CH);
      }
    }
  };
  const size = () => {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    W = r.width; H = r.height; canvas.width = W * d; canvas.height = H * d;
    out.setTransform(d, 0, 0, d, 0, 0);
    cols = small.width = Math.ceil(W / CW); rows = small.height = Math.ceil(H / CH);
    print();
  };
  redraw = () => W && print();
  const tick = (t) => {
    if (W && running && visible && t - last > 80) { dist += 9 * speed; last = t; print(); }
    requestAnimationFrame(tick);
  };
  const motion = $("#motion");
  const label = () => { motion.textContent = running ? "Stop the car" : "Drive the car"; };
  motion.addEventListener("click", () => { running = !running; label(); });
  window.driveCar = (n) => { running = n > 0; speed = n || 1; label(); };
  readColors(); label();
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; }); io.observe(canvas);
  document.fonts?.load(FS + "px VT323").then(() => redraw()).catch(() => {});
  requestAnimationFrame(tick);
}

/* ---------- Terminal ---------- */
const term = $("#term");
if (term) {
  const input = $("#cmd"), form = $("#prompt"), log = $("#log");
  const PAGES = { resume: "resume.html", "car-restoration": "car-restoration.html", trading: "TradingWithGuillermo.html" };
  const TEXT = {
    about: "Guillermo Ramirez. Senior DevOps Engineer, working in the field since 2018.\nI really enjoy surfing the internet, and the terminal is my hobby as much as my job.",
    "car-restoration": "1976 Ford Maverick, V8 289. Restoring it and documenting the whole process.\nType: open car-restoration",
    trading: "I trade futures on NinjaTrader and document my trades.\nType: open trading",
    fishtank: "Just getting started: a fish tank, some plants and other bits of nature.",
    max: "Max is my dog. I take a lot of photos of him.",
    goals: "Keep growing my tech stack. Not only for work, it is my hobby.",
    resume: "Senior DevOps Engineer. AWS, Azure, GCP and OCI.\nType: open resume",
  };
  const say = (text, cls = "") => log.append(make("pre", text, { className: cls }));
  const key = (a) => (a || "").toLowerCase().replace(/^\.?\//, "").replace(/\.(txt|html|md)$|\/$/g, "").replace("tradingwithguillermo", "trading").replace(/^maverick$/, "car-restoration");
  const CMDS = {
    help: () => say("ls            what is here\ncat <name>    read about it\nopen <name>   go to its page\nskills        my tools\ncerts         certifications\ntheme <name>  change colors\ndrive, stop   control the car\nclear         clean screen"),
    ls: () => say(Object.keys(TEXT).join("   ")),
    whoami: () => say(TEXT.about),
    cat: (a) => say(TEXT[key(a)] ?? `No file named "${a || ""}". Type ls to see the names.`),
    open: (a) => PAGES[key(a)] ? (say("Opening " + key(a)), location.assign(PAGES[key(a)])) : say(`"${a || ""}" has no page. Try resume, car-restoration or trading.`),
    skills: () => say("cloud           AWS, Azure, GCP, OCI\ncontainers      Kubernetes (EKS, GKE, AKS), Helm\ninfrastructure  Terraform\nci/cd           GitHub Actions, Jenkins, TeamCity, Octopus, Azure DevOps\nobservability   CloudWatch, Grafana, Loki, ELK\nscripting       Python, Bash, PowerShell\ndata and ai     BigQuery, Looker, FastAPI, Gemini"),
    certs: () => say("CCNA\nCisco Cybersecurity\nCisco NDG Linux\nJuniper JNCIA-SEC\nAWS certifications\nOCI certification\nLinks to each one: open resume"),
    theme: (a) => SKINS.includes(a) ? (setSkin(a), say("Theme set to " + a)) : say("Choose one: " + SKINS.join(", ")),
    drive: () => { driveCar(3); say("V8 289, full throttle. Scroll up to watch, or type stop."); },
    stop: () => { driveCar(0); say("Parked."); },
    sudo: () => say("Nice try, friend."),
    clear: () => log.replaceChildren(),
  };
  CMDS.cd = CMDS.open;
  const past = []; let at = 0;
  const run = (line) => {
    line = line.trim(); if (!line) return;
    past.push(line); at = past.length;
    say("$ " + line, "cmd");
    const [name, arg] = line.split(/\s+/);
    const cmd = name.toLowerCase();
    Object.hasOwn(CMDS, cmd) ? CMDS[cmd](arg) : say(`${name}: command not found. Type help.`);
    term.scrollTop = term.scrollHeight;
  };
  form.addEventListener("submit", (e) => { e.preventDefault(); run(input.value); input.value = ""; });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    at = Math.max(0, Math.min(past.length, at + (e.key === "ArrowUp" ? -1 : 1)));
    input.value = past[at] ?? "";
  });
  term.addEventListener("click", () => { if (!String(getSelection())) input.focus({ preventScroll: true }); });
  $("#keys").addEventListener("click", (e) => { if (e.target.dataset.run) run(e.target.dataset.run); });
}

/* ---------- Car gallery ---------- */
const gallery = $("#gallery");
if (gallery) {
  const box = $("#viewer"), big = $("#viewer img");
  let now = 0, failed = 0;
  const all = () => [...gallery.querySelectorAll("img")];
  const show = (n) => { const a = all(); now = (n + a.length) % a.length; big.src = a[now].src; big.alt = a[now].alt; };
  for (let i = 1; i <= PHOTOS.total; i++) {
    const b = make("button", "", { type: "button" });
    const img = make("img", "", { alt: `Ford Maverick restoration, photo ${i}`, loading: "lazy" });
    img.onerror = () => { b.remove(); if (++failed === PHOTOS.total) $("#nophotos").hidden = false; };
    b.addEventListener("click", () => { show(all().indexOf(img)); box.showModal(); });
    img.src = PHOTOS.path + i + PHOTOS.ext;
    b.append(img); gallery.append(b);
  }
  $("#prev").addEventListener("click", () => show(now - 1));
  $("#next").addEventListener("click", () => show(now + 1));
  $("#shut").addEventListener("click", () => box.close());
  box.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") show(now - 1); if (e.key === "ArrowRight") show(now + 1); });
}

/* ---------- Trades ---------- */
const trades = $("#trades");
if (trades && TRADES.length) {
  $("#notrades").hidden = true; $("#journal").hidden = false;
  const usd = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
  const wins = TRADES.filter((t) => t.result > 0).length;
  for (const [k, v] of [["Trades", TRADES.length], ["Winning trades", Math.round((100 * wins) / TRADES.length) + "%"], ["Total result", usd(TRADES.reduce((a, t) => a + t.result, 0))]]) {
    const p = make("p", k + " "); p.append(make("b", String(v))); $("#sum").append(p);
  }
  for (const t of [...TRADES].sort((a, b) => b.date.localeCompare(a.date))) {
    const tr = make("tr");
    for (const v of [t.date, t.market, t.side, usd(t.result), t.note]) tr.append(make("td", v));
    const td = make("td"); if (t.video) td.append(make("a", "Watch", { href: t.video })); tr.append(td);
    trades.append(tr);
  }
}

setSkin(SKINS.includes(root.dataset.skin) ? root.dataset.skin : "phosphor");
}
