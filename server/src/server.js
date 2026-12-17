require("dotenv").config();
const mongoose = require("mongoose");
const app = require("./app");
const port = process.env.PORT || 4000;
mongoose.connect(process.env.MONGODB_URI).then(() => {
  console.log("MongoDB connected");
  app.listen(port, () => console.log(`API listening on ${port}`));
}).catch(err => {
  console.error("MongoDB connection failed", err);
  process.exit(1);
});
