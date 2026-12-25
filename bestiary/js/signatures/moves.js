// Small curves shared by the creatures' moves.
export const clamp=x=>Math.min(1,Math.max(0,x));
export const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
// Fast up, slow down: how a body takes a blow.
export const bump=(t,peak=.22)=>t<peak?ease(t/peak):1-ease((t-peak)/(1-peak));
// Rises to 1 between a and b, and falls back between c and d.
export const swell=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
// A shiver that dies away.
export const shiver=(t,rate=40)=>Math.sin(t*rate)*(1-clamp(t))**2;
