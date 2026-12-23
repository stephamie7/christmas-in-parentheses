/**
 * Touch & pointer gesture recognizer tailored for mobile cards:
 * - Horizontal swipe (left/right) to flip between the 6 chapters
 * - Long-press starlight charge & firework release
 * - Clean yielding when active scene owns dragging (e.g., spinning the 3D wreath)
 */

export class GestureController {
  constructor(callbacks = {}) {
    this.onTap = callbacks.onTap || (() => {});
    this.onMove = callbacks.onMove || (() => {});
    this.onSwipe = callbacks.onSwipe || (() => {});
    this.onLongPressBurst = callbacks.onLongPressBurst || (() => {});
    this.shouldYieldSwipe = callbacks.shouldYieldSwipe || (() => false);

    this.active = false;
    this.startX = 0;
    this.startY = 0;
    this.currX = 0;
    this.currY = 0;
    this.startTime = 0;
    this.moved = false;
    this.longPressTimer = null;
    this.isCharging = false;
    this.chargeStart = 0;
    this.dragOffsetX = 0;
  }

  pointerDown(x, y, now = Date.now()) {
    this.active = true;
    this.startX = x;
    this.startY = y;
    this.currX = x;
    this.currY = y;
    this.startTime = now;
    this.moved = false;
    this.isCharging = false;
    this.dragOffsetX = 0;

    clearTimeout(this.longPressTimer);
    this.longPressTimer = setTimeout(() => {
      if (this.active && !this.moved && !this.shouldYieldSwipe()) {
        this.isCharging = true;
        this.chargeStart = Date.now();
      }
    }, 340);
  }

  pointerMove(x, y) {
    this.currX = x;
    this.currY = y;
    this.onMove(x, y, this.active);

    if (!this.active) return;

    const dx = x - this.startX;
    const dy = y - this.startY;
    if (Math.hypot(dx, dy) > 10) {
      this.moved = true;
      clearTimeout(this.longPressTimer);
    }

    if (!this.shouldYieldSwipe() && Math.abs(dx) > 18 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      this.isCharging = false;
      this.dragOffsetX = Math.max(-72, Math.min(72, dx * 0.35));
    }
  }

  pointerUp(x, y, now = Date.now()) {
    clearTimeout(this.longPressTimer);
    if (!this.active) return;

    const dx = x - this.startX;
    const dy = y - this.startY;
    const dist = Math.hypot(dx, dy);
    const duration = now - this.startTime;

    if (this.isCharging) {
      const power = Math.min(1.6, 0.7 + (now - this.chargeStart) / 900);
      this.isCharging = false;
      this.active = false;
      this.dragOffsetX = 0;
      this.onLongPressBurst(x, y, power);
      return;
    }

    this.active = false;
    this.dragOffsetX = 0;

    if (!this.shouldYieldSwipe() && Math.abs(dx) > 52 && Math.abs(dx) > Math.abs(dy) * 1.35 && duration < 750) {
      this.onSwipe(dx < 0 ? 1 : -1); // 1 = next (swipe left), -1 = prev (swipe right)
      return;
    }

    if (dist < 14 && duration < 420) {
      this.onTap(x, y);
    }
  }

  cancel() {
    clearTimeout(this.longPressTimer);
    this.active = false;
    this.isCharging = false;
    this.dragOffsetX = 0;
  }

  getChargeState(now = Date.now()) {
    if (!this.isCharging) return null;
    const elapsed = (now - this.chargeStart) / 1000;
    return {
      x: this.currX,
      y: this.currY,
      progress: Math.min(1, elapsed / 0.85),
    };
  }
}
