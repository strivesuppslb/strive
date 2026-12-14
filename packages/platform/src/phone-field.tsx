"use client";

import { CALLING_CODES } from "./calling-codes";
import { useState } from "react";

export function PhoneField() {
  const [iso, setIso] = useState("");

  return (
    <div className="phone-field">
      <span>Phone</span>
      <div className="phone-row">
        <select
          name="countryIso"
          required
          value={iso}
          aria-label="Country code"
          onChange={(event) => setIso(event.target.value)}
        >
          <option value="">Country</option>
          {CALLING_CODES.map((country) => (
            <option key={country.iso} value={country.iso}>
              {country.name} {country.dial}
            </option>
          ))}
        </select>
        <input
          name="nationalNumber"
          inputMode="tel"
          autoComplete="tel-national"
          required
          placeholder="70123456"
          aria-label="Phone number"
        />
      </div>
    </div>
  );
}
