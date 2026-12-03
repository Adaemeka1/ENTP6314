// A made-up "car issue" picture for quick testing, drawn in the browser (nothing is
// downloaded). It is clearly stamped as a sample, and then goes through the same consent
// and private upload as a real photo.
export async function sampleIssuePhoto(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 900;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("no_canvas");

  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  const dot = (x: number, y: number, r: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };

  box(0, 0, 1200, 900, "#cbd5e1");
  box(70, 80, 1060, 660, "#64748b"); // engine bay
  box(130, 150, 520, 360, "#334155"); // engine block
  for (const x of [220, 390, 560]) for (const y of [240, 410]) dot(x, y, 55, "#1e293b");
  box(760, 150, 320, 210, "#1e293b"); // battery
  box(800, 120, 60, 40, "#94a3b8");
  box(990, 120, 60, 40, "#94a3b8");
  c.strokeStyle = "#0f172a"; // cracked hose
  c.lineWidth = 56;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(640, 470);
  c.bezierCurveTo(800, 480, 780, 640, 1040, 620);
  c.stroke();
  for (const [x, y, r] of [[815, 615, 26], [790, 668, 18], [850, 690, 14]]) dot(x, y, r, "#38bdf8"); // leak
  c.strokeStyle = "#ffffff";
  c.lineWidth = 8;
  c.beginPath();
  c.arc(815, 580, 90, 0, Math.PI * 2);
  c.stroke();

  box(0, 0, 1200, 112, "#0f172a"); // label at the top, clear of the framing hint
  c.fillStyle = "#ffffff";
  c.font = "bold 52px system-ui, sans-serif";
  c.textAlign = "center";
  c.fillText("SAMPLE PHOTO: leaking coolant hose", 600, 74);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("no_jpeg");
  return new File([blob], "sample-car-issue.jpg", { type: "image/jpeg" });
}
