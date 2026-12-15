"""Generate an original radio burst. Requires Python 3 and FFmpeg."""
import math
import random
import struct
import subprocess
import wave
from pathlib import Path

rate, duration = 24000, 4.2
rng = random.Random(2142)
packets = [(0.35, .23, 860), (.63, .16, 1050), (.91, .34, 720),
           (1.48, .25, 880), (1.84, .15, 1020), (2.11, .45, 750),
           (2.74, .18, 680), (3.05, .35, 522), (3.54, .13, 440)]
data = bytearray()
low = 0.0
for i in range(int(rate * duration)):
    t = i / rate
    white = rng.uniform(-1, 1)
    low = .78 * low + .22 * white
    gate = min(1, t * 14, (duration - t) * 2.5)
    y = gate * (.087 * (white - low) + .026 * math.sin(2 * math.pi * 57 * t))
    for start, span, hz in packets:
        a = t - start
        if 0 <= a < span:
            envelope = min(1, a * 57, (span-a) * 43)
            phase = 2*math.pi*(hz*a - 67*a*a) + .72*math.sin(2*math.pi*18*a)
            y += envelope * (.16*math.sin(phase) + .035*math.sin(2*phase))
    data += struct.pack('<h', round(y * 32767))
from tempfile import TemporaryDirectory
with TemporaryDirectory() as temp:
    wav = Path(temp) / 'signal.wav'
    with wave.open(str(wav), 'wb') as audio:
        audio.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        audio.writeframes(data)
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-codec:a','libmp3lame','-b:a','48k','src/signal.mp3'], check=True)
