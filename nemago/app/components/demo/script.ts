// The pitch script, cut into captions. Times are seconds from the start of each scene.

export type DemoScene = {
  title: string;
  seconds: number;
  captions: [at: number, text: string][];
};

export const SCENES: DemoScene[] = [
  {
    title: "Homepage & calm color design",
    seconds: 18,
    captions: [
      [0, "Let me show you how NemaGo works live."],
      [2.6, "I designed the app with calm navy blue, sky blue, and white so a stressed car owner feels relaxed and safe right away."],
      [10, "From the top bar, car owners can browse upfront pricing,"],
      [13.4, "read our FAQs, or click Request a Technician,"],
      [16, "while technicians have their own dedicated portal."],
    ],
  },
  {
    title: "Path A: routine maintenance & vehicle tiers",
    seconds: 18,
    captions: [
      [0, "Once signed in, a car owner chooses between two clear options."],
      [4, "On Path A—for routine service like brakes or a battery—"],
      [8, "entering a 2021 Ford F-150 automatically detects the Truck and SUV tier"],
      [12.3, "and locks in the flat price upfront,"],
      [14.8, "separating labor, commercial parts, and the 35-dollar dispatch fee."],
    ],
  },
  {
    title: "Path B: $115 checkout, photo upload & matching",
    seconds: 27,
    captions: [
      [0, "When something is wrong and they aren’t sure what it is, they pick Path B."],
      [4.9, "They describe the problem and tell us where the car is parked."],
      [9.9, "They can also add a photo of the car issue after ticking the privacy consent box."],
      [14.8, "Then they pay 115 dollars upfront via Stripe—35 dollars for dispatch and 80 dollars for the diagnosis."],
      [19.9, "Behind the scenes, NemaGo matches them with verified technicians using four factors:"],
      [23.8, "distance and ETA, current availability, ASE skill level, and 5-star ratings."],
    ],
  },
  {
    title: "Technician view: photo, pickup PIN & live map",
    seconds: 24,
    captions: [
      [0, "Now look at the technician’s screen on the right."],
      [3.1, "As soon as the technician accepts, they see the car owner’s uploaded issue photo,"],
      [8.3, "and the parts status automatically updates to Processed and Ready for Pickup—"],
      [12.9, "showing the commercial store name, a 4-digit pickup PIN, and a photo ID check to prevent theft."],
      [18.8, "Meanwhile, on the left, the car owner tracks their 5-star ASE technician live on our DFW map."],
    ],
  },
  {
    title: "Safety check, approve-first quote & warranty receipt",
    seconds: 28,
    captions: [
      [0, "On site, the technician completes a quick 2-step safety and VIN check, logs the diagnosis,"],
      [5.3, "and sends a repair quote with photo proof."],
      [8, "On the car owner’s screen, the 80-dollar diagnostic fee is subtracted automatically,"],
      [12.3, "and the car owner taps Approve Repair Quote before any work begins."],
      [16.5, "Once the technician finishes the repair, the car owner pays the balance right in the app—"],
      [22, "getting a digital receipt with our 6-Month Labor Warranty, manufacturer parts warranty, and 100 percent direct tipping."],
    ],
  },
];

export const TOTAL_SECONDS = SCENES.reduce((sum, s) => sum + s.seconds, 0);

export const SCENE_STARTS = SCENES.map((_, i) => SCENES.slice(0, i).reduce((sum, s) => sum + s.seconds, 0));

// "Relaxed" stretches the whole tour (and its captions) for a slower speaking pace.
export const PACES = [
  { id: "script", label: "Script pace (1:55)", stretch: 1 },
  { id: "relaxed", label: "Relaxed (2:15)", stretch: 1.18 },
];
