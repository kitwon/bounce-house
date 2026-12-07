#!/usr/bin/env node
// Inventory only. No browser, no staging write.
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const skill = join(dirname(fileURLToPath(import.meta.url)), "..");
const pin = "0fcb7ad98d504eb64e99d0bd8611e288c89c3162";
const stems = `accordion
advanced-menu-l1
advanced-menu-l2
advanced-menu-l3
blog
category
collage
countdown
custom-liquid
gallery
image-with-text
instagram
one-page-stores-announcement
one-page-stores-header
one-page-stores-product-image-with-text
one-page-stores-product-list
product-crowdfunding
product-list
product-list-slider
product-tab-list
product-text
slideshow
subscription
text
video
video-group`.split("\n");

const buttonHover = new Set([
  "collage",
  "image-with-text",
  "one-page-stores-announcement",
  "product-text",
  "text",
]);

const fail = [];
const index = readFileSync(join(skill, "features/section-widgets/README.md"), "utf8");
const parent = readFileSync(join(skill, "features/README.md"), "utf8");
const skillMd = readFileSync(join(skill, "SKILL.md"), "utf8");
const matrix = readFileSync(join(skill, "matrix.md"), "utf8");
if (!skillMd.includes("## Render mode")) fail.push("SKILL missing Render mode");
if (!parent.includes("](section-widgets/README.md)")) fail.push("feature index missing section-widget group");
if (!index.includes("](../../SKILL.md#render-mode)")) fail.push("section-widget index missing render mode");
if (!index.includes("## Across themes")) fail.push("section-widget index missing theme applicability");
if (!index.includes("### Source-backed theme exceptions")) fail.push("section-widget index missing theme exceptions");
if (!index.includes("not a live pass")) fail.push("section-widget index treats applicability as a pass");
if (!index.includes("## Button hover")) fail.push("section-widget index missing button hover");
if (!index.includes("text-block__button")) fail.push("button hover missing selector");
if (!index.includes('"Looks similar" is not the verdict.')) fail.push("button hover allows a looks-similar verdict");
if (stems.length !== 26) fail.push("expected 26 widgets");

for (const stem of stems) {
  const file = join(skill, "features/section-widgets", `${stem}.md`);
  if (!existsSync(file)) {
    fail.push(`missing ${stem}`);
    continue;
  }
  const text = readFileSync(file, "utf8");
  if (text.includes("/Users/")) fail.push(`${stem} has a machine path`);
  if (!index.includes(`](${stem}.md)`)) fail.push(`section-widget index missing ${stem}`);
  if (!text.includes(pin)) fail.push(`${stem} missing gitlink`);
  if (!text.includes(`data/varm/widgets/section/${stem}.liquid`)) fail.push(`${stem} missing liquid path`);
  if (!text.includes("1440x1000") || !text.includes("390x844")) fail.push(`${stem} missing viewports`);
  if (!text.includes("](../../SKILL.md#render-mode)")) fail.push(`${stem} missing render mode`);
  if (!text.includes("README.md#across-themes")) fail.push(`${stem} missing theme applicability`);
  if (text.includes("Varm markup only")) fail.push(`${stem} claims varm-only markup`);
  if (!matrix.includes(`features/section-widgets/${stem}.md`)) fail.push(`matrix missing ${stem}`);
  if (buttonHover.has(stem) && !text.includes("README.md#button-hover")) {
    fail.push(`${stem} missing button hover`);
  }
  if (stem === "video-group") {
    if (!text.includes("## Facebook video")) fail.push("video-group missing facebook video");
    if (!text.includes("video__placeholder")) fail.push("video-group missing placeholder failure");
    if (!text.includes("connect.facebook.net")) fail.push("video-group missing embed host");
    if (!text.includes("A visible placeholder is a failure, not a pass.")) {
      fail.push("video-group treats a placeholder as a pass");
    }
  }
  if (stem === "collage" && !text.includes("video-group.md#facebook-video")) {
    fail.push("collage missing facebook video");
  }
  if (stem.startsWith("advanced-menu-")) {
    if (!text.includes("header_menu_advanced_desktop.slt")) fail.push(`${stem} missing header layout`);
    if (!text.includes(`There is no \`themes/src/varm/sections/${stem}.slt\``))
      fail.push(`${stem} must say it is not a varm section file`);
  } else if (!text.includes(`\`themes/src/varm/sections/${stem}.slt\``)) {
    fail.push(`${stem} missing section slt`);
  }
  if (process.env.SL_WIDGETS_DIR) {
    const probe = spawnSync(
      "git",
      ["-C", process.env.SL_WIDGETS_DIR, "cat-file", "-e", `${pin}:data/varm/widgets/section/${stem}.liquid`],
      { encoding: "utf8" },
    );
    if (probe.status !== 0) fail.push(`gitlink missing ${stem}.liquid`);
  }
}

if (fail.length) {
  process.stderr.write(`${fail.join("\n")}\n`);
  process.exit(1);
}
process.stdout.write("feature map ok\n");
