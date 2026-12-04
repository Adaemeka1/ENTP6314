"use client";

import { useState } from "react";

// Looks like the other sign-in buttons, but Apple sign-in isn't connected yet: tapping it
// only explains that.
export function AppleButton() {
  const [tapped, setTapped] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-google" onClick={() => setTapped(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M16.4 12.9c0-2.4 2-3.600 2.1-3.700-1.100-1.700-2.900-1.900-3.500-1.900-1.500-.2-2.900.9-3.600.9-.8 0-1.900-.9-3.100-.8-1.600 0-3.100.9-3.900 2.400-1.700 2.900-.4 7.200 1.200 9.500.8 1.100 1.700 2.400 3 2.400 1.200-.1 1.600-.8 3.100-.8s1.800.8 3.100.7c1.300 0 2.100-1.100 2.900-2.300.9-1.300 1.300-2.600 1.300-2.700-.1 0-2.600-1-2.600-3.700zM14 5.700c.7-.8 1.100-1.900 1-3-1 0-2.100.6-2.800 1.400-.6.7-1.200 1.800-1 2.900 1.100.1 2.100-.5 2.800-1.300z" />
        </svg>
        Continue with Apple
      </button>
      {tapped && (
        <p className="notice notice-info" role="status">
          Apple Sign-In coming in pilot launch — please use Google or Email for demo.
        </p>
      )}
    </>
  );
}
