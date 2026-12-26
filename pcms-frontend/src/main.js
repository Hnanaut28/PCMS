"use strict";
function touchSession() {
  if (!user) return;
  if (Date.now() - sessionAt >= SESSION_MS) {
    logout(true);
    return;
  }
  sessionAt = Date.now();
}
document.addEventListener("pointerdown", touchSession);
document.addEventListener("keydown", touchSession);
setInterval(() => {
  if (user && Date.now() - sessionAt >= SESSION_MS) logout(true);
}, 15000);
requestGetState()
  .then(start)
  .catch(() => renderLogin());
setInterval(refresh, 20000);
window.addEventListener("focus", refresh);
