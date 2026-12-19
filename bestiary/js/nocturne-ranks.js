const finishes = {
  marid: {
    ranks:[['The Pearl Diver',53,35],['The Drowned Sultan',47,39],['Sovereign of the Abyss',51,45]],
    boardScale:[1.15,1.15,1.15], galleryScale:[1.23,1.355,1.49],
    jinn:true, motif:'tide', colour:0x91ded6, light:3
  },
  djinn: {
    ranks:[['The Whisper',47,36],['The Tempest',54,39],['Eye of the Hurricane',50,48]],
    boardScale:[1.15,1.15,1.15], galleryScale:[1.23,1.355,1.49],
    jinn:true, motif:'storm', colour:0xadc4ff, light:3
  },
  ifrit: {
    ranks:[['The Bound',54,37],['The Chainbreaker',47,38],['The Sun Devourer',50,46]],
    boardScale:[1.15,1.15,1.15], galleryScale:[1.23,1.355,1.49],
    jinn:true, motif:'magma', colour:0xff975a, light:3
  },
  roc: {
    ranks:[['Roc',57,47],['The Elephant Hunter',55,48],['The Sun Eater',49,49]],
    boardScale:[.685,.75,.955], galleryScale:[.748,.835,1.14],
    sky:true, motif:'sunfire', colour:0xff8d2c, light:3.2
  },
  huma: {
    ranks:[['Huma',55,47],['Shadow of Kings',52,48],['The Unlanded Queen',48,45]],
    boardScale:[.755,.845,.925], galleryScale:[.772,.899,1.035],
    sky:true, motif:'crown', colour:0xc46eff, light:3
  },
  simurgh: {
    ranks:[['Simurgh',12,44],['The Healing Feather',10,44],['Mother of the Mountain',9,44]],
    boardScale:[.7,.71,.856], galleryScale:[.725,.843,1.038],
    sky:true, motif:'prism', colour:0x48ffe2, light:3.15
  },
  tiamat: {
    ranks:[['The Brine Bastion',64,49],['The Winged Deluge',33,35],['Mother of the Abyss',51,29]],
    firstBlood:true, boardScale:[.397,.394,.406], galleryScale:[.395,.404,.412],
    portraitRatio:1, motif:'primeval', colour:0x72e4d9, light:2.95
  },
  falak: {
    ranks:[['The Lure',67,63],['The Abyssal Hunter',39,29],['The Last Heaven',51,39]],
    firstBlood:true, boardScale:[.353,.41,.429], galleryScale:[.448,.514,.444],
    portraitRatio:1, motif:'void', colour:0xba8deb, light:2.95
  },
  apep: {
    ranks:[['The Fettered Viper',55,49],['The Unbinding',56,31],['The Eclipse',52,35]],
    firstBlood:true, boardScale:[.397,.445,.43], galleryScale:[.476,.525,.446],
    portraitRatio:1, motif:'eclipse', colour:0xff9e45, light:2.95
  },
  jormungandr: {
    ranks:[['The Shipbreaker',39,36],['The Icebound Coil',38,34],['The Frost Crown',40,36]],
    firstBlood:true, boardScale:[.391,.395,.405], galleryScale:[.525,.49,.435],
    portraitRatio:1, motif:'tide', colour:0x72f3ff, light:2.95
  },
  whitediv: {
    ranks:[['The White Demon',47,36],['The Gatebreaker',52,40],['The Eater of Light',50,55]],
    firstBlood:true, boardScale:[.68,.706,.728], galleryScale:[.68,.68,.645],
    portraitRatio:1, motif:'violet', colour:0xb15bff, light:2.6
  },
  anzu: {
    ranks:[['Oathbreaker',40,22],['Black Squall',43,31],['Eclipse Regent',39,30]],
    firstBlood:true, boardScale:[.60,.625,.645], galleryScale:[.60,.61,.62],
    portraitRatio:1, motif:'tablet', colour:0xffc86b, light:2.85
  },
  garuda: {
    ranks:[['The Serpent Hunter',46,27],['The Golden Vanguard',53,31],['The Immortal King of Birds',49,38]],
    firstBlood:true, boardScale:[.66,.67,.645], galleryScale:[.645,.62,.555],
    portraitRatio:1, motif:'garuda', colour:0xffa13b, light:3.4
  },
  ghoul: {
    ranks:[['The Lost Guide',50,45],['The Borrowed Face',50,45],['The Demon Star',50,45]],
    boardScale:[.49,.55,.61], galleryScale:[.86,.95,1.055],
    motif:'algol', colour:0xffbd66, light:3.05
  },
  nasnas: {
    ranks:[['The Wanderer',52,47],['The Veil Thief',49,44],['Prince of Absence',51,45]],
    boardScale:[.47,.51,.555], galleryScale:[.54,.58,.63],
    motif:'veil', colour:0xbb82ff, light:3.1
  },
  zahhak: {
    ranks:[['The Usurper',50,34],['The Serpent King',46,38],['The Prisoner of Damavand',48,29]],
    boardScale:[.80,.865,.91], galleryScale:[.934,1,1.081],
    motif:'damavand', colour:0xdb5132, light:3.25
  },
  fafnir: {
    ranks:[['The Barrow Wyrm',52,52],['The Red Thane',53,57],['The Hollow King',54,58]],
    boardScale:[.724,.81,.908], galleryScale:[.795,.92,1.069],
    motif:'hoard',colour:0xff912e,light:3.35
  },
  manticore: {
    ranks:[['The Red Vigil',19,49],['The First Vault',18,51],['The Ossuary',37,58]],
    galleryScale:[.75,.855,1], boardScale:[.8178,.94,1.0716],
    motif:'ossuary',colour:0xc4edff,light:3.35
  },
  kusarikku: {
    ranks:[['The Last Sentry',50,31],['The Brazen Yoke',50,32],['Bull of Shamash',50,35]],
    galleryScale:[.74,.88,1], boardScale:[.86,1,1.144],
    motif:'threshold', colour:0xffbf4e, light:3.45
  },
  humbaba: {
    ranks:[["Outer Grove",48,40],["The Forest Wakes",50,31],["The Cedar God",51,37]],
    motif:'cedar', colour:0x68ffae, light:4.4
  },
  pazuzu: {
    ranks:[["The Starved",56,45],["The Defiler",65,38],["King of the Western Wind",65,37]],
    galleryScale:[.72,.87,1], boardScale:[.72,1.01,1.28],
    motif:'gale', colour:0xcc7dff, light:4.1
  },
  lamassu: {
    ranks:[['The Lapis Gate',53,44],['The Alabaster Sepulchre',53,44],['The Black Gate',53,42]],
    boardScale:[.755,.767,.79], galleryScale:[.91,.967,1.096],
    motif:'gate', colour:0xffd17b, light:3.5
  },
  karkadann: {
    ranks:[['The Chainbreaker',42,63],['The Iron Steppe',58,64],['The Mountain Breaker',42,64]],
    firstBlood:true, boardScale:[.435,.47,.49], galleryScale:[.575,.61,.625],
    motif:'dust', colour:0xffac48, light:3.4
  },
  peri: {
    ranks:[["Morning Dew",58,25],["The Perfumed Garden",59,24],["The Last Spring",59,25]],
    galleryScale:[.82,.947,1.06], boardScale:[.85,1.065,1.258],
    motif:'moonwing', colour:0xbac9df, light:3.1
  },
  kraken: {
    ranks:[["The Deep",56,54],["The Sunken Fleet",54,54],["The Abyssal King",55,54]],
    galleryScale:[.79,.9,1], boardScale:[.87,1.055,1.21],
    motif:'tide', colour:0x4ae8ff, light:4.6
  },
  mushussu: {
    ranks:[['Kilnscale',60,45],['The Glazed Guard',59,40],['Warden of Ishtar',36,41]],
    firstBlood:true, boardScale:[.49,.655,.735], galleryScale:[.64,.82,.885],
    motif:'ishtar', colour:0x66bfff, light:3.9
  },
  bahamut: {
    ranks:[['The Lantern Below',44,44],['The Silver Tide',58,43],['The Eclipse',42,44]],
    firstBlood:true, boardScale:[.49,.54,.60], galleryScale:[.625,.667,.71],
    motif:'ruby', colour:0xff3946, light:3.25
  }
};

const forms=new Map();
for(const [id,finish] of Object.entries(finishes)){
  const scales=finish.boardScale || (id==='humbaba'?[.99,1.115,1.26]:[1,1.068,1.16]);
  forms.set(id,finish.ranks.map(([title,x,y],i)=>{
    const star=i+1, name=id+'-'+star;
    // The first sculpt is also the offline fallback for the higher ranks.
    const key=(finish.sky || finish.firstBlood) && star===1 ? id : 'ranks/nocturne/'+name;
    const folder=finish.firstBlood ? '../art/portraits/' : '../ranks/nocturne/';
    return {id,title,x,y,star,finish,scale:scales[i],key,
      echoKey:id==='nasnas'?'ranks/nocturne/'+name+'-echo':undefined,
      galleryKey:id==='fafnir'?'ranks/nocturne/'+name+'-gallery':undefined,
      image:new URL(folder+name+'.webp',import.meta.url).href};
  }));
}
export function nightForm(id,star=1){return forms.get(id)?.[star-1]}
