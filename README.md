# Skyline Homes — Worli, Mumbai (Interactive 3D Real Estate Experience)

An interactive 3D residential walkthrough built with **Three.js**, **Express 5**, and **Node.js** — featuring the Worli seafront tower, surrounding Mumbai skyline, animated Metro Line 3 & Bandra–Worli Sea Link, walkable 2 BHK residences across **Floors 2–20**, selectable **Sea-Facing**, **Building & Metro-Facing**, and **Central Park** balconies, an intelligent multilingual concierge (**Tara**), live booking lifecycle API, and an owner dashboard.

## Features
- **3D Worli World:** Seafront hero tower, Bandra–Worli Sea Link, Arabian Sea, Metro Line 3 station with animated train, Central Park, City Hospital, Police Station, International Airport with ATC & airplane, and high-tech plaza.
- **Dynamic Floors & Balcony Views:** Walk through Floors `2–20` across three wings:
  - **Unit A (`Sea Balcony`):** Bandra–Worli Sea Link & Arabian Sea
  - **Unit B (`Metro Balcony`):** Worli Skyline & Metro Line 3 Station
  - **Unit C (`Park Balcony`):** Central Park & Mahim Bay
- **Walkable 2 BHK Show Flat:** Living & Dining, Modular Kitchen, Master & Guest Bedrooms, interactive teak paneled doors (`Click` / `E`), clickable sofa color swatches, 2D Floor Plan & live EMI Calculator, and morning-to-night lighting slider.
- **Tara Concierge (`tara-brain.js`):** Instant trilingual (English / Hinglish / Devanagari Hindi) assistant with live pricing, wing comparisons, EMI & stamp duty calculations, `SKY-XXXX` booking lookup, safe arithmetic, live IST time, and direct 3D navigation actions.
- **Full Backend API:**
  - `POST /api/chat` — Tara concierge & 3D action dispatch
  - `GET/POST/PATCH/DELETE /api/bookings` — Validation, duplicate-slot protection (`409`), `SKY-XXXX` confirmation codes, and status lifecycle
  - `GET/POST/PATCH/DELETE /api/leads` & `POST /api/leads/:id/retry` — Lead queue & scoring (`HOT`/`WARM`/`COLD`)
  - `GET /api/units`, `GET /api/stats`, `GET /api/export/leads.csv`, `GET /api/export/bookings.csv`
- **Views:** `/` (main 3D site), `/owner` (live owner dashboard), `/?tour=1` (60s cinematic tour), `/?crowd=1` (live crowd view).

## Local Development
```bash
npm install
npm start
```
Open `http://localhost:3000`.
