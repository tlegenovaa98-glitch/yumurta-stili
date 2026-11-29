# mix.py — sound for one episode: synthesized effects + a dark score under the ElevenLabs voice.
#   python mix.py <story_dir> <ep> <lang>
# Reads <story>/voice/<ep>_<lang>.mp3 and <story>/out/meta_<ep>_<lang>.json (flat/render.mjs --meta),
# writes <story>/voice/env_<ep>_<lang>.json (lip flap) and <story>/audio/mix_<ep>_<lang>.wav.
import sys, json, subprocess, pathlib
import numpy as np

SR = 48000
story, EP, LANG = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3]
meta = json.load(open(story / 'out' / f'meta_{EP}_{LANG}.json'))
DUR = meta['DUR']; N = int(DUR * SR)
rng = np.random.default_rng(int(EP) * 7 + (1 if LANG == 'en' else 0))

def load(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()
def save(p, x):
    st = np.stack([x[0], x[1]], 1) if x.ndim == 2 else np.stack([x, x], 1)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', str(p)], input=st.astype(np.float32).tobytes(), check=True)
def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    m = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 4); return np.fft.irfft(X * m, len(x))
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / max(d, 1e-4))
def fade(x, a=.05, b=.3):
    n = len(x); e = np.ones(n); ia, ib = int(a * SR), int(b * SR)
    if ia: e[:ia] = np.linspace(0, 1, ia)
    if ib: e[-ib:] *= np.linspace(1, 0, ib)
    return x * e
def put(buf, t, x, g=1.0):
    i = int(t * SR); j = min(len(buf), i + len(x))
    if 0 <= i < len(buf) and j > i: buf[i:j] += x[:j - i] * g
def noise(sec): return rng.standard_normal(int(sec * SR))
def sine(f, sec, ph=0): t = np.arange(int(sec * SR)) / SR; return np.sin(2 * np.pi * f * t + ph)
def norm(x, peak=1.0): m = np.max(np.abs(x)) or 1; return x / m * peak

# ------------------------------------------------------------------ effects (each returns a mono array)
def rain(sec):
    x = band(noise(sec), 1200, 9000) * .5 + band(noise(sec), 300, 1200) * .3
    t = np.arange(len(x)) / SR; return fade(norm(x, .5) * (.8 + .2 * np.sin(t * .7)), .4, .6)
def wind(sec):
    x = band(noise(sec), 80, 700); t = np.arange(len(x)) / SR
    return fade(norm(x, .6) * (.5 + .5 * np.sin(t * .45 + 1) ** 2), .6, .8)
def storm(sec): return rain(sec) * .7 + wind(sec) * .8
def waves(sec):
    x = band(noise(sec), 100, 2500); t = np.arange(len(x)) / SR
    return fade(norm(x, .6) * (.25 + .75 * np.clip(np.sin(t * 2 * np.pi / 4.2), 0, 1) ** 2), .5, .8)
def thunder(sec=3.5):
    n = int(sec * SR); x = np.cumsum(noise(sec)); x -= np.convolve(x, np.ones(2000) / 2000, 'same'); x = band(x, 20, 400)
    crack = band(noise(.25), 800, 8000) * env(int(.25 * SR), .002, .06)
    out = norm(x, 1) * env(n, .05, 1.1); out[:len(crack)] += crack * .8; return out
def hum(sec): return fade((sine(60, sec) * .5 + sine(120, sec) * .3 + band(noise(sec), 2000, 6000) * .02) * .25, .3, .5)
def step(): n = int(.18 * SR); return (sine(70, .18) * env(n, .002, .04) + band(noise(.18), 200, 2000) * env(n, .001, .02) * .5)
def steps(sec, gap=.45):
    out = np.zeros(int(sec * SR)); t = .1
    while t < sec - .2: put(out, t, step(), .8 + .2 * rng.random()); t += gap
    return out
def run(sec): return steps(sec, .24)
def chalk(sec=1.6):
    out = np.zeros(int(sec * SR))
    for k in range(3): s = band(noise(.35), 2000, 9000) * env(int(.35 * SR), .02, .2); put(out, .5 + k * .35, s, .35)
    return out
def bell(sec=3):
    n = int(sec * SR); return sum(sine(f, sec) * a for f, a in [(392, 1), (941, .5), (1340, .3), (1888, .15)]) * env(n, .003, .9) * .35
def motor(sec):
    t = np.arange(int(sec * SR)) / SR; x = np.sign(np.sin(2 * np.pi * 34 * t)) * .3 + band(noise(sec), 60, 400) * .6
    return fade(band(x, 30, 600) * .5 * (1 + .2 * np.sin(t * 9)), .5, .8)
def gulls(sec):
    out = np.zeros(int(sec * SR))
    for k in range(4):
        d = .45; t = np.arange(int(d * SR)) / SR; f = 1500 + 500 * np.sin(np.pi * t / d) - 300 * t
        put(out, .3 + k * .9 + rng.random() * .3, np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), .02, .2) * .12)
    return out
def clink(sec=1): out = np.zeros(int(sec * SR)); [put(out, .1 + k * .18, (sine(2600, .4) + sine(3900, .4) * .5) * env(int(.4 * SR), .001, .08) * .25) for k in range(2)]; return out
def ignite(sec=2.5):
    n = int(1.2 * SR); t = np.arange(n) / SR; sweep = band(noise(1.2), 200, 3000) * np.minimum(1, t / .4) * np.exp(-np.maximum(0, t - .4) * 3)
    out = np.zeros(int(sec * SR)); put(out, .1, sweep * .6); put(out, .1, (sine(90, 1.2) * env(n, .01, .5)) * .5); return out
def powerdown(sec=2):
    n = int(1.4 * SR); t = np.arange(n) / SR; f = 220 * np.exp(-t * 2.2) + 30
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.5) * .5
    out = np.zeros(int(sec * SR)); put(out, .05, band(noise(.05), 1000, 8000) * .6); put(out, .05, x); return out
def spark(sec=2):
    out = np.zeros(int(sec * SR))
    for k in range(40): put(out, rng.random() * sec * .9, band(noise(.02), 2500, 12000) * env(int(.02 * SR), .0005, .005), .5 * rng.random())
    return out
def static(sec):
    t = np.arange(int(sec * SR)) / SR; x = band(noise(sec), 900, 4500) * (.6 + .4 * np.sin(t * 13) * np.sin(t * 3.1))
    cr = np.zeros_like(x); [put(cr, rng.random() * sec, noise(.01), .8) for _ in range(int(sec * 25))]
    return fade(norm(x, .35) + band(cr, 1500, 8000) * .3, .1, .4)
def sting(sec=4):
    n = int(sec * SR); t = np.arange(n) / SR
    low = (np.sin(2 * np.pi * 46 * t) + .5 * np.sin(2 * np.pi * 92.5 * t)) * env(n, .005, 1.4)
    hi = (sine(740, sec) + sine(784, sec) * .8) * env(n, .3, 1.2) * .12
    return low * .7 + band(noise(sec), 40, 500) * env(n, .003, .3) * .5 + hi
def door(sec=1.6):
    n = int(.8 * SR); t = np.arange(n) / SR; cr = np.sin(2 * np.pi * np.cumsum(300 + 200 * t) / SR) * (.5 + .5 * np.sin(t * 90)) * env(n, .05, .4) * .15
    out = np.zeros(int(sec * SR)); put(out, .05, cr); put(out, .8, sine(60, .4) * env(int(.4 * SR), .002, .08) * .9); return out
def phone(sec):
    out = np.zeros(int(sec * SR)); t = .2
    while t < sec - 1: put(out, t, (sine(440, .8) + sine(480, .8)) * .08 * fade(np.ones(int(.8 * SR)), .02, .02)); t += 2.2
    return out
def paper(sec=1.2): n = int(.7 * SR); return np.concatenate([np.zeros(int(.1 * SR)), band(noise(.7), 1500, 8000) * env(n, .05, .25) * .5])
def pen(sec=2): out = np.zeros(int(sec * SR)); [put(out, .3 + k * .12, band(noise(.1), 2500, 8000) * env(int(.1 * SR), .01, .05), .25) for k in range(10)]; return out
def crash(sec=3): n = int(sec * SR); return band(noise(sec), 80, 5000) * env(n, .08, .9) * .9
def siren(sec):
    t = np.arange(int(sec * SR)) / SR; f = 700 + 180 * np.sin(2 * np.pi * .4 * t)
    return fade(np.sin(2 * np.pi * np.cumsum(f) / SR) * .05, .8, .8)
def heart(sec):
    out = np.zeros(int(sec * SR)); t = .1; b = lambda: sine(55, .25) * env(int(.25 * SR), .004, .07)
    while t < sec - .4: put(out, t, b(), .9); put(out, t + .22, b(), .6); t += .9
    return out
def whoosh(d=.5):
    n = int(d * SR); t = np.arange(n) / SR; x = noise(d)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR)
    lo = band(x, 200, 1200); hi = band(x, 1200, 6000); k = np.sin(np.pi * t / d)
    return (lo * (1 - t / d) + hi * (t / d)) * k ** 2 * .5
def laugh(sec): return np.zeros(int(sec * SR))

FX = dict(storm=storm, waves=waves, thunder=lambda s: thunder(), hum=hum, steps=steps, chalk=lambda s: chalk(), bell=lambda s: bell(),
          motor=motor, gulls=gulls, clink=lambda s: clink(), ignite=lambda s: ignite(), powerdown=lambda s: powerdown(), run=run,
          spark=lambda s: spark(), static=static, sting=lambda s: sting(), door=lambda s: door(), phone=phone, paper=lambda s: paper(),
          pen=lambda s: pen(), crash=lambda s: crash(), siren=siren, heart=heart, laugh=laugh)
GAIN = dict(storm=.55, waves=.45, thunder=.9, hum=.35, steps=.6, chalk=.5, bell=.6, motor=.5, gulls=.6, clink=.6, ignite=.8, powerdown=.8,
            run=.7, spark=.6, static=.45, sting=.9, door=.7, phone=.7, paper=.7, pen=.6, crash=.9, siren=.6, heart=.9, laugh=0)

starts = meta['starts'] + [DUR]
fx = np.zeros(N); amb = np.zeros(N)
OUTDOOR = {'exterior', 'seaView', 'pierNight', 'lampRoom'}
for i, shot in enumerate(meta['shots']):
    t0, t1 = starts[i], starts[i + 1]; d = t1 - t0
    if i > 0: put(fx, t0 - .25, whoosh(.5), .55)            # whip between shots
    if shot['set'] in OUTDOOR: put(amb, t0, storm(d + .4), .35)  # the storm under every outdoor / lamp-room shot
    for name in shot['sfx']:
        if name in FX: put(fx, t0 + (0 if name in ('storm', 'waves', 'motor', 'static', 'hum', 'steps', 'run', 'siren', 'heart', 'phone', 'gulls') else .05), FX[name](d + .3), GAIN[name])
# the radio voice crackles under quoted lines from the radio
for k in ('radio', 'alexei'):
    pass

# ------------------------------------------------------------------ score: low drone + pulse, rising toward the end
t = np.arange(N) / SR
root = 55.0
drone = (np.sin(2 * np.pi * root * t) * .5 + np.sin(2 * np.pi * root * 1.5 * t + 1) * .25 + np.sin(2 * np.pi * root * 2.4 * t + 2) * .12)
drone *= .6 + .4 * np.sin(2 * np.pi * t / 9) ** 2
pad = band(noise(DUR), 150, 900) * .15 * (.5 + .5 * np.sin(2 * np.pi * t / 13))
music = drone + pad
pulse = np.zeros(N); bt = .3; tempo = 1.1
while bt < DUR - .5:
    k = bt / DUR; put(pulse, bt, sine(48, .35) * env(int(.35 * SR), .004, .12), .4 + .6 * k); bt += tempo * (1 - .35 * k)
music += pulse
music += sum(np.sin(2 * np.pi * f * t) for f in (880, 1318.5)) * .015 * np.clip((t - DUR * .7) / (DUR * .3), 0, 1)  # high tension at the end
music = fade(norm(music, 1), 1.0, 1.5)

# ------------------------------------------------------------------ voice, envelope, ducking, master
voice = load(story / 'voice' / f'{EP}_{LANG}.mp3')
v = np.zeros(N); v[:min(N, len(voice))] = voice[:N]
fps = 24; hop = SR // fps
rms = np.array([np.sqrt(np.mean(v[i:i + hop] ** 2)) for i in range(0, N, hop)])
e = np.clip(rms / (np.percentile(rms[rms > 1e-4], 90) if np.any(rms > 1e-4) else 1), 0, 1)
json.dump({'fps': fps, 'v': [round(float(x), 3) for x in e]}, open(story / 'voice' / f'env_{EP}_{LANG}.json', 'w'))
act = np.repeat((e > .08).astype(float), hop)[:N]; act = np.convolve(act, np.ones(SR // 5) / (SR // 5), 'same')
duck = 1 - .45 * np.clip(act, 0, 1)
db = lambda x: 10 ** (x / 20)
vpk = np.max(np.abs(v)) or 1
mix = v / vpk * .9 + music * db(-19) * duck + fx * db(-12) + amb * db(-16) * duck
(story / 'audio').mkdir(exist_ok=True)
tmp = story / 'audio' / f'raw_{EP}_{LANG}.wav'; save(tmp, mix)
outp = story / 'audio' / f'mix_{EP}_{LANG}.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', 'loudnorm=I=-14:TP=-2:LRA=11', '-ar', str(SR), str(outp)], check=True)
tmp.unlink()
print('->', outp)
