import os, wave, struct, math

sr = 44100
dur = 22.2
n_samples = int(sr * dur)
buf = [0.0] * n_samples

def add_click(t0, freq=880.0, length=0.035, amp=0.22):
    i0 = int(t0 * sr)
    n = int(length * sr)
    for k in range(n):
        idx = i0 + k
        if 0 <= idx < n_samples:
            dt = k / sr
            env = math.exp(-dt / (length * 0.28))
            f = freq * (1.0 - 0.55 * (k / n))
            buf[idx] += amp * env * math.sin(2 * math.pi * f * dt)

def add_servo(t0, f_start, f_end, length=0.45, amp=0.12):
    i0 = int(t0 * sr)
    n = int(length * sr)
    phase = 0.0
    for k in range(n):
        idx = i0 + k
        if 0 <= idx < n_samples:
            u = k / n
            env = math.sin(u * math.pi) ** 0.7
            f = f_start + (f_end - f_start) * (u * u * (3 - 2 * u))
            phase += 2 * math.pi * f / sr
            buf[idx] += amp * env * (0.65 * math.sin(phase) + 0.35 * math.sin(phase * 2.0))

# Warm sub-aquatic lab room tone + gentle harmonic pulse
for i in range(n_samples):
    t = i / sr
    drone = 0.045 * math.sin(2 * math.pi * 55.0 * t) + 0.025 * math.sin(2 * math.pi * 110.0 * t + math.sin(t * 1.4))
    buf[i] += drone

# Cue events matching TOUR_SCHEDULE
# 0.0s: JETTING
add_servo(0.05, 150, 62, 0.55, 0.16)
add_servo(1.15, 145, 60, 0.50, 0.14)
# 2.2s: HOLDING
add_servo(2.2, 220, 340, 0.30, 0.11)
add_click(2.38, 920, 0.035, 0.18)
# 3.4s: OPTICS_OPEN
for j in range(5):
    add_click(3.42 + j * 0.065, 1150 + j * 160, 0.028, 0.20)
add_servo(3.45, 380, 640, 0.35, 0.09)
# 5.8s: MANTLE_OPEN
add_click(5.82, 620, 0.05, 0.24)
add_servo(5.86, 180, 440, 0.52, 0.14)
for j in range(8):
    add_click(5.90 + j * 0.045, 780 + j * 45, 0.025, 0.14)
# 8.4s: ARM_R2_APART
add_servo(8.42, 310, 480, 0.38, 0.11)
for j in range(7):
    add_click(8.45 + j * 0.052, 720 + j * 85, 0.03, 0.18)
# 11.0s: TEARDOWN (600 parts)
add_servo(11.02, 360, 92, 0.65, 0.16)
for j in range(10):
    add_click(11.05 + j * 0.055, 520 + j * 105, 0.035, 0.20)
# 14.4s: HOLDING (reassembly lock)
add_servo(14.42, 160, 380, 0.48, 0.13)
add_click(14.88, 960, 0.045, 0.25)
# 16.2s: DEPARTING
add_servo(16.22, 155, 65, 0.55, 0.15)
add_servo(17.50, 150, 62, 0.52, 0.14)
# 19.2s: JETTING
add_servo(19.22, 165, 58, 0.55, 0.16)
# 21.0s: HOLDING
add_servo(21.02, 220, 350, 0.32, 0.11)
add_click(21.30, 880, 0.04, 0.20)

wav_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "foley_soundtrack.wav")
with wave.open(wav_path, 'w') as wf:
    wf.setnchannels(1)
    wf.setsampwidth(2)
    wf.setframerate(sr)
    data = bytearray()
    for s in buf:
        v = max(-0.95, min(0.95, s))
        data.extend(struct.pack('<h', int(v * 32767)))
    wf.writeframes(bytes(data))
print("Synthesized WAV:", wav_path)
