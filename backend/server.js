import express from "express";
import bodyParser from "body-parser";
import cors from "cors";

const app = express();
app.use(cors());
app.use(bodyParser.json());

/* ---------------- CONFIG ---------------- */
const NUM_COURTROOMS = 15;
const MAX_DAILY_MINUTES = 450;
const SESSION_START_TIME = Date.now();

// Case Types Metadata (mirrors frontend)
const CASE_TYPES = {
  short: [
    { name: "Bail Application", duration: 25 },
    { name: "Directions / Mentions", duration: 10 },
    { name: "Interim Injunction", duration: 90 },
    { name: "Mutual Consent Divorce", duration: 20 },
    { name: "Summary Judgment", duration: 60 }
  ],
  long: [
    { name: "Complex Commercial", duration: 1500 },
    { name: "Serious Criminal Trial", duration: 3600 },
    { name: "Civil Property Partition", duration: 900 },
    { name: "Constitutional / Writ", duration: 600 },
    { name: "Labor Tribunal", duration: 360 }
  ]
};

/* ---------------- STATE ---------------- */
// Initialize 15 Courtrooms
let courtrooms = [];
for (let i = 1; i <= NUM_COURTROOMS; i++) {
  courtrooms.push({
    id: i,
    name: `Courtroom ${i}`,
    schedule: [],
    minutesBooked: 0,
    status: 'Available'
  });
}

/* ---------------- HELPERS ---------------- */
const formatTime = (minutes) => {
  const date = new Date();
  date.setHours(9, 0, 0, 0); // 9:00 AM
  date.setMinutes(date.getMinutes() + minutes);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

/* ---------------- ROUTES ---------------- */

// 1. Get State
app.get("/api/state", (req, res) => {
  res.json({
    courtrooms,
    sessionStartTime: SESSION_START_TIME,
    caseTypes: CASE_TYPES
  });
});

// 2. Schedule Case
app.post("/api/schedule", (req, res) => {
  const data = req.body;

  // Strict Validation (Bug #3)
  const typeList = CASE_TYPES[data.category] || [];
  const typeObj = typeList.find(t => t.name === data.crimeType);

  if (!typeObj) {
    return res.status(400).json({ error: `Case Type "${data.crimeType}" does not match Category "${data.category}".` });
  }

  // Determine Duration
  let totalDuration = typeObj.duration;
  let sessionDuration = (data.category === 'long' && totalDuration > 90) ? 90 : totalDuration;

  // Find Slot (Greedy)
  const sortedRooms = [...courtrooms].sort((a, b) => a.minutesBooked - b.minutesBooked);
  let bestRoom = null;

  for (let room of sortedRooms) {
    if (room.minutesBooked + sessionDuration <= MAX_DAILY_MINUTES) {
      bestRoom = courtrooms.find(r => r.id === room.id);
      break;
    }
  }

  if (!bestRoom) {
    return res.status(409).json({ error: "All courtrooms are fully booked for today." });
  }

  // Create Case (Bug #1: Locked by default)
  const startTimeMinutes = bestRoom.minutesBooked;
  const newCase = {
    id: "CIN-" + Math.floor(Math.random() * 100000),
    ...data,
    sessionDuration,
    totalDuration,
    startTimeMinutes,
    isMultiDay: data.category === 'long' && totalDuration > 90,
    completed: false,
    isLocked: true,
    lockedBy: 'System',
    timeTracking: {
      estimated: sessionDuration,
      actual: null,
      variance: null
    }
  };

  bestRoom.schedule.push(newCase);
  bestRoom.minutesBooked += sessionDuration;
  // Sort logic handled implicitly by appending to end of sorted slots, but precise sort:
  bestRoom.schedule.sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);

  res.json({
    success: true,
    case: newCase,
    room: bestRoom.name,
    time: formatTime(startTimeMinutes)
  });
});

// 3. Unlock Case (Bug #1)
app.post("/api/unlock", (req, res) => {
  const { roomId, caseId } = req.body;
  const room = courtrooms.find(r => r.id === roomId);
  if (!room) return res.status(404).json({ error: "Room not found" });

  const c = room.schedule.find(cx => cx.id === caseId);
  if (!c) return res.status(404).json({ error: "Case not found" });

  c.isLocked = false;
  c.lockedBy = null;
  res.json({ success: true, message: "Case Unlocked" });
});

// 4. Complete Case (Bug #4)
app.post("/api/complete", (req, res) => {
  const { roomId, actualTime } = req.body;
  const room = courtrooms.find(r => r.id === roomId);
  if (!room) return res.status(404).json({ error: "Room not found" });

  const activeCase = room.schedule.find(c => !c.completed);
  if (!activeCase) return res.status(400).json({ error: "No active case to complete" });

  if (activeCase.isLocked) {
    return res.status(403).json({ error: "Case is LOCKED. Unlock first." });
  }

  activeCase.completed = true;
  activeCase.timeTracking.actual = Number(actualTime);
  activeCase.timeTracking.variance = activeCase.timeTracking.actual - activeCase.timeTracking.estimated;

  res.json({ success: true, case: activeCase });
});

app.listen(3000, () =>
  console.log("Judicial Case Scheduler Backend running on http://localhost:3000")
);
