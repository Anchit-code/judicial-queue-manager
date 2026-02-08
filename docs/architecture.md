## System Architecture

The system separates concerns into:
- Frontend (user & admin views)
- Backend scheduling engine
- Documentation

Two queues (short and long hearings) are maintained.
Scheduling uses bounded priority with real-time ETA updates.
