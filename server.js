const express = require("express");
const path = require("path");
const app = express();
const PORT = process.env.PORT || 3000;

// Serve frontend from "public" folder
app.use(express.static(path.join(__dirname, "public")));

// API that sends dashboard data
app.get("/api/metrics", (req, res) => {
  res.json({
    totalReach: 714600,
    engagement: 10030,
    campaignsRunning: 2,
    leadConversions: 1520,
    topPosts: [
      { id: "IG001", platform: "Instagram", engagement: 5200 },
      { id: "FB001", platform: "Facebook", engagement: 850 },
      { id: "FB002", platform: "Facebook", engagement: 300 }
    ],
    upcomingEvents: [
      { date: "2025-08-15", event: "Skill India Karnataka - Opening", location: "Bengaluru" },
      { date: "2025-09-30", event: "Skill India Karnataka - Closing", location: "Vijayapura" }
    ]
  });
});

app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
