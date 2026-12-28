import { describe, expect, it } from "vitest";

import { formatMoney, toPaise } from "@/lib/money";

describe("toPaise", () => {
  it("converts rupees to paise exactly", () => {
    expect(toPaise("1250.50")).toBe(125050);
    expect(toPaise("1,250.5")).toBe(125050);
    expect(toPaise("0.01")).toBe(1);
    expect(toPaise(19.99)).toBe(1999);
  });

  it("rejects amounts that are not more than zero", () => {
    expect(toPaise("0")).toBeNull();
    expect(toPaise("0.00")).toBeNull();
    expect(toPaise("-5")).toBeNull();
  });

  it("rejects anything that is not a plain amount", () => {
    expect(toPaise("")).toBeNull();
    expect(toPaise("abc")).toBeNull();
    expect(toPaise("1.999")).toBeNull();
    expect(toPaise("1e5")).toBeNull();
  });
});

describe("formatMoney", () => {
  it("shows paise as rupees with two decimals", () => {
    expect(formatMoney(125050)).toContain("1,250.50");
  });
});
