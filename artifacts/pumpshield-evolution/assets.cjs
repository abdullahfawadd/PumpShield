// Render the actual React vectors for a portable brand reference.
const fs = require("node:fs"),
  path = require("node:path"),
  ts = require("typescript");
const React = require("react"),
  { renderToStaticMarkup } = require("react-dom/server");
const out = path.join(__dirname, "vectors");
fs.mkdirSync(out, { recursive: true });
function component(name) {
  const source = fs.readFileSync(
    path.join(__dirname, "../../src", name),
    "utf8",
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  new Function("require", "exports", outputText)(
    (id) =>
      id === "@/lib/stock-level"
        ? component("lib/stock-level.ts")
        : require(id),
    exports,
  );
  return exports;
}
const { StationDiagram } = component("components/station-diagram.tsx"),
  { TankSection } = component("components/tank-section.tsx");
const { BrandMark } = component("components/brand.tsx");
const variants = [
  ["symbol", BrandMark, {}],
  ...["delivery", "meter", "nozzle", "pass", "device"].map((kind) => [
    kind,
    StationDiagram,
    { kind },
  ]),
  ["tank", TankSection, { tank: { stock: 60, capacity: 100, grade: "MS" } }],
];
const palette = fs.readFileSync(
  path.join(__dirname, "../../src/app/workspace-appearance.css"),
  "utf8",
);
function render(name, C, props, dark) {
  const colors = [...palette.matchAll(/--([a-z-]+): (#[0-9a-f]+);/g)].reduce(
    (a, [, key, value]) => {
      if (dark || !a[key]) a[key] = value;
      return a;
    },
    {},
  );
  const svg = renderToStaticMarkup(React.createElement(C, props))
    .replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"')
    .replace(/var\(--([a-z-]+)\)/g, (_, key) => colors[key])
    .replaceAll("currentColor", colors.primary)
    .replace('aria-hidden="true"', 'role="img" aria-label="' + name + '"');
  if (svg.includes("undefined")) throw Error("Missing token");
  const file = name + (dark ? "-dark" : "-light") + ".svg";
  fs.writeFileSync(path.join(out, file), svg);
  return (
    '<a href="vectors/' +
    file +
    '"><img alt="" src="vectors/' +
    file +
    '">' +
    name +
    "</a>"
  );
}
const html =
  '<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>PumpShield assets</title><style>body{margin:4vw;font:16px system-ui;color:#171a20}h1{letter-spacing:-.04em}section{padding:2vw;display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:16px;margin:16px 0;background:#f6f7f9;border-radius:12px}.dark{background:#171b22;color:white}a{color:inherit;text-transform:capitalize;text-decoration:none}section a{display:grid;text-align:center;gap:14px;padding:16px 0}img{max-width:100%;width:100%;height:76px;object-fit:contain}footer img{height:440px;object-fit:contain;width:auto}</style><h1>PumpShield</h1><p>Choose a vector to open its SVG. The illustrated level shows a 60% example. The application renders each recorded quantity separately.</p>' +
  [false, true]
    .map(
      (d) =>
        '<section class="' +
        (d ? "dark" : "") +
        '">' +
        variants.map((a) => render(...a, d)).join("") +
        "</section>",
    )
    .join("") +
  '<footer><a href="../../public/brand/forecourt-model.webp"><img src="../../public/brand/forecourt-model.webp" alt="Forecourt studio model"></a></footer></html>';
fs.writeFileSync(path.join(__dirname, "assets.html"), html);
