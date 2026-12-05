const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const input = new URLSearchParams(location.search).get("input");
let origin;

function show(state, color) {
  context.fillStyle = color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  canvas.dataset.gameState = state;
}

canvas.addEventListener("pointerdown", (event) => {
  origin = { id: event.pointerId, x: event.clientX };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointerup", (event) => {
  if (origin?.id !== event.pointerId) return;
  const distance = Math.abs(event.clientX - origin.x);
  origin = undefined;
  if (input === "tap" ? distance < 6 : distance > 30) show("playing", "#caea73");
});

canvas.addEventListener("pointercancel", () => {
  origin = undefined;
});

canvas.dataset.smokeInput = input;
show("ready", "#24382a");
