/** Exactly one active question owns the continue button and its timeout. */
export class Advance {
  private timer?: ReturnType<typeof setTimeout>;
  private owner = 0;

  cancel() {
    this.owner++;
    clearTimeout(this.timer);
  }

  afterAnswer(auto: boolean, duration: number, enable: () => void, advance: () => void) {
    this.cancel();
    const owner = this.owner;
    const end = performance.now() + duration;
    this.timer = setTimeout(() => {
      if (owner !== this.owner) return;
      enable();
      if (auto && owner === this.owner) {
        this.timer = setTimeout(() => {
          if (owner === this.owner) advance();
        }, Math.max(0, end - performance.now()));
      }
    }, 900);
  }
}
