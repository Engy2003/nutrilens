import { test } from "@playwright/test";

const OUT = "test-results/screens";

const pages: Array<{ name: string; path: string; prepare?: (page: import("@playwright/test").Page) => Promise<void> }> = [
  { name: "home", path: "/" },
  { name: "scan-camera", path: "/scan" },
  {
    name: "scan-manual",
    path: "/scan",
    prepare: async (page) => {
      await page.getByRole("tab", { name: "Enter Barcode Manually" }).click();
    },
  },
  {
    name: "scan-upload",
    path: "/scan",
    prepare: async (page) => {
      await page.getByRole("tab", { name: "Upload Barcode Image" }).click();
    },
  },
  { name: "product-nutella", path: "/product/3017620422003" },
  { name: "history", path: "/history" },
  { name: "search", path: "/search?q=nutella" },
];

for (const target of pages) {
  test(`screenshot: ${target.name}`, async ({ page }, testInfo) => {
    await page.goto(target.path, { waitUntil: "networkidle" });
    if (target.prepare) await target.prepare(page);
    await page.waitForTimeout(600);

    const file = `${OUT}/${testInfo.project.name}-${target.name}.png`;
    await page.screenshot({ path: file, fullPage: true });
    testInfo.attachments.push({
      name: file,
      path: file,
      contentType: "image/png",
    });
  });
}
