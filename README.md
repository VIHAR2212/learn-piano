# 🎹 PSR-E213 3D Indian Piano Studio

An interactive, browser-based **3D piano learning studio** built specifically for the **Yamaha PSR-E213 (61-key)** and **Indian / Bollywood music styles**—combining hardware simulation, Indian Sargam training, ear training, and 3D finger placement coaching.

![Three.js](https://img.shields.io/badge/3D-Three.js-black?style=flat-square)
![Web MIDI](https://img.shields.io/badge/Input-Web_MIDI_API-orange?style=flat-square)
![Web Audio](https://img.shields.io/badge/Audio-Web_Audio_API-amber?style=flat-square)
![AI Studio](https://img.shields.io/badge/AI-Google_AI_Studio-blue?style=flat-square)

---

## ✨ Core Features

* **Exact 3D Yamaha PSR-E213 Replica**
  * All **61 keys** with toggleable **Western (`C4`)**, **Indian Sargam (`Sa Re Ga`)**, or **Dual** labels.
  * **34 interactive front-panel buttons** (Power, Master Volume, Portable Grand, Y.E.S. lessons, Numpad, Transport) + rear **5-pin MIDI IN/OUT**, Sustain, and Phones ports.
  * **Button Mechanism Inspector** & **7-Step Guided Tour** explaining what each physical control does.
* **Indian & Bollywood Training Modes**
  * **Kali 1 (`C# = Sa`)** and **Safed 1 (`C = Sa`)** scale switching.
  * **Warmup & Alankars:** 5-finger drills and fast Sargam patterns (`S R G, R G M...`).
  * **High/Low Ear Hunt:** Trains relative pitch by mapping vocal rises/drops directly to right/left key movement.
  * **Indian Songs Mode:** Falling 3D notes with `Wait: ON` mode and simple left-hand chords.
* **3D Finger & Hand Movement Coach**
  * Articulated 3D Left & Right hands with color-coded fingers (`1: Thumb` → `5: Pinky`).
  * **3D Glow Beams** on target keys/buttons and **Crossover Arc Arrows** for `Thumb-Under` and `Cross-Over` techniques.
  * Live dual-hand SVG HUD and slow-motion demo playback (`0.25x` – `1.0x`).
* **Flexible Input Support**
  * **Real Hardware:** Live key tracking via **Web MIDI API** (5-pin USB-to-MIDI cable) or **Laptop Microphone** pitch detection.
  * **No-Gear Practice:** Mouse click and laptop keyboard playback built in.

---

## 🔄 Signal Flow

```mermaid
flowchart LR
    A[Yamaha PSR-E213] -->|5-Pin MIDI OUT → Cable IN| B[USB-to-MIDI Adapter]
    B -->|USB| C[Chrome / Edge Browser]
    A -.->|Speakers| D[Laptop Mic Pitch Detection]
    D -.-> C
    C --> E[Three.js 3D Engine + Finger Coach]
    C --> F[Gemini AI Coach - Planned]
```

---

## 🚀 Quick Start

1. **Clone the repository**
   ```bash
   git clone [https://github.com/VIHAR2212/psr-e213-3d-piano-studio.git](https://github.com/VIHAR2212/psr-e213-3d-piano-studio.git)
   cd psr-e213-3d-piano-studio
   ```

2. **Run locally (required for Mic & Web MIDI permissions)**
   ```bash
   npx serve .
   ```
   Open the `http://localhost:...` link in **Google Chrome** or **Microsoft Edge**.

---

## 🔌 Connecting Your Yamaha PSR-E213 (MIDI)

1. Plug the adapter's **IN** plug into the keyboard's **MIDI OUT** port.
2. Plug the adapter's **OUT** plug into the keyboard's **MIDI IN** port.
3. Connect the USB end to your laptop, open the app on `localhost` or `https://`, and click **Connect MIDI**.

---

## 🛠️ Tech Stack

* **Frontend:** Single-file HTML5, CSS3, Vanilla JavaScript (zero build step)
* **3D Rendering:** Three.js (`r128`, PBR lighting, ACES Filmic tone mapping)
* **Audio & Hardware:** Web Audio API, Web MIDI API, WebRTC Audio (`getUserMedia`)
* **Next Phase:** Google AI Studio / Gemini API integration

---

## 🗺️ Roadmap (AI Studio Expansion)

- [ ] **Gemini Song-to-Sargam Generator:** Type any Hindi/regional song and generate playable Kali 1 / Safed 1 note sequences with finger numbers.
- [ ] **AI Ear Coach:** Real-time feedback on pitch accuracy, timing, and finger crossovers.
- [ ] **Custom MIDI Import:** Drag-and-drop Bollywood `.mid` files onto the 3D keyboard.
- [ ] **PWA / Vercel Deployment:** One-click `https://` access across laptop and Android tablet.

---

## 📄 License

MIT License — free to use, modify, and build upon.
