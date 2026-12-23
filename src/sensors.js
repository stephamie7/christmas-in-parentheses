/**
 * Mobile device sensor & haptic manager:
 * - Gyroscope tilt (DeviceOrientationEvent) -> 3D parallax & snow wind drift
 * - Shake detection (DeviceMotionEvent) -> shake accumulated snow off ribbons
 * - Safe haptic feedback (navigator.vibrate)
 */

export class MobileSensors {
  constructor(callbacks = {}) {
    this.onShake = callbacks.onShake || (() => {});
    this.onTilt = callbacks.onTilt || (() => {});

    this.enabled = false;
    this.hapticsEnabled = true;
    this.tiltX = 0; // -1..1
    this.tiltY = 0; // -1..1

    this._lastShakeAt = 0;
    this._onOrientationBound = this._handleOrientation.bind(this);
    this._onMotionBound = this._handleMotion.bind(this);
  }

  static isSupported() {
    return typeof window !== 'undefined' && ('DeviceOrientationEvent' in window || 'DeviceMotionEvent' in window);
  }

  static needsPermissionPrompt() {
    return (
      typeof DeviceMotionEvent !== 'undefined' &&
      typeof DeviceMotionEvent.requestPermission === 'function'
    ) || (
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof DeviceOrientationEvent.requestPermission === 'function'
    );
  }

  async enable() {
    if (typeof window === 'undefined') return false;

    try {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        const res = await DeviceMotionEvent.requestPermission();
        if (res !== 'granted') return false;
      }
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const res = await DeviceOrientationEvent.requestPermission();
        if (res !== 'granted') return false;
      }
    } catch {
      return false;
    }

    if (!this.enabled) {
      window.addEventListener('deviceorientation', this._onOrientationBound, { passive: true });
      window.addEventListener('devicemotion', this._onMotionBound, { passive: true });
      this.enabled = true;
    }
    return true;
  }

  disable() {
    if (typeof window === 'undefined' || !this.enabled) return;
    window.removeEventListener('deviceorientation', this._onOrientationBound);
    window.removeEventListener('devicemotion', this._onMotionBound);
    this.enabled = false;
    this.tiltX = 0;
    this.tiltY = 0;
  }

  vibrate(pattern = 12) {
    if (!this.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore unsupported browsers
      }
    }
  }

  _handleOrientation(ev) {
    const gamma = typeof ev.gamma === 'number' ? ev.gamma : 0; // left-right -90..90
    const beta = typeof ev.beta === 'number' ? ev.beta : 45;  // front-back -180..180

    const normX = Math.max(-1, Math.min(1, gamma / 35));
    const normY = Math.max(-1, Math.min(1, (beta - 45) / 35));

    // Smooth low-pass filter
    this.tiltX += (normX - this.tiltX) * 0.22;
    this.tiltY += (normY - this.tiltY) * 0.22;
    this.onTilt(this.tiltX, this.tiltY);
  }

  _handleMotion(ev) {
    const acc = ev.accelerationIncludingGravity || ev.acceleration;
    if (!acc) return;
    const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
    const now = Date.now();
    // Threshold accounting for gravity (~9.8 m/s^2)
    if (mag > 22.5 && now - this._lastShakeAt > 900) {
      this._lastShakeAt = now;
      this.vibrate([18, 35, 18]);
      this.onShake(mag);
    }
  }
}
