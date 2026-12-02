# OCTO-SYNTH MK.IX — Biomechanical Robotics & Teardown Lab

An interactive 600-part 3D articulated biomechanical octopus rig and engineering teardown lab built with Three.js, procedural PBR materials, projected 2D CAD callouts, and a real-time WebAudio mechanical foley synthesizer.

## Download & Double-Click to Run (Zero Install)

Three.js is bundled locally in `vendor/three/`, so **no `npm install` or internet connection is required**.

### Windows
1. Click **Code → Download ZIP** on GitHub and extract the folder.
2. Double-click **`RUN.bat`**.
3. Your default browser will open automatically to the interactive 3D lab (uses Windows' built-in PowerShell server — no Python or Node.js required).
4. Close the launcher window (or press `Ctrl+C`) when finished.

### macOS
1. Download and extract the folder.
2. Double-click **`RUN.command`** (or run `chmod +x RUN.command && ./RUN.command` in Terminal).

### Linux
```bash
chmod +x run.sh
./run.sh
```

### CLI / Developers
```bash
npm start
# or
python -m http.server 8000
```

## Controls & Shortcuts

| Input | Action |
| :--- | :--- |
| **Left-drag / Scroll / Right-drag** | Orbit, zoom, and pan the 3D camera |
| **Click any 3D part** | Isolate that subsystem (`01`–`06`) |
| `1` – `7` | Switch operating/teardown modes (`HOLDING`, `JETTING`, `OPTICS OPEN`, `MANTLE OPEN`, `ARM R2 APART`, `TEARDOWN`, `DEPARTING`) |
| `Space` | Start / pause the 22-second Auto-Director Tour |
| `L` | Toggle projected engineering callout labels |
| `T` | Toggle camera turntable orbit |
| `X` | Toggle X-ray wireframe overlay |
| `Esc` | Clear active subsystem isolation |

## Features
- **7 Operating & Teardown States** with smooth kinematic interpolation and 22s Auto-Director Tour
- **6 Isolatable Subsystems** (Mantle Shell Petals, Reactor & Pump Core, Stereo Tele-Optics, Radial Arm Hub, Articulated Arm Links, Vacuum Suction Wheels)
- **3 Studio Lighting Environments**: Alabaster, Graphite, and Blueprint
- **Manual Kinematic Sliders**: Explode separation, Mantle petal deploy, Optics tele-barrel, Wave propulsion frequency
- **Procedural WebAudio Foley Synthesizer** and **In-Browser WebM Video Export**
- Includes pre-rendered showcase video (`robot-octopus-mk9-showcase.mp4`)

## Project Structure
- `RUN.bat` / `RUN.command` / `run.sh` — One-click local launchers
- `scripts/serve.ps1` & `scripts/serve.mjs` — Zero-dependency local HTTP servers
- `index.html` — Viewport, HUD, and Engineering Control Dock
- `src/main.js` — Scene setup, lighting, camera choreography, tour schedule, and video export
- `src/octopus.js` — 600-part articulated 3D octopus geometry & kinematics
- `src/textures.js` — Procedural PBR albedo/bump/roughness maps
- `src/overlay.js` — 2D projected CAD callouts & orbital rings
- `src/audio.js` — Real-time WebAudio mechanical foley engine
- `vendor/three/` — Bundled Three.js modules (MIT License; see `vendor/three/LICENSE`)
- `assets/` — Local fonts (`Inter`, `JetBrainsMono`) and foley audio generator (`gen_audio.py`)
