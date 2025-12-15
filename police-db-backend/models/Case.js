const mongoose = require('mongoose');

const CaseSchema = new mongoose.Schema({
  case_number: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: String,
  type: { type: String, default: 'General' },
  status: { type: String, enum: ['Open', 'Closed', 'Cold', 'Solved'], default: 'Open' },
  lead_officer: String,
  date_opened: { type: Date, default: Date.now },
  
  // CHANGED: Now an Array of Objects to support Multiple Suspects
  suspects: [{
    suspect_id: String,   // National ID
    suspect_name: String, // Name
    note: String          // e.g. "Driver", "Mastermind"
  }]
});

module.exports = mongoose.model('Case', CaseSchema);