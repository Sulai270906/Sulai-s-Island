# Sulaiman's Portfolio Island

A 3D, explorable floating-island portfolio. React + React Three Fiber on the front, Spring Boot (Java) for the contact form.

## Run it

**Frontend** (Node 18+)
```
cd frontend
npm install
cp .env.example .env     # optional, points at the backend
npm run dev              # http://localhost:5173
```

**Backend** (Java 17+, Maven)
```
cd backend
mvn spring-boot:run      # http://localhost:8080
```
Runs on a local H2 file database by default. To use MySQL:
```
DB_URL=jdbc:mysql://localhost:3306/portfolio DB_USER=root DB_PASS=yourpassword mvn spring-boot:run
```
When you deploy, set `CORS_ORIGINS` to your site URL and `VITE_API_URL` to the API URL.

## Where to edit things
- `frontend/src/data.js`: your bio, projects, skills, internship and certifications
- `frontend/src/Scene.jsx`: the island, buildings, lighting and camera views
- `frontend/src/styles.css`: colors and typography (palette variables at the top)
- Messages sent from the lighthouse are stored in the `contact_messages` table.

## Controls
Drag to orbit, scroll to zoom, right-drag to pan, Shift+scroll (or the Sun slider) to move the sun, press `Escape` to close a panel, and click any island landmark (or use the top bar) to explore. Use the **Ultra / Bal / Eco** toggle to match your GPU, and **Pins** to hide/show floating labels.
