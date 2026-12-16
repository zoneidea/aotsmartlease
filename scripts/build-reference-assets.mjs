import fs from "node:fs";
import crypto from "node:crypto";
import layouts from "../data/seed/reference-plan-layouts.json" with { type: "json" };
const floor = layouts.layouts["t2-main-f3"];
const panels = floor.panels.map(p => `<image x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" href="data:image/png;base64,${fs.readFileSync(`public${p.image}`).toString("base64")}"/>`).join("\n");
fs.writeFileSync(`public${floor.image}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${floor.width}" height="${floor.height}" viewBox="0 0 ${floor.width} ${floor.height}"><rect width="100%" height="100%" fill="white"/><g font-family="sans-serif" font-size="24" fill="#145d88"><text x="20" y="36">DEMO DATA - Floor 3 west / check-in</text><text x="3256" y="36">Floor 3 east / retail - separate reference panel, not a surveyed join</text></g>${panels}</svg>`);
const images = [...new Set(Object.values(layouts.layouts).flatMap(l => [l.image, ...(l.panels?.map(p => p.image) ?? [])]))];
fs.writeFileSync("data/seed/reference-plan-assets.json", JSON.stringify({ demo: true, calibration: "unverified", images: images.map(url => ({ url, sha256: crypto.createHash("sha256").update(fs.readFileSync(`public${url}`)).digest("hex"), bytes: fs.statSync(`public${url}`).size })) }, null, 2) + "\n");
console.log(`Built self-contained Floor 3 SVG and hashed ${images.length} assets.`);
