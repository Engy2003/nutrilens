import { describe, expect, it } from "vitest";
import {
  BARCODE_PATTERN,
  SCAN_MODES,
  TEST_BARCODES,
  isValidBarcode,
} from "@/components/scanner/scannerConfig";
import { isValidBarcode as isValidBarcodeLib } from "@/lib/product-logic";

describe("barcode validation (scanner UI contract)", () => {
  it("accepts a 4 digit code (lower bound)", () => {
    expect(isValidBarcode("1234")).toBe(true);
  });

  it("accepts a 14 digit code (upper bound)", () => {
    expect(isValidBarcode("12345678901234")).toBe(true);
  });

  it("accepts a real EAN-13 product code", () => {
    expect(isValidBarcode("3017620422003")).toBe(true);
  });

  it("rejects 3 digits", () => {
    expect(isValidBarcode("123")).toBe(false);
  });

  it("rejects 15 digits", () => {
    expect(isValidBarcode("123456789012345")).toBe(false);
  });

  it("rejects empty and whitespace-only input", () => {
    expect(isValidBarcode("")).toBe(false);
    expect(isValidBarcode("   ")).toBe(false);
  });

  it("rejects letters, separators and signs", () => {
    for (const value of ["3017a", "3017 620", "3017-620", "-3017620", "٣٠١٧"]) {
      expect(isValidBarcode(value), value).toBe(false);
    }
  });

  it("does not trim: the scanner validator expects an already-cleaned code", () => {
    // ScannerView trims before calling it; product-logic's copy trims itself.
    expect(isValidBarcode(" 3017620422003 ")).toBe(false);
    expect(isValidBarcodeLib(" 3017620422003 ")).toBe(true);
  });

  it("applies the same 4-14 digit rule to already-cleaned codes", () => {
    for (const value of ["1234", "12345678901234", "123", "123456789012345"]) {
      expect(isValidBarcode(value)).toBe(isValidBarcodeLib(value));
    }
    // The only divergence is trimming, covered above.
    expect(BARCODE_PATTERN.source).toBe("^\\d{4,14}$");
  });
});

describe("scanner configuration", () => {
  it("declares exactly the three documented input modes", () => {
    expect(SCAN_MODES.map((mode) => mode.id)).toEqual([
      "camera",
      "manual",
      "upload",
    ]);
  });

  it("ships only valid sample barcodes", () => {
    expect(TEST_BARCODES.length).toBeGreaterThan(0);
    for (const sample of TEST_BARCODES) {
      expect(isValidBarcode(sample.barcode), sample.barcode).toBe(true);
    }
  });
});
