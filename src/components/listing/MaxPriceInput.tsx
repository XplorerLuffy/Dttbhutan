"use client";

import { useEffect, useState } from "react";
import { useCurrency } from "@/components/CurrencyProvider";
import { CURRENCIES, convertFromBTN } from "@/lib/currency";

/**
 * The "max price" filter box, in whichever currency the visitor is viewing.
 * Searches compare against prices stored in Ngultrum, so the box shows the
 * visitor's currency but sends the Ngultrum equivalent in a hidden field of the
 * given name (rounded up, so a price at the limit is not filtered out by
 * rounding). `defaultBtn` is the value already in the address, in Ngultrum.
 */
export default function MaxPriceInput({ name, defaultBtn, unit }: { name: string; defaultBtn?: string; unit: string }) {
  const { currency, rates } = useCurrency();
  const symbol = CURRENCIES.find((c) => c.code === currency)?.symbol ?? currency;
  const [shown, setShown] = useState("");
  const [touched, setTouched] = useState(false);

  // Until the visitor types, follow the address (and a change of currency).
  useEffect(() => {
    if (touched) return;
    const btn = Number(defaultBtn);
    setShown(defaultBtn && Number.isFinite(btn) && btn > 0 ? String(Math.round(convertFromBTN(btn, currency, rates))) : "");
  }, [defaultBtn, currency, rates, touched]);

  const entered = Number(shown);
  const btnValue = touched
    ? shown !== "" && Number.isFinite(entered) && entered > 0
      ? String(Math.ceil(entered * rates[currency]))
      : ""
    : (defaultBtn ?? "");

  return (
    <>
      <input
        type="number"
        min={1}
        inputMode="decimal"
        placeholder={`${symbol} ${unit}`}
        value={shown}
        onChange={(e) => {
          setTouched(true);
          setShown(e.target.value);
        }}
        className="input"
        aria-label={`Maximum price ${unit}, in ${currency}`}
      />
      <input type="hidden" name={name} value={btnValue} />
    </>
  );
}
