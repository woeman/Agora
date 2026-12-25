// The picture each finishing move is made of. focus is the part of it that must stay in view when the frame is another shape.
const reel=(id,x=.5,y=.5)=>({file:`art/paintings/${id}-3.jpg`,focus:[x,y],film:false});
const reels={
  roc:reel('roc',.5,.52),ifrit:reel('ifrit',.5,.66),apep:reel('apep',.58,.7),djinn:reel('djinn',.5,.62),ghoul:reel('ghoul',.5,.55),
  tiamat:reel('tiamat',.5,.68),whitediv:reel('whitediv',.5,.8),jormungandr:reel('jormungandr',.5,.62),zahhak:reel('zahhak',.5,.66),kraken:reel('kraken',.55,.6),
};
export const reelOf=id=>reels[id];
