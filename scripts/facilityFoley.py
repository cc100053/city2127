"""Rebuild Tidal facility stems from the local CC0 shortlist. No runtime Python dependency.
python3 scripts/facilityFoley.py [Q01C ...]   # numpy, scipy, soundfile and ffmpeg
"""
import os
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

RATE = 44100
ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(os.getenv("CITY2127_EVIDENCE_ROOT", Path.home() / "city2127-evidence")) / "sound-cc0-candidates"
DEST = ROOT / "asset/sound/facilities"
TAU = np.pi * 2


def clock(seconds):
    return np.arange(round(RATE * seconds)) / RATE


def band(x, lo, hi):
    return signal.sosfilt(signal.butter(3, [lo, hi], 'bandpass', fs=RATE, output='sos'), x, axis=0)


def unit(x):
    return x / max(np.sqrt(np.mean(x * x)), 1e-8)


def edge(t, attack, release):
    return np.sin(np.minimum(1, np.minimum(t / attack, (t[-1] - t) / release)) * np.pi / 2)**2


def phase(freq):
    return np.cumsum(freq) * TAU / RATE


# Emphasise the dominant material in each location. Values are (Hz, octave
# width, dB) for the body, clearances and reflections, before level matching.
COLOUR = {
    'Q01A': [(744, .74, 5), (215, 1, -5)],            # induction motor
    'Q01B': [(315, 1, 7), (1090, 1, -6), (3180, .9, 3)],  # hull vs shore
    'Q01C': [(158, 1, 4), (714, 1, -5), (2540, 1, 5)],
    'Q02A': [(1650, 1.5, 6), (421, 1.4, -5)],        # spray
    'Q02B': [(2280, .82, 4)],
    'Q02C': [(110, 1, -4), (235, .88, 4), (3900, 1.3, 5)],
    'Q03A': [(119, .9, 6), (850, 1.25, -5), (4070, 1, 4)],
    'Q03B': [(190, .76, 4), (756, 1.4, -6)],
    'Q03C': [(440, 1.1, 4), (1540, .9, 4)],
    'Q04A': [(147, .7, 4), (442, .85, -5), (1020, .7, 6)],
    'Q04B': [(567, 1, -7), (2390, .93, 5)],
    'Q04C': [(519, .92, 5), (1800, .9, 4)],           # voices and dishes
    'Q05A': [(199, .93, 7), (957, 1.6, -7)],
    'Q05B': [(828, 1.1, 4), (3420, .92, -4)],
    'Q05C': [(260, 1.7, -6), (3660, 1.32, 5)],
    'Q06A': [(110, 1.22, 3), (387, 1.2, -5)],
    'Q06B': [(360, .86, 5), (168, .9, -6)],
    'Q06C': [(1440, 1, 5), (526, .9, -6)],
    'Q07A': [(80, 1.3, -7), (416, .65, 4), (1630, 1.25, 6)],
    'Q07B': [(170, .92, 6), (684, 1.5, -7)],
    'Q07C': [(195, .85, 4), (625, .93, -5), (3740, 1.4, 4)],
    'Q08A': [(523, .7, 6), (1047, .72, 4), (222, 1, -5)],
    'Q08B': [(339, .96, -4), (1000, 1, 4), (2710, .8, 5)],
    'Q08C': [(895, .86, 6), (193, 1.2, -6)],
    'Q09A': [(125, .88, 5), (313, 1, -5), (714, .84, 4)],
    'Q09B': [(300, .88, 5), (1130, 1.2, -4)],
    'Q09C': [(171, 1, -4), (588, .7, 5), (1380, .82, 5)],
}


class Stage:
    def __init__(self, name):
        self.name = name
        self.rng = np.random.default_rng(int(name[1:3]) * 100 + ord(name[-1]))
        self.mix = np.zeros((RATE * 20, 2))

    def put(self, at, x, level, pan=0, attack=.002, release=.012):
        start = round(at * RATE)
        if start >= len(self.mix):
            return
        t = np.arange(len(x)) / RATE
        if isinstance(pan, tuple):
            pan = np.linspace(*pan, len(x))
        angle = (np.asarray(pan) + 1) * np.pi / 4
        stereo = np.stack([np.cos(angle), np.sin(angle)], axis=-1)
        audio = unit(x)
        if audio.ndim == 1:
            audio = audio[:, None]
        y = audio * (level * edge(t, attack, release))[:, None]
        dest = self.mix[start:start + len(x)]
        dest += (y * stereo)[:len(dest)]

    def air(self, at, dur, lo, hi, level, pan=0, attack=.03, release=.15, mod=1):
        x = band(self.rng.normal(size=round(RATE * dur)), lo, hi)
        self.put(at, x * mod, level, pan, attack, release)

    def take(self, number, start, at, dur, level, rate=1, pan=0, lo=65, hi=13500, fade=.22):
        path = next(SOURCE.rglob(f"fs_{number}_*.mp3"))
        with sf.SoundFile(path) as f:
            f.seek(round(start * f.samplerate))
            x = f.read(round(dur * f.samplerate * rate), always_2d=True)
            assert len(x) >= dur * f.samplerate * rate - 2, path
        self.put(at, band(signal.resample(x, round(dur * RATE)), lo, hi), level, pan, fade, fade)

    def contact(self, at, f, level, decay, pan, modes, hardness=.4):
        # Independently damped resonant modes plus the short broadband contact.
        t = clock(decay * 1.4)
        x = np.zeros_like(t)
        for i, ratio in enumerate(modes):
            if f * ratio < 18000:
                x += np.sin(TAU * f * ratio * t) * np.exp(-(5 + i * .92) * t / decay) / (1 + i * .58)
        x += self.rng.normal(size=len(t)) * hardness * np.exp(-t / .002)
        self.put(at, x, level, pan, .00032, .006)

    def finish(self, room, reflections):
        # Each location has its own early reflections and decay. No shared hall send.
        x = band(self.mix, 62, 16000)
        for channel in range(2):
            t = clock(room)
            ir = band(self.rng.normal(size=len(t)), 180, 5400) * np.exp(-7 * t / room)
            ir[:round(.014 * RATE)] = 0
            ir /= np.linalg.norm(ir)
            for delay, amp in reflections:
                ir[round(delay * RATE * (1 + .02 * channel))] += amp
            x[:, channel] += .31 * signal.fftconvolve(x[:, channel], ir)[:len(x)]
        # Log-frequency bell response; a short linear-phase FIR keeps contacts aligned.
        bins = np.linspace(0, RATE/2, 2049)
        db = np.zeros_like(bins)
        for centre, width, gain in COLOUR[self.name]:
            db += gain * np.exp(-2.773 * (np.log2(np.maximum(1, bins)/centre)/width)**2)
        taps = signal.firwin2(2049, bins, 10**(db/20), fs=RATE)
        x = signal.fftconvolve(x, taps[:, None], mode='same', axes=0)
        # Match the first ten seconds with a treble shelf, then soft peak control.
        shelf = signal.sosfilt(signal.butter(2, 1650, 'highpass', fs=RATE, output='sos'), x, axis=0)
        ref = (x + .55 * shelf)[:RATE * 10]
        x *= .045 / np.sqrt(np.mean(ref**2))
        x = .47 * np.tanh(x / .47) * edge(clock(20), .025, .28)[:, None]
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2',
                        '-i', '-', '-b:a', '128k', str(DEST / (self.name + '.mp3'))], input=x.astype('<f4').tobytes(), check=True)
        print(self.name, round(20 * np.log10(np.std(x[:10 * RATE])), 1), flush=True)


TIMBER = [1, 2.74, 5.36, 8.93]
STEEL = [1, 1.41, 2.17, 3.89, 5.62, 8.8]
CLAY = [1, 1.62, 2.85, 4.64]
RUBBER = [1, 1.18, 2.7]


def render(name):
    s = Stage(name)
    put, take, air, hit = s.put, s.take, s.air, s.contact
    rng = s.rng
    room, walls = .36, []
    if name == 'Q01A':
        # Pod bay. Opposed electromagnets catch, pause, then catapult the capsule.
        take(365814, 0, 0, 2.7, .48, 1.19, (-.8, .68))
        t = clock(2.4)
        put(1.1, signal.sawtooth(phase(114 + 95 * (1 - t / 2.4)**2), .6) * (1 + .5*np.sin(119*t)), .3, (.6, 0), .38, .09)
        for at, side in [(3.49, -.52), (3.62, .52)]:
            hit(at, 207, .57, .28, side, STEEL)
            air(at, .16, 820, 4800, .44, side, .003, .13)
        air(4.5, 1.8, 1340, 4700, .18, (0, -.4), .2, .85)
        take(713593, .22, 6.18, 4.1, .88, .84, (-.66, .94), fade=.14)
        room, walls = .81, [(.056, .84), (.11, .41)]
    elif name == 'Q01B':
        # Narrow canal. Hull slap, rubber fender flex, ropes tapping the pontoon.
        take(546679, .15, 0, 19.9, .46, .94, -.12)
        take(517678, 137, 2.45, 16, .21, 1, .6, lo=600)
        take(546679, 64.5, .69, 2.5, .87, 1.35, (.72, -.52), fade=.15)
        for at in [3.89, 4.18, 7.31, 12.9, 17.2]:
            t = clock(.47)
            put(at, signal.sawtooth(phase(197 + 126*np.sin(6*t)**3), .89) * (1+.6*np.sin(88*t)), .22, -.56, .08, .29)
            hit(at, 125, .37, .35, -.54, RUBBER)
        room, walls = 1.4, [(.083, .65)]
    elif name == 'Q01C':
        # A submerged approach gives way to a train recorded from the trackside.
        take(451723, 8, 0, 1.22, .51, .72, -.48, hi=325, fade=.18)
        take(546679, 64.4, .76, 2.75, .81, 1.52, (-.5, .72), lo=380, fade=.1)
        take(534502, .02, .96, 4.42, .92, 1.54, (-.85, .91), fade=.16)
        for i in range(5):
            for delay in [0, .088]:
                hit(1.2 + .51*i + delay, 174-i*6, .53, .145, -.6+.31*i, STEEL, .95)
        take(469598, 91, 4.03, 6.1, .29, .97, .46, hi=1600, fade=.54)
        take(208074, 51, 4.1, 15.8, .15, hi=3700)
    elif name == 'Q02A':
        # Each fall has a different cavity, drop height and paddle rotation.
        for i in range(4):
            t = clock(20)
            rate = .84 + .19*i
            gate = (.3 + .7 * np.maximum(0, np.cos(TAU*(t*rate-i*.23)))**2)
            gate *= .58 + .42*np.cos(.8*t-.37*i)
            air(i*.49, 20, 145+160*i, 680+940*i, .36, -.76+.5*i, .38, .28, gate)
            for at in np.arange(.2+i*.49, 20, 1/rate):
                hit(at, 118+27*i, .125, .23, -.76+.5*i, TIMBER)
        take(546679, 18, 3.7, 16.2, .24, 1.75, hi=2050)
    elif name == 'Q02B':
        # Four optical fibres inside the flower, granular refraction after each focus.
        for i, at in enumerate(np.arange(1.3, 20, 1.2)):
            p = (-1)**i * .81
            t = clock(.3)
            put(at-.3, np.sin(TAU*(530*t + 2500*t**3)) * np.sin(72*t)**4, .28, (p, 0), .265, .018)
            for k, f in enumerate([1568, 2352, 3136, 4704]):
                t = clock(.89)
                put(at+k*.031, np.sin(TAU*f*t + .5*np.sin(97*t))*np.exp(-5*t), .19/(k+1)**.6, (0, p*(-1)**k))
            take(361704, .31, at+.052, 1, .1, 1.3+i%3*.2, -p, lo=3200)
        room = 1.75
    elif name == 'Q02C':
        # Plasma: a pair of unstable oscillators lock, discharge and go quiet.
        for at in np.arange(.6, 20, 3.6):
            for p in [-1, 1]:
                t = clock(1.4)
                ph = phase(124 + p * 57*(1-t/1.4) + 54*t*t)
                put(at, np.sin(ph+3*np.sin(2.73*ph)) * np.sign(np.sin(phase(7+18*t*t))), .28, (.94*p, 0), 1.18, .025)
            t = clock(1.35)
            put(at+1.4, np.tanh(2.5*np.sin(phase(79+246*np.exp(-18*t))))*np.exp(-3.8*t), .46)
            for j in range(26):
                air(at+1.4+rng.random()**2*1.03, .045, 1200, 8800, .14, rng.uniform(-.68,.68), .0004, .043)
        room, walls = .84, [(.095, .83), (.174, .48)]
    elif name == 'Q03A':
        # Steel drawer bearings decelerate, weight transfers, then tread over paving.
        take(187738, 26, .04, 2, .45, 1.47, .22, lo=390, fade=.12)
        for j in range(15):
            hit(.12+.068*j+.004*j*j, 475-j*11, .19, .091, .35-.023*j, STEEL)
        for at in [2, 2.082, 2.23]:
            hit(at, 103, .59, .3, -.16, RUBBER, .95)
        t = clock(5.1)
        air(5, 5.1, 160, 1550, .42, (.48, -.89), .38, 1.52, .65+.35*np.sin(phase(5+3*t)))
        for at in [5.42,6.73,7.68,8.45,9.1]:
            for dt in [0,.19]:
                hit(at+dt, 132, .18, .12, -.29, RUBBER)
    elif name == 'Q03B':
        # The shell nests, releases a pressure seal, and unrolls a woven floor.
        take(236291, .72, 0, 5.1, .27, 1.17, (.74, -.52), hi=720)
        for at in [.58, 1.62, 2.66, 3.7]:
            t = clock(.27)
            put(at, np.sin(TAU*611*t)*np.sin(np.pi*t/.27)**3, .104, -.4, .04, .055)
        hit(5, 147, .58, .52, -.42, RUBBER)
        air(5.08, .79, 1720, 6100, .36, (-.4, .5), .012, .59)
        for i in range(24):
            hit(5.55+.074*i, 344-5*i, .23, .13, -.61+i*.054, TIMBER)
        air(5.6, 1.9, 430, 2090, .28, (.6, -.38), .26, .65)
        hit(7.51, 196, .43, .24, .52, TIMBER)
    elif name == 'Q03C':
        # Street arrival under the canopy. Door leaves part around a two-note welcome.
        take(159156, 7.8, 0, 4.17, .59, .96, (.75, .1), hi=2700)
        air(3.85, .89, 665, 5050, .33, (.06, -.44), .06, .6)
        for at, f in [(4, 659), (4.33, 494)]:
            t = clock(.76)
            put(at, np.sin(TAU*f*t + .81*np.sin(TAU*2*f*t))*np.exp(-4*t), .226, .45, .011)
        take(75248, 34, 4.52, 15.38, .27, hi=2700, fade=.85)
        for j in range(7):
            hit(5.18+j*.42, 143+j*7, .19, .12, .6-.14*j, RUBBER)
        room, walls = .68, [(.047,.71)]
    elif name == 'Q04A':
        # A solitary room high above the city. Bowed tension on the long stays.
        take(459981, 1.38, 0, 19.95, .36, .88, -.37, hi=1700)
        for i, at in enumerate([.18, 3.9, 8.6, 14.4]):
            t = clock(4.7)
            ph = phase(147 + 1.6*np.sin(5*t) + .76*np.sin(2.7*t))
            x = sum(np.sin(k*ph + rng.random()*6) * np.sin(.67*t + k)**6/k**.35 for k in [1, 3, 5, 7, 11])
            put(at, x, .19, (-1)**i*.69, 1.34, 2.14)
        for at in [1.77, 6.2, 16.5]:
            hit(at, 482, .079, 1.25, -.36, STEEL)
    elif name == 'Q04B':
        # Garden. Irregular little leaves, two birds answering from opposite terraces.
        for i in range(360):
            at = rng.uniform(0, 20)
            d = rng.uniform(.045, .32)
            air(at, d, rng.uniform(1400,3700), 9200, .14*(.65+.35*np.cos(2*at)), np.sin(at)*.72, d*.27, d*.56)
        for start, side in [(.35,.7),(2.59,-.6),(6.72,.36),(10.83,-.5),(16.2,.72)]:
            for j in range(3 if side > 0 else 2):
                t = clock(.19)
                f = 1980 + 525*side + 515*np.sin(22*t+j*.41) + 62*np.sin(143*t)
                put(start+.267*j, np.sin(phase(f)), .145, side, .032, .117)
        air(0, 20, 270, 890, .068, -.19, .32, .62)
    elif name == 'Q04C':
        # Table for many. Porcelain foot rings, cutlery and a chair pulled out.
        take(432331, 4.3, 0, 19.98, .43, hi=3400)
        for at, p in [(.38,-.5),(1.72,.6),(4.31,-.22),(6.6,.26),(9.3,.67),(12.4,-.18),(17.5,-.69)]:
            f = rng.uniform(880,1430)
            hit(at, f, .17, .62, p, CLAY, .19)
            hit(at+.096, f*1.52, .118, .33, p, STEEL)
            hit(at+.4, 284, .14, .18, p, TIMBER)
        for i in range(19):
            hit(2.65+.022*i+.0004*i*i, 165+i*4, .086, .088, .3, TIMBER)
        room, walls = .58, [(.019,.67),(.032,.54)]
    elif name == 'Q05A':
        # Stacked axial fans. Three blade-pass rates; the top vent opens to the sky.
        for j in range(3):
            t = clock(20-j*.85)
            f = (33+8*j) * (1-.6*np.exp(-1.32*t)+.024*np.sin(1.74*t+j))
            ph = phase(f)
            blades = (1+np.cos(ph))**3
            x = band(rng.normal(size=len(t)), 106+j*55, 880+j*460)
            put(.85*j, x*(.32+.3*blades)+.16*np.sin(5*ph), .31, (j-1)*.57, 1.17, .52)
        for at in [3.48, 8.68, 13.43, 17.42]:
            air(at, 2.18, 470, 4690, .42, (-.3,.58), .84, 1.21)
    elif name == 'Q05B':
        # Leaf pores open together, droplets coalesce, then fall into shallow water.
        for at in np.arange(0,20,5):
            air(at+.26, 2.42, 3220, 11200, .24, (-.76,.63), .99, 1.27)
            for i in range(16):
                t = clock(.103)
                f = rng.uniform(530,1780)
                bubble = np.sin(TAU*f*(t+2.22*t*t))*np.exp(-48*t)
                put(at+1.25+i*.069+.008*i*i, bubble, .185, rng.uniform(-.86,.86), .001, .05)
            air(at+2.04, 1.94, 400, 1120, .11, .2, .34, .85)
    elif name == 'Q05C':
        # Brittle ice nucleation in bursts, then a snowfall muffling the fountain.
        for at in [0,4.58,9.73,15.58]:
            air(at, 1.52, 320, 2300, .35, .14, .89, .52)
            for j in range(126):
                u = rng.random()
                hit(at+.63+3.7*u*u, rng.uniform(1470,5440), .126*(1-.62*u),
                    rng.uniform(.022,.144), rng.uniform(-.94,.94), [1,1.21,1.92], 1.2)
            air(at+1.65, 2.92, 140, 490, .23, (-.56,.66), .64, 1.63)
        room = .14
    elif name == 'Q06A':
        # Ratchet teeth accelerate then slow to a stop. Cut the storm off as the seal closes.
        take(459981, 26.4, 0, 4.42, .53, 1, .16, lo=210, fade=.135)
        for i in range(28):
            u = (i+.5)/28
            at = .4 + 4*np.arccos(1-2*u)/np.pi
            hit(at, 117 + 4*(i%3), .4, .126, 1.38*u-.69, STEEL, .76)
        take(187738, 25.9, .4, 4, .35, .56, (-.45,.58), hi=870)
        for t, p in [(4.4,-.48),(4.53,.48)]:
            hit(t, 96, .7, .68, p, [1,1.27,2.42,3.1,5.1,8.4], 1.22)
        air(4.61, .73, 980, 5690, .33, .1, .023, .65)
        air(5.15, 14.84, 127, 374, .068, 0, .62, 1.61)
        room, walls = .48, [(.032,.75)]
    elif name == 'Q06B':
        # Tidal lift. Thick piling groans suspended above an incoming surge.
        take(208074, 25, .25, 19.7, .29, .77, -.2, hi=1420)
        take(546679, 62.48, .5, 7, .58, .58, (.43,-.48), fade=1.15)
        for j, at in enumerate([.91,2.41,4.13,5.68,9.14,14.71,18.45]):
            # Stick-slip along the guide, with a hollow wood response.
            for i in range(19):
                hit(at+.015*i+.00094*i*i, 91+j*3+i, .162, .112, (-1)**j*.57, TIMBER, .08)
        hit(6.5, 142, .42, .77, -.26, TIMBER)
        room, walls = .92, [(.081,.59)]
    elif name == 'Q06C':
        # Moving vortex: turbulent core occluded every half-turn, rotating in stereo.
        t = clock(20)
        ph = phase(.34+.18*np.sin(.94*t)**2)
        for j in range(3):
            a = ph+j*2.094
            src = band(rng.normal(size=len(t)), 130+260*j, 1830+j*1600)
            put(0, src*(.11+(.5+.5*np.cos(a))**5), .36, .91*np.sin(a), .35, .82)
        put(0, np.sin(phase(257+46*np.sin(ph))) * (.5+.5*np.cos(ph))**8, .16, .9*np.sin(ph), .2, .64)
    elif name == 'Q07A':
        # Lift relay, cable spool, comb-like floor gaps and the car slowing at the head.
        for at in [.46,.54,9.22]:
            hit(at, 395, .32, .19, -.35, STEEL)
        take(469598, 86.49, .54, 8.75, .29, .96, (-.68,.62), hi=1200)
        for j in range(11):
            at = 1.14 + .68*j + .29*np.sin(.52*j)
            air(at, .235, 590, 2980, .42, (.46,-.53), .066, .142)
            hit(at+.085, 585+j*42, .106, .273, .38, [1,2.01,4.07], .15)
        t = clock(8.76)
        put(.52, np.sin(phase(283+136*np.sin(np.pi*t/8.76))) * (.72+.28*np.sin(73*t)), .112, (.5,-.22), .75, .93)
        room, walls = 1.96, [(.068,.76),(.136,.49),(.204,.33)]
    elif name == 'Q07B':
        # Quiet courtyard. Footfalls each return from the opposite wall with a distinct slap.
        take(316781, 64, 0, 19.97, .19, hi=980)
        for j, at in enumerate([.22,.81,1.47,2.02,3.68,4.26,4.86,6.1,6.69,7.44,11.42,12.06,16.1,16.55]):
            p = .57*np.sin(.68*j)
            hit(at, 151+16*(j%2), .26, .141, p, RUBBER)
            air(at+.048,.158,720,3620,.16,p,.014,.128)
            hit(at+.137, 184, .13, .17, -p, RUBBER)
        for at in [2.63, 8.02, 13.71]:
            air(at,.85,135,1050,.28,(.59,-.48),.2,.18)
            hit(at+.84, 228,.31,.24,-.47,TIMBER)
        room, walls = 2.37, [(.092,.98),(.188,.67),(.274,.47)]
    elif name == 'Q07C':
        # The four props stop on contact; the camera then enters a cafe.
        t = clock(3.42)
        for j in range(4):
            ph = phase(91+3*j + 4*np.sin(8*t+j) - 24*np.maximum(t-2.47,0)**2)
            put(0, np.sin(2*ph)+.39*np.sin(4*ph)+.23*np.sin(7*ph), .174, (j-1.5)*.49, .29, .12)
        hit(3.4, 97, .79, .53, 0, [1,1.42,2.44,3.27,4.2], 1.32)
        air(3.46,.48,240,2300,.57,(0,.86),.012,.41)
        take(315880, 23, 4, 15.98, .39, hi=4890)
        for at in [5.57, 8.86, 14.83]:
            air(at, 1.14, 2310, 8510, .22, -.59, .087, .26)
            hit(at+1.08, 1260, .146, .26, -.61, CLAY)
    elif name == 'Q08A':
        # Firebox and molten glass. Low combustion with tiny random cracks under a rubbed rim.
        t = clock(20)
        flutter = .6+.32*np.sin(17*t)+.22*np.sin(37*t)+.15*np.sin(91*t)
        air(0,20,85,480,.43,0,.41,.41,flutter)
        for i in range(90):
            at = rng.uniform(.08,19.96)
            air(at,.054,891,4710,rng.uniform(.16,.47),rng.uniform(-.79,.79),.001,.052)
        for at in [.72,6.2,12.65]:
            t = clock(5.68)
            for f in [523,525,1049]:
                put(at,np.sin(TAU*f*t+.58*np.sin(33*t)),.103,(.42,-.42),2.18,2.68)
        room = 1.12
    elif name == 'Q08B':
        # Pick-and-place arm, a clamped slat, optical inspection and a wheeled cart.
        for at, dur, f in [(.5,1.52,176),(2.24,1.65,296),(4.55,1.14,168)]:
            t = clock(dur)
            ph = phase(f * (.37 + np.sin(t*np.pi/dur)**.41))
            put(at,band(signal.sawtooth(ph,.7),133,2640),.21,(-.7,.38),.13,.21)
            hit(at+dur,341,.29,.105,.38,STEEL)
        for i in range(5):
            hit(4+.041*i, 2030+470*i, .134, .065, -.52+.26*i, [1,1.05], .08)
        hit(4.5,181,.43,.31,.41,TIMBER)
        for i in range(10):
            for dt in [0,.087]:
                hit(8.5+.36*i+dt, 346,.235,.11,.057*i,STEEL,.96)
        room, walls = .69, [(.047,.66)]
    elif name == 'Q08C':
        # Fibres pulling apart in short clusters that spiral from centre to edge.
        for j, at in enumerate([.15,.77,1.98,3.61,4.42,5.05,6.84,8.46,11.2,13.28,15.7,18.8]):
            p = np.cos(1.7*j)*.78
            for i in range(32):
                f = rng.uniform(230,930)
                t = clock(.062)
                x = np.sin(TAU*f*(t+2.3*t*t))*np.exp(-74*t)
                put(at+.74*rng.random()**2, x, rng.uniform(.066,.26), p+rng.uniform(-.13,.13),.0005,.016)
            air(at,.81,428,2358,.21,p,.23,.57)
        air(0,20,96,249,.06,0,.38,.84)
        room = .09
    elif name == 'Q09A':
        # Hinged stands, festival drum call and a reply across the seating.
        for at, p in [(1.45,-.65),(2.25,.63)]:
            for i in range(13):
                hit(at-.95+i*.073, 368-13*i, .18, .17, p, TIMBER)
            hit(at,128,.6,.51,p,TIMBER)
        take(315880, 72, 1.51, 18.48, .32, hi=5500, fade=1.2)
        for at, strength in [(2.84,1),(3.22,.36),(3.4,.44),(3.86,.9),(5.73,.79),(6.11,.33),(6.29,.54),(6.75,1),(11.6,.77),(12.02,.44),(12.42,.75)]:
            p = -.43 if at < 5 else .53
            t = clock(.86)
            ph = phase((93 if at < 5 else 127) + 65*np.exp(-32*t))
            put(at,(np.sin(ph)+.56*np.sin(1.59*ph)+.4*np.sin(2.15*ph))*np.exp(-7*t),.39*strength,p,.0007)
            air(at,.084,1270,3640,.33*strength,p,.001,.079)
        room, walls = 1.32, [(.13,.66)]
    elif name == 'Q09B':
        # Pneumatic stage, then each row's five actual panel arrivals, outside in.
        air(.5,1.52,530,4760,.34,(.46,0),.26,.18)
        hit(2,113,.61,.34,0,RUBBER)
        for i in range(8):
            t = 3+.7*i
            air(t-.55,.54,285,1060,.23,0,.14,.21)
            for j, p in enumerate([-.8,.8,-.4,.4,0]):
                hit(t-.4+.1*j, 169+17*i+6*j, .24 if j < 4 else .41, .226, p,TIMBER,.69)
        room, walls = 1.48, [(.077,.72)]
    elif name == 'Q09C':
        # Winch drum, the carrier settling on the cradle, forks pulling across corrugations.
        take(451723,10,0,7.3,.4,.52,(-.55,.46),hi=394)
        for i in range(37):
            hit(.3+.097*i, 592-5*i,.123,.075,-.37,STEEL,.84)
        hit(4,103,.67,.54,-.17,STEEL,.71)
        for i in range(16):
            hit(4.13+.19*i, 184+4*(i%3),.22,.19,-.5+.07*i,STEEL)
        for at in [7.3,7.48]:
            hit(at,162,.56,.35,.48,STEEL,1.05)
        take(333515,.74,7.53,3.84,.31,.62,(.51,-.81),hi=2300)
        room, walls = .92, [(.061,.63),(.12,.5)]
    else:
        raise ValueError(name)
    s.finish(room, walls)


if __name__ == '__main__':
    DEST.mkdir(parents=True, exist_ok=True)
    for site in sys.argv[1:] or [f'Q0{i}{letter}' for i in range(1,10) for letter in 'ABC']:
        render(site)
