# LOOP CUTTER for the Suno score (audio/music). Finds nothing itself: you give it the loop points.
#   python3 -I tools/audio/loop.py <in.mp3> <out.mp3> <a> <b> [start] [kbps] [preview.mp3]
# Writes [start..b) with the last CF seconds crossfaded (equal power) into the audio just before a, followed by
# 0.5 s from a. js/score.js then loops [dur-0.5-L, dur-0.5) with L = b - a. So the intro plays once, and the seam
# is the original audio at a. b is nudged (up to 40 ms) so the onsets line up, unless NOFINE=1. LUFS=-14 sets the level
# (with a limiter at -1 dBFS if needed). Needs ffmpeg and numpy.
# The loop points were found from Suno's beat map (audio-analysis), self-similarity of the spectrum and the onset
# envelope, and checked by Suno's listening agent on 22 s excerpts across each seam (all rated 9 or 10 of 10).
# The 29 Nov 2026 cuts (Suno song ids; the source mp3s are in /mnt/project-files/agora/music/suno/):
#   title   95749590-...  LUFS=-14 CF=.6           14.2293   123.1093
#   shop    0db224d6-...  LUFS=-14 CF=.6           23.475    118.515
#   battle  dddf623f-...  LUFS=-14 CF=.15          18.5227   122.7173
#   final   4c138357-...  LUFS=-14 CF=.3 NOFINE=1  27.65523  130.5704
#   victory 840b7efc-...  LUFS=-14 CF=.6           18.4827   103.6907
# render.py in.mp3 out.mp3 a b [start] [kbps] [preview.mp3]
import os
import sys, subprocess, numpy as np
SR=48000
def load(p):
    raw=subprocess.run(['ffmpeg','-v','error','-i',p,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True).stdout
    return np.frombuffer(raw,np.float32).reshape(-1,2).copy()
def enc(y,p,kbps,af=None):
    a=['-af',af] if af else []
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','2','-ar',str(SR),'-i','-']+a+['-ar','44100','-c:a','libmp3lame','-b:a',f'{kbps}k',p],input=y.astype(np.float32).tobytes(),check=True)
def lufs(y):
    r=subprocess.run(['ffmpeg','-nostats','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-af','ebur128','-f','null','-'],input=y.astype(np.float32).tobytes(),capture_output=True).stderr.decode()
    import re; return float(re.findall(r'I:\s+(-?[\d.]+) LUFS',r)[-1])
inp,out=sys.argv[1],sys.argv[2]; a=float(sys.argv[3]); b=float(sys.argv[4]); st=float(sys.argv[5]) if len(sys.argv)>5 else 0; kb=int(sys.argv[6]) if len(sys.argv)>6 else 128
x=load(inp); m=x.mean(1)
ia=int(a*SR); ib=int(b*SR)
# fine-align b to a (+-40 ms) on a fine onset envelope over 3 s windows either side of the seam
def onset(seg,h=128,n=1024):
    fr=np.lib.stride_tricks.sliding_window_view(seg,n)[::h]*np.hanning(n)
    L=np.log1p(np.abs(np.fft.rfft(fr,axis=1))[:,4:300]*10)
    return np.maximum(np.diff(L,axis=0),0).sum(1)
H=128; Wn=3*SR; R=0 if os.environ.get("NOFINE") else int(.04*SR)//H
ea=onset(m[ia-Wn:ia+Wn]); ea=(ea-ea.mean())/ea.std()
best=(-9,0)
for d in range(-R,R+1):
    eb=onset(m[ib+d*H-Wn:ib+d*H+Wn]); eb=(eb-eb.mean())/eb.std()
    c=float(np.mean(ea*eb))
    if c>best[0]: best=(c,d*H)
ib+=best[1]
print('xcorr %.3f shift %.1f ms'%(best[0],best[1]*1000/SR))
import os; cf=int(float(os.environ.get("CF",".15"))*SR); t=np.linspace(0,np.pi/2,cf)[:,None]
y=x[int(st*SR):ib].copy(); o=ib-int(st*SR)
y[o-cf:o]=x[ib-cf:ib]*np.cos(t)+x[ia-cf:ia]*np.sin(t)
y=np.concatenate([y,x[ia:ia+SR//2]])
# fade-in a few ms at file start if trimmed
if st>0:
    f=int(.01*SR); y[:f]*=np.linspace(0,1,f)[:,None]
T=float(os.environ.get('LUFS','0'))
if T:
    g=10**((T-lufs(y))/20); y=y*g; print('gain %.2f dB'%(20*np.log10(g)))
pk=np.abs(y).max()
AF='alimiter=limit=0.89:attack=4:release=80:level=0:latency=1' if pk>.89 else None
L=(ib-ia)/SR; print('L %.6f loopStart %.6f fileDur %.6f peak %.3f'%(L,(ia-int(st*SR))/SR,len(y)/SR,pk))
enc(y,out,kb,AF)
if len(sys.argv)>7:
    # preview: 12 s before the seam, then 10 s after it (as heard in-game)
    lo=len(y)-SR//2
    pv=np.concatenate([y[lo-12*SR:lo], y[lo-int(L*SR):lo-int(L*SR)+10*SR]])
    enc(pv,sys.argv[7],192)
