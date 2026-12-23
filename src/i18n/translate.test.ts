import { afterEach, describe, expect, it, vi } from "vitest";
import en from "./en.json";
import th from "./th.json";
import { applyLanguage, getLanguage, languageStorageKey, parseLanguage, setLanguage, subscribeLanguage, translate, translateFeedback, translator } from "./translate";
import { dataDateFormat, dataNumberFormat } from "./format";

afterEach(() => { vi.unstubAllGlobals(); applyLanguage("en"); });
describe("TH/EN presentation", () => {
  it("has complete catalogs with preserved numbered parameters", () => {
    expect(Object.keys(th).sort()).toEqual(Object.keys(en).sort());
    for (const key of Object.keys(en)) {
      const value = th[key as keyof typeof th];
      expect(value.trim(), key).not.toBe("");
      expect([...value.matchAll(/\{\d+\}/g)].map(m => m[0]).sort(), key).toEqual([...key.matchAll(/\{\d+\}/g)].map(m => m[0]).sort());
    }
  });
  it("translates labels/errors and preserves English, whitespace and non-text identity", () => {
    expect(translate("Save", "en")).toBe("Save");
    expect(translate(" Save ", "th")).toBe(" บันทึก ");
    expect(translate("Space ID is required.", "th")).toBe("กรุณาระบุรหัสพื้นที่");
    const node = { id: "R04", status: "Active" };
    expect(translate(node, "th")).toBe(node);
    expect(translate(0, "th")).toBe(0);
    expect(translate(null, "th")).toBeNull();
    expect(translate("Unknown future backend diagnostic", "th")).toBe("Unknown future backend diagnostic");
    for (const key of ["__proto__", "constructor", "toString"]) expect(translate(key, "th")).toBe(key);
  });
  it("preserves codes, filenames and arbitrary parameters without interpreting markup", () => {
    expect(translate("Confirm & Import ({0} Valid Rows)", "th", [10])).toBe("ยืนยันและนำเข้า (10 แถวที่ถูกต้อง)");
    expect(translateFeedback("Lease dates overlap contract DMK-ABC.$&.", "th")).toBe("ช่วงสัญญาทับซ้อนกับสัญญา DMK-ABC.$&");
    expect(translate("Selected file: {0}", "th", ["<img onerror=alert(1)>.xlsx"])).toBe("ไฟล์ที่เลือก: <img onerror=alert(1)>.xlsx");
    expect(translator("th")("Allow report {0}", ["Revenue & Forecast"])).toBe("อนุญาตรายงาน Revenue & Forecast");
    const tr = translator("th");
    expect(tr("Error · {0}: {1}", ["Contract_No", tr("Required value is missing.")])).toBe("ข้อผิดพลาด · Contract_No: ยังไม่ระบุค่าที่จำเป็น");
    expect(tr("Allow report {0}", ["Save"])).toBe("อนุญาตรายงาน Save");
    expect(tr("Confirm & Import (10 Valid Rows)")).toBe("Confirm & Import (10 Valid Rows)");
    expect(tr("Unknown {0}", ["Retail Vacant Terminal 2"])).toBe("Unknown Retail Vacant Terminal 2");
    expect(translator("en")("Selected file: {0}", ["Save"])).toBe("Selected file: Save");
  });
  it("isolates preference storage and broadcasts only actual language changes", () => {
    const setItem = vi.fn(); vi.stubGlobal("window", { localStorage: { setItem } });
    const listener = vi.fn(), unsubscribe = subscribeLanguage(listener);
    setLanguage("th"); setLanguage("th");
    expect(getLanguage()).toBe("th"); expect(listener).toHaveBeenCalledTimes(1);
    expect(setItem).toHaveBeenCalledWith(languageStorageKey, "th");
    expect(setItem.mock.calls.every(([key]) => key === languageStorageKey)).toBe(true);
    unsubscribe(); setLanguage("en"); expect(listener).toHaveBeenCalledTimes(1);
    expect(parseLanguage("TH")).toBe("en"); expect(parseLanguage(null)).toBe("en");
  });
  it("keeps switching in memory when persistence is unavailable", () => {
    vi.stubGlobal("window", { localStorage: { setItem() { throw new Error("blocked"); } } });
    expect(() => setLanguage("th")).not.toThrow(); expect(getLanguage()).toBe("th");
  });
  it("keeps displayed record dates, months and numbers identical in TH and EN", () => {
    vi.stubGlobal("window", {});
    const dates = dataDateFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
    const numbers = dataNumberFormat("en-US", { maximumFractionDigits: 2 });
    const instant = new Date("2026-01-01T00:00:00Z");
    const before = dates.format(instant); expect(before).toContain("Jan"); applyLanguage("th");
    expect(dates.format(instant)).toBe(before); expect(dates.format(instant)).toContain("2026");
    expect(numbers.format(1240.25)).toBe("1,240.25");
  });
});
