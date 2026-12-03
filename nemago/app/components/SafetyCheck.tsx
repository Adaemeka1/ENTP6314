"use client";

import { useEffect, useState } from "react";

// A quick on-site safety check the technician ticks before starting work. The work buttons
// (the diagnosis form, "Mark job complete") only appear once both boxes are ticked. The ticks are
// remembered on this device for the job, so reloading the page doesn't ask again. This is a
// reminder and a gate on the screen; it is not saved to the database.
export function SafetyCheck({ requestId, children }: { requestId: string; children: React.ReactNode }) {
  const storageKey = "nemago.safety." + requestId;
  const [vehicle, setVehicle] = useState(false);
  const [parked, setParked] = useState(false);
  const done = vehicle && parked;

  useEffect(() => {
    try {
      if (localStorage.getItem(storageKey) === "1") {
        setVehicle(true);
        setParked(true);
      }
    } catch {
      // Not remembered on this device: they just tick the boxes again.
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      if (done) localStorage.setItem(storageKey, "1");
    } catch {
      // Nothing to save to.
    }
  }, [done, storageKey]);

  return (
    <>
      <fieldset className="safety-check">
        <legend>Quick on-site safety check</legend>
        <label className="safety-row">
          <input type="checkbox" checked={vehicle} onChange={(e) => setVehicle(e.target.checked)} />
          <span>Vehicle VIN / plate verified (it matches this booking)</span>
        </label>
        <label className="safety-row">
          <input type="checkbox" checked={parked} onChange={(e) => setParked(e.target.checked)} />
          <span>Parked safely away from traffic</span>
        </label>
        {done ? (
          <span className="badge badge-success">Safety check done</span>
        ) : (
          <p className="muted small">Tick both boxes to start work.</p>
        )}
      </fieldset>
      {done && children}
    </>
  );
}
