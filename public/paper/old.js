// Three things that phones from before 2022 do not know. Loaded first, because without them there would be no paper at all
CanvasRenderingContext2D.prototype.roundRect ??= function (x, y, w, h, r) {
  const q = Math.min(r, w / 2, h / 2);
  this.moveTo(x + q, y);
  this.arcTo(x + w, y, x + w, y + h, q);
  this.arcTo(x + w, y + h, x, y + h, q);
  this.arcTo(x, y + h, x, y, q);
  this.arcTo(x, y, x + w, y, q);
  this.closePath();
};
for (const kind of [Array, String, Float32Array])
  kind.prototype.at ??= function (i) {
    return this[i < 0 ? this.length + i : i];
  };
Array.prototype.findLast ??= function (test) {
  for (let i = this.length; i--;) if (test(this[i], i)) return this[i];
};
