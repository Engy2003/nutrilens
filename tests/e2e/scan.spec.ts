import { expect, test } from "@playwright/test";

const PRODUCT_BARCODE = "3017620422003";

test.describe("scanner page (/scan)", () => {
  test("renders the scanner with its three input modes", async ({ page }) => {
    const response = await page.goto("/scan");
    expect(response?.status()).toBe(200);

    await expect(
      page.getByRole("heading", { level: 1, name: "Barcode Scanner" })
    ).toBeVisible();

    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveCount(3);
    await expect(page.getByRole("tab", { name: "Live Camera" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await expect(
      page.getByRole("tab", { name: "Enter Barcode Manually" })
    ).toBeVisible();
    await expect(
      page.getByRole("tab", { name: "Upload Barcode Image" })
    ).toBeVisible();
  });

  test("tab list supports arrow-key navigation", async ({ page }) => {
    await page.goto("/scan");
    const cameraTab = page.getByRole("tab", { name: "Live Camera" });
    await cameraTab.focus();
    await page.keyboard.press("ArrowRight");
    await expect(
      page.getByRole("tab", { name: "Enter Barcode Manually" })
    ).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel("Barcode number")).toBeVisible();
  });

  test("manual mode routes a valid barcode to /product/<barcode>", async ({
    page,
  }) => {
    await page.goto("/scan");
    await page.getByRole("tab", { name: "Enter Barcode Manually" }).click();
    await page.getByLabel("Barcode number").fill(PRODUCT_BARCODE);
    await page.getByRole("button", { name: "Look up product" }).click();

    await expect(page).toHaveURL(new RegExp(`/product/${PRODUCT_BARCODE}$`));
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      /Nutella/i
    );
  });

  test("manual mode keeps a sample-barcode chip usable as a shortcut", async ({
    page,
  }) => {
    await page.goto("/scan");
    await page.getByRole("button", { name: /Nutella 400g/ }).click();
    await expect(page).toHaveURL(new RegExp(`/product/${PRODUCT_BARCODE}$`));
  });

  test("manual mode refuses a code shorter than 4 digits", async ({ page }) => {
    await page.goto("/scan");
    await page.getByRole("tab", { name: "Enter Barcode Manually" }).click();
    const input = page.getByLabel("Barcode number");
    const submit = page.getByRole("button", { name: "Look up product" });

    await input.fill("123");
    await expect(submit).toBeDisabled();

    await input.press("Enter");
    await expect(page).toHaveURL(/\/scan$/);
  });

  for (const code of ["0000", "12345678901234"]) {
    test(`manual mode accepts the ${code.length}-digit boundary and routes to /product/${code}`, async ({
      page,
    }) => {
      await page.goto("/scan");
      await page.getByRole("tab", { name: "Enter Barcode Manually" }).click();
      const input = page.getByLabel("Barcode number");
      await input.fill(code);
      const submit = page.getByRole("button", { name: "Look up product" });
      await expect(submit).toBeEnabled();
      await submit.click();
      await expect(page).toHaveURL(new RegExp(`/product/${code}$`));
    });
  }

  test("manual mode strips non-digits and clamps input at 14 digits", async ({
    page,
  }) => {
    await page.goto("/scan");
    await page.getByRole("tab", { name: "Enter Barcode Manually" }).click();
    const input = page.getByLabel("Barcode number");
    await input.fill("30a17-6204 22003999");
    await expect(input).toHaveValue("30176204220039");
  });

  test("keypad buttons build the barcode and can delete digits", async ({
    page,
  }) => {
    await page.goto("/scan");
    await page.getByRole("tab", { name: "Enter Barcode Manually" }).click();
    const input = page.getByLabel("Barcode number");

    for (const digit of ["3", "0", "1", "7"]) {
      await page.getByRole("button", { name: `Digit ${digit}`, exact: true }).click();
    }
    await expect(input).toHaveValue("3017");

    await page.getByRole("button", { name: "Delete last digit" }).click();
    await expect(input).toHaveValue("301");

    await page.getByRole("button", { name: "Clear barcode" }).click();
    await expect(input).toHaveValue("");
  });

  test("camera mode starts a viewfinder without a physical camera", async ({
    page,
  }) => {
    await page.goto("/scan");
    await expect(page.getByRole("tab", { name: "Live Camera" })).toHaveAttribute(
      "aria-selected",
      "true"
    );

    // html5-qrcode mounts a <video> element once the stream is live.
    await expect(page.locator("video")).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByText(/Camera access is blocked|No camera was found/i)
    ).toHaveCount(0);
  });

  test("upload mode decodes a barcode image and routes to the product", async ({
    page,
  }) => {
    await page.goto("/scan");
    await page.getByRole("tab", { name: "Upload Barcode Image" }).click();
    await page
      .locator('input[type="file"]')
      .setInputFiles("tests/fixtures/ean13-3017620422003.png");

    await expect(page).toHaveURL(new RegExp(`/product/${PRODUCT_BARCODE}$`), {
      timeout: 30_000,
    });
  });

  test("upload mode reports an image with no barcode instead of navigating", async ({
    page,
  }) => {
    await page.goto("/scan");
    await page.getByRole("tab", { name: "Upload Barcode Image" }).click();
    await page
      .locator('input[type="file"]')
      .setInputFiles("tests/fixtures/not-a-barcode.png");

    await expect(
      page.getByText(/No barcode was found in that image/i).first()
    ).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/scan$/);
  });
});
