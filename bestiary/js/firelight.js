// Independent slow drafts and quicker tip flutter. A single burn value
// drives the visible flame, the light on nearby surfaces and its reflection.
export function burn(seconds,source) {
  const p=source*2.39996;
  const t=seconds*(.94+.09*Math.cos(p));
  const wind=Math.sin(2.4*t+p)+.4*Math.sin(6.8*t-p*.5);
  const flicker=.42*Math.sin(8.1*t+p+.8*wind)+.28*Math.sin(13.6*t+2*p)
    +.17*Math.cos(17.5*t+p)+.13*Math.sin(4.3*t-p);
  return {
    heat:1+.33*flicker,
    stretch:1+.29*flicker+.08*Math.cos(19*t+2*p),
    lean:.19*wind+.12*Math.sin(10.3*t+2*p)
  };
}
