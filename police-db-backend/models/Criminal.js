const mongoose = require('mongoose');

const CriminalSchema = new mongoose.Schema({
  national_id: { type: String, required: true, unique: true }, 
  full_name: { type: String, required: true },
  aliases: [String],
  status: { type: String, default: 'Wanted' },
  demographics: { age: Number, gender: String, height_cm: Number },
  crimes_committed: [String]
});

module.exports = mongoose.model('Criminal', CriminalSchema);