# pauza_saat.py — word timings WITHOUT a speech model (when Whisper can't be downloaded).
#   python pauza_saat.py <voice.wav> <script.txt> <out.json>
# Same output as kelime_saat.py. How it works:
#   1. silences are found in the voice (10 ms frames, 30 dB under the loud speech level, >= 50 ms);
#   2. every punctuation mark of the script (sentence end, comma) is matched to one silence by dynamic programming:
#      the silence must lie near where the syllable count expects it, and longer silences win for sentence ends;
#   3. between two anchors the words share the time by their syllables (vowels) and letters, and every boundary
#      snaps to the quietest 10 ms frame within ±90 ms (the dip between two words).
# Sentence starts and ends are exact (they sit on real pauses); single words inside a phrase are within ~0.1 s.
import sys, json, re, subprocess
import numpy as np

wav, script, out = sys.argv[1], sys.argv[2], sys.argv[3]
SR = 24000
y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', wav, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                                 capture_output=True, check=True).stdout, np.float32)
hop = SR // 100
fr = np.sqrt(np.mean(y[:len(y) // hop * hop].reshape(-1, hop) ** 2, 1) + 1e-12)
db = 20 * np.log10(fr)
dbs = np.convolve(db, np.ones(3) / 3, mode='same')
quiet = db < np.percentile(db, 95) - 30
loud = np.where(~quiet)[0]
t0, t1 = loud[0] / 100, (loud[-1] + 1) / 100
sil, i = [], 0
while i < len(quiet):
    if quiet[i]:
        j = i
        while j < len(quiet) and quiet[j]: j += 1
        if j - i >= 5 and i / 100 > t0 and j / 100 < t1: sil.append((i / 100, j / 100))
        i = j
    else: i += 1

words = open(script, encoding='utf-8').read().split()
VOW = set('аеёиоуыэюяaeiouıöüâîûАЕЁИОУЫЭЮЯAEIOU')
def weight(w):
    letters = re.sub(r'[^\w]', '', w)
    v = sum(ch in VOW for ch in letters)
    return .1 + .6 * max(1, v) + .08 * len(letters)
wt = np.array([weight(w) for w in words]); cum = np.concatenate([[0], np.cumsum(wt)])
expect = lambda k: t0 + (t1 - t0) * cum[k] / cum[-1]          # time of the boundary after word k-1

# punctuation boundaries: after word k (k = index of the word carrying the mark)
B = [(k, 'end' if re.search(r'[.!?…]["»]?$', w) else 'comma') for k, w in enumerate(words[:-1]) if re.search(r'[.,!?;:…]["»]?$', w)]
INF = 1e18
nB, nS = len(B), len(sil)
dp = np.full((nB + 1, nS + 1), INF); dp[0, :] = 0; back = {}
for b in range(1, nB + 1):
    k, kind = B[b - 1]; e = expect(k + 1); skip = 9 if kind == 'end' else 2.5
    for s in range(0, nS + 1):
        best, arg = dp[b - 1, s] + skip, ('skip', s)            # this mark has no pause
        if s > 0:
            a, z = sil[s - 1]; m = (a + z) / 2
            c = ((m - e) / .9) ** 2 - (z - a) / .1 * (3 if kind == 'end' else .8)
            prev = dp[b - 1, :s].min(); ps = int(dp[b - 1, :s].argmin())
            if prev + c < best: best, arg = prev + c, ('take', ps)
        if s > 0 and dp[b, s - 1] < best: best, arg = dp[b, s - 1], ('carry', s - 1)
        dp[b, s] = best; back[b, s] = arg
anchors = {}                                                   # word index k -> (silence start, silence end)
b, s = nB, nS
while b > 0:
    how, ps = back[b, s]
    if how == 'carry': s = ps; continue
    if how == 'take': anchors[B[b - 1][0]] = sil[s - 1]
    b, s = b - 1, (ps if how == 'take' else ps)

# second pass: a comma is re-matched INSIDE its sentence, where the syllable count is far more precise
ends = sorted([-1] + [k for k, kd in B if kd == 'end' and k in anchors] + [len(words) - 1])
for k, kind in B:
    if kind != 'comma': continue
    a = max(e for e in ends if e < k); z = min(e for e in ends if e >= k)
    s0 = anchors[a][1] if a in anchors else t0; s1 = anchors[z][0] if z in anchors else t1
    e = s0 + (s1 - s0) * (cum[k + 1] - cum[a + 1]) / (cum[z + 1] - cum[a + 1])
    cand = [x for x in sil if s0 < x[0] and x[1] < s1]
    if cand: anchors[k] = min(cand, key=lambda x: abs((x[0] + x[1]) / 2 - e) - (x[1] - x[0]) * .8)
# segments between anchors; words share each segment by weight, boundaries snap to the quietest nearby frame
start = [0.0] * len(words); end = [0.0] * len(words)
cuts = [-1] + sorted(anchors) + [len(words) - 1]
for ci in range(len(cuts) - 1):
    a_k, b_k = cuts[ci] + 1, cuts[ci + 1]
    seg0 = anchors[cuts[ci]][1] if cuts[ci] in anchors else t0
    seg1 = anchors[b_k][0] if b_k in anchors else t1
    ws = wt[a_k:b_k + 1]; c = np.concatenate([[0], np.cumsum(ws)]) / ws.sum()
    bounds = [seg0 + (seg1 - seg0) * x for x in c]
    init = list(bounds)
    for q in range(1, len(bounds) - 1):
        f = int(round(init[q] * 100)); r = int(min(9, .35 * (init[q] - init[q - 1]) * 100, .35 * (init[q + 1] - init[q]) * 100))
        lo, hi = max(int(seg0 * 100) + 3, f - r), min(int(seg1 * 100) - 3, f + r)
        if hi > lo: bounds[q] = (lo + int(np.argmin(dbs[lo:hi + 1]))) / 100
    for q in range(1, len(bounds)): bounds[q] = max(bounds[q], bounds[q - 1] + .06)
    for n, k in enumerate(range(a_k, b_k + 1)): start[k], end[k] = bounds[n], bounds[n + 1]
res = [{'word': w, 'start': round(s_, 3), 'end': round(e_, 3)} for w, s_, e_ in zip(words, start, end)]
json.dump({'words': res, 'duration': round(len(y) / SR, 3)}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('silences:', [(round(a, 2), round(z - a, 2)) for a, z in sil])
print('anchored marks:', len(anchors), '/', nB, '| missing:', [words[k] for k, _ in B if k not in anchors])
print('OK', len(res), 'words', res[-1]['end'], 's,', round(len(res) / (t1 - t0), 2), 'words/s')
