const mongoose = require('mongoose');

const OfficerSchema = new mongoose.Schema({
  badge_number: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  rank: String,
  last_name: String,
  // UPDATE THIS LINE:
  role: { type: String, enum: ['Admin', 'Officer', 'Lieutenant'], default: 'Officer' }
});

module.exports = mongoose.model('Officer', OfficerSchema);