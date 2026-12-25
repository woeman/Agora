#!/usr/bin/env python3
"""Cuts the three-star finishing films (bestiary/art/finishers/<id>.mp4) out of the 4-second clips they were made as.
  python3 -I tools/cut-finishers.py <folder of <id>.mp4 clips> [creature ...] [--webm folder]
Each is cut so that its blow falls at HIT and it runs to END (bestiary/js/finishers/stage.js), with its sound evened out.
--webm also writes VP9 copies for browsers without H.264, such as the Chromium that tools/finisher-shots.cjs uses.
A new creature needs its line in BLOW, here, and in bestiary/js/finishers/reels.js."""
import os,re,subprocess,sys
from concurrent.futures import ThreadPoolExecutor

# When the blow falls in the clip, in seconds, read off the pictures by eye. No earlier than HIT.
BLOW=dict(x.split(':') for x in """
  anzu:1.9 girtablilu:1.6 humbaba:1.75 kusarikku:1.75 lamassu:1.6 mushussu:1.7
  pazuzu:1.55 tiamat:1.58 ammit:2.1 huma:1.92 karkadann:1.7 peri:1.75
  simurgh:1.9 whitediv:1.6 zahhak:1.7 bahamut:1.75 falak:1.85 manticore:2.05
  garuda:1.68 ghoul:1.88 ifrit:1.58 marid:1.65 nasnas:1.55 fafnir:1.5
  jormungandr:1.85 kraken:1.45 apep:1.78 draugr:1.5 fenrir:1.88 sphinx:1.92
  banshee:1.5 sleipnir:1.4 anansi:1.85 bennu:1.9 buffalo:1.55 jackal:1.92
  mummy:1.9 scarab:1.8 ijapa:1.75 ninki:1.42 sasabonsam:1.75 grootslang:1.55
  hai-uri:1.7 kholumolumo:2.05 roc:2.05 djinn:1.75 sobek:1.8
""".split())
HIT,END=1.2,2.3
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','bestiary','art','finishers')
args=sys.argv[1:];webm=None
if '--webm' in args:i=args.index('--webm');webm=args[i+1];del args[i:i+2]
if not args:sys.exit(__doc__)
clips,only=args[0],args[1:]

def cut(name):
    start=max(0,float(BLOW[name])-HIT);out=f'{OUT}/{name}.mp4'
    part=['-ss',f'{start:.3f}','-i',f'{clips}/{name}.mp4','-t',str(END+.05)]
    heard=subprocess.run(['ffmpeg','-hide_banner','-nostats',*part,'-vn','-af','ebur128','-f','null','-'],capture_output=True,text=True).stderr
    gain=max(-6,min(14,-15-float(re.findall(r'I:\s+(-?[\d.]+) LUFS',heard)[-1])))
    sound=f'volume={gain:.1f}dB,alimiter=limit=.89:level=false,afade=t=in:d=0.04,afade=t=out:st={END-.3:.2f}:d=0.3'
    subprocess.run(['ffmpeg','-loglevel','error','-y',*part,'-vf','scale=1280:720:flags=lanczos,fps=24,format=yuv420p',
        '-c:v','libx264','-profile:v','high','-preset','slow','-crf','25','-maxrate','4200k','-bufsize','4200k','-g','24','-map_metadata','-1',
        '-af',sound,'-c:a','aac','-ar','44100','-ac','2','-b:a','112k','-movflags','+faststart',out],check=True)
    if webm:subprocess.run(['ffmpeg','-loglevel','error','-y','-i',out,'-c:v','libvpx-vp9','-b:v','4M','-deadline','realtime','-cpu-used','6','-g','24','-c:a','libopus',f'{webm}/{name}.webm'],check=True)
    return os.path.getsize(out)

os.makedirs(OUT,exist_ok=True)
if webm:os.makedirs(webm,exist_ok=True)
sizes=list(ThreadPoolExecutor(3).map(cut,only or BLOW))
print(f'{len(sizes)} films, {sum(sizes)/1e6:.1f} MB')
