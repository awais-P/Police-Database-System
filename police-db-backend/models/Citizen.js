const mongoose = require('mongoose');

const CitizenSchema = new mongoose.Schema({
  national_id: { type: String, required: true, unique: true }, // The Key
  full_name: { type: String, required: true },
  address: String,
  date_of_birth: Date,
  gender: String,
  photo_url: String, // Optional: URL to an image
  contact_number: String
});

module.exports = mongoose.model('Citizen', CitizenSchema);