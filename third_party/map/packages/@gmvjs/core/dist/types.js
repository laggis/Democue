class MotionOnlyError extends Error {
  /**
   * A model to show these animations on when the current one cannot take them (Golem: the character whose blueprint
   * uses this animation set). Gets the load options, so model options keep working while this file stays the main one.
   */
  constructor(message, fallback) {
    super(message);
    this.fallback = fallback;
  }
  fallback;
  motionOnly = true;
}
export {
  MotionOnlyError
};
//# sourceMappingURL=types.js.map
