// Everything about the projects that is normal text: the pages you read, the names in the layers and under the crystals, and the small menu. The texts are in projects.js.
import { PROJECTS } from "./projects.js";

const make = (tag, props = {}, ...inside) => { const e = Object.assign(document.createElement(tag), props); e.append(...inside); return e; }, $ = (q) => document.querySelector(q);
const link = (text, href) => make("a", { href, target: "_blank", rel: "noopener" }, text), tint = (e, p) => { e.style.setProperty("--color", p.color); return e; };
const SIZES = { "anygpu-share": [783, 1000], "anygpu-borrow": [520, 1000], cooked: [550, 972] }, size = (file) => SIZES[file] ?? SIZES[file.split("-")[0]] ?? [1200, 750];

export const pages = PROJECTS.map((p, i) => {
  const shapes = p.pictures.map(([file]) => size(file)[0] / size(file)[1]), wide = shapes[0] > 1;
  const pictures = p.pictures.map(([file, alt], n) => { const [width, height] = size(file), a = link("", `./apps/${file}.webp`); a.append(make("img", { src: `./apps/${file}.webp`, alt, width, height, decoding: "sync" })); a.style.setProperty("--shape", shapes[n]); return a; });
  const article = make("article", {},
    make("div", { className: "text" }, make("h2", { tabIndex: -1 }, p.name), make("p", { className: "line" }, p.line), make("p", {}, p.about), make("ul", {}, ...p.does.map((d) => make("li", {}, d))),
      make("p", { className: "go" }, link("See the code on GitHub", p.repo), link("Open the website", p.site)), make("dl", {}, ...p.facts.map(([k, v]) => make("div", {}, make("dt", {}, k), make("dd", {}, v))))),
    make("div", { className: "pictures" }, ...pictures));
  article.lastChild.style.setProperty("--sum", shapes.reduce((a, b) => a + b)); const section = tint(make("section", { id: p.id, className: wide ? "app wide" : "app" }, article, make("div", { className: "stay" })), p);
  $("#end").before(section); return { section, article, img: pictures[0].querySelector("img"), size: size(p.pictures[0][0]) };
});
const jump = (p, ...inside) => tint(make("a", { href: "#" + p.id }, ...inside), p);
export const labels = PROJECTS.map((p) => { const a = jump(p, make("strong", {}, p.name), make("span", {}, p.line)); $("#labels").append(a); return a; });
export const menu = PROJECTS.map((p) => { const a = jump(p, p.name); $("#menu").append(a); return a; });
export const names = PROJECTS.map((p) => { const e = tint(make("p", {}, make("strong", {}, p.name), make("span", {}, p.line)), p); $("#names").append(e); e.place = () => { if (e.at) e.style.transform = `translate(-50%, 0) translate(${e.at[0].toFixed(1)}px, ${e.at[1].toFixed(1)}px)`; }; return e; });
$("#repos").append(...PROJECTS.map((p) => tint(link(p.name, p.repo), p)));
