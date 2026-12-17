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
    ranks:[['Simurgh',54,49],['The Healing Feather',53,47],['Mother of the Mountain',48,45]],
    boardScale:[.7,.71,.856], galleryScale:[.725,.843,1.038],
    sky:true, motif:'prism', colour:0x48ffe2, light:3.15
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
    ranks:[['The Red Vigil',46,46],['The First Vault',46,48],['The Ossuary',49,55]],
    galleryScale:[.75,.855,1], boardScale:[.87,1,1.14],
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
    ranks:[["The Wanderer",53,57],["The Iron Steppe",54,57],["The Mountain Breaker",51,55]],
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
    ranks:[['Kilnscale',0,77],['The Glazed Guard',36,43],['Warden of Ishtar',100,5]],
    boardScale:[.86,1,1.14],motif:'ishtar',colour:0x66bfff,light:3.9
  }
};

const forms=new Map();
for(const [id,finish] of Object.entries(finishes)){
  const scales=finish.boardScale || (id==='humbaba'?[.99,1.115,1.26]:[1,1.068,1.16]);
  forms.set(id,finish.ranks.map(([title,x,y],i)=>{
    const star=i+1, name=id+'-'+star, strip=id==='mushussu';
    // The three birds share their first sculpt with the base roster and podium.
    const key=finish.sky && star===1 ? id : 'ranks/nocturne/'+name;
    return {id,title,x,y,star,finish,scale:scales[i],strip,key,
      echoKey:id==='nasnas'?'ranks/nocturne/'+name+'-echo':undefined,
      galleryKey:id==='fafnir'?'ranks/nocturne/'+name+'-gallery':undefined,
      image:new URL('../ranks/nocturne/'+(strip?id:name)+'.webp',import.meta.url).href};
  }));
}
export function nightForm(id,star=1){return forms.get(id)?.[star-1]}
export function rankPainting(form){
  const {strip,image,star,x,y}=form;
  // The three Ishtar forms share an illustration with unequal spacing.
  const size=strip?[440,380,305][star-1]+'% auto':'cover';
  const crop='background-size:'+size+';background-position:'+x+'% '+y+'%';
  return '<span class="nocturne-face rank-paint" aria-hidden="true"><i style="background-image:url('+image+');'+crop+'"></i></span>';
}
