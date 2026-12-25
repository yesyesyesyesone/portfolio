// Everything about the projects that is normal text: the pages, the names under the swords, and the small menu. The texts are in projects.js.
import { PROJECTS } from "./projects.js";

const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; }, $ = (q) => document.querySelector(q);
const link = (text, href) => make("a", { href, target: "_blank", rel: "noopener" }, text), tint = (e, p) => { e.style.setProperty("--color", p.color); return e; }, jump = (p, props, ...inside) => tint(make("a", { href: "#" + p.id, ...props }, ...inside), p);
const SIZES = { "anygpu-share": [1233, 1574], "anygpu-borrow": [780, 1500], cooked: [1240, 2204], "omni-home": [1800, 1125], "kinetix-home": [1800, 1125] }, size = (file) => SIZES[file] ?? SIZES[file.split("-")[0]] ?? [1200, 750];

export const pages = PROJECTS.map((p) => {
  const shapes = p.pictures.map(([file]) => size(file)[0] / size(file)[1]), back = make("button", { type: "button", className: "back" }, "Back");
  const pictures = p.pictures.map(([file, alt], n) => { const [width, height] = size(file), a = link("", `./apps/${file}.webp`); let tries = 0; a.append(make("img", { onerror() { if (++tries < 4) setTimeout(() => { this.src = this.src; }, 300 * tries); }, fetchPriority: n ? "low" : "auto", src: `./apps/${file}.webp`, alt, width, height, decoding: "sync" })); a.style.setProperty("--shape", shapes[n]); return a; });
  const text = make("div", { className: "text" }, back, make("h2", {}, p.name), make("p", { className: "line" }, p.line), make("p", {}, p.about), make("ul", {}, ...p.does.map((d) => make("li", {}, d))),
    make("p", { className: "go" }, link("See the code on GitHub", p.repo), link("Open the website", p.site)), make("dl", {}, ...p.facts.map(([k, v]) => make("div", {}, make("dt", {}, k), make("dd", {}, v)))));
  const shots = make("div", { className: "pictures" }, ...pictures); shots.style.setProperty("--sum", shapes.reduce((a, b) => a + b));
  const sheet = make("div", { className: "sheet" }, text, shots), article = tint(make("article", { id: p.id, tabIndex: -1, className: shapes[0] > 1 ? "wide" : "" }, sheet), p); article.setAttribute("aria-label", p.name);
  $("#end").before(article); return { article, sheet, back, shots: pictures.slice(0, shapes[0] > 1 ? 2 : 1).map((a, n) => ({ img: a.querySelector("img"), size: size(p.pictures[n][0]) })) };      // shots: what flies around the swords. Two where the pictures are wide, so all four are about as tall
});
export const labels = PROJECTS.map((p) => { const a = jump(p, {}, make("strong", {}, p.name), make("span", {}, p.line)); $("#labels").append(a); return a; });
export const menu = PROJECTS.map((p) => { const a = jump(p, {}, p.name); $("#menu").append(a); return a; });
$("#repos").append(...PROJECTS.map((p) => tint(link(p.name, p.repo), p)));
