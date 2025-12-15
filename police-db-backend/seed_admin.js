const mongoose = require('mongoose');
const Citizen = require('./models/Citizen'); // Make sure path is correct

// --- ARRAYS FOR RANDOM GENERATION ---
const firstNames = ["James", "Mary", "John", "Patricia", "Robert", "Jennifer", "Michael", "Linda", "William", "Elizabeth", "David", "Barbara", "Richard", "Susan", "Joseph", "Jessica", "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Nancy", "Daniel", "Lisa", "Matthew", "Margaret", "Anthony", "Betty", "Mark", "Sandra", "Donald", "Ashley", "Steven", "Dorothy", "Paul", "Kimberly", "Andrew", "Emily", "Joshua", "Donna", "Kenneth", "Michelle", "Kevin", "Carol", "Brian", "Amanda", "George", "Melissa", "Edward", "Deborah"];
const lastNames = ["Smith", "Johnson", "Williams", "Jones", "Brown", "Davis", "Miller", "Wilson", "Moore", "Taylor", "Anderson", "Thomas", "Jackson", "White", "Harris", "Martin", "Thompson", "Garcia", "Martinez", "Robinson", "Clark", "Rodriguez", "Lewis", "Lee", "Walker", "Hall", "Allen", "Young", "Hernandez", "King", "Wright", "Lopez", "Hill", "Scott", "Green", "Adams", "Baker", "Gonzalez", "Nelson", "Carter", "Mitchell", "Perez", "Roberts", "Turner", "Phillips", "Campbell", "Parker", "Evans", "Edwards", "Collins"];
const cities = ["Gotham", "Metropolis", "Star City", "Central City", "Coast City", "Blüdhaven", "Smallville", "National City"];
const streets = ["Main St", "Broadway", "Park Ave", "Oak St", "Pine St", "Maple Ave", "Cedar Ln", "Elm St", "Washington Blvd", "Lincoln Way", "Sunset Blvd", "Highland Dr"];

// --- HELPER FUNCTIONS ---
const getRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const getRandomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// GENERATE ID: XXXX-XXXX-XX
const generateID = () => {
    const part1 = getRandomInt(1000, 9999);
    const part2 = getRandomInt(1000, 9999);
    const part3 = getRandomInt(10, 99);
    return `${part1}-${part2}-${part3}`;
};

// --- MAIN SCRIPT ---
mongoose.connect('mongodb://localhost:27017/police_db')
  .then(async () => {
    console.log("🔌 Connected to DB...");

    try {
      // 1. Clear Old Data
      await Citizen.deleteMany({});
      console.log("🧹 Cleared old Citizens table.");

      const citizens = [];

      // 2. Generate 50 People
      for (let i = 0; i < 50; i++) {
        citizens.push({
            national_id: generateID(),
            full_name: `${getRandom(firstNames)} ${getRandom(lastNames)}`,
            address: `${getRandomInt(1, 999)} ${getRandom(streets)}, ${getRandom(cities)}`,
            gender: Math.random() > 0.5 ? "Male" : "Female",
            date_of_birth: new Date(getRandomInt(1960, 2005), getRandomInt(0, 11), getRandomInt(1, 28)),
            contact_number: `555-${getRandomInt(100, 999)}-${getRandomInt(1000, 9999)}`,
            photo_url: "https://cdn-icons-png.flaticon.com/512/1077/1077114.png" // Placeholder
        });
      }

      // 3. Insert All
      await Citizen.insertMany(citizens);
      console.log("✅ SUCCESS: Added 50 Citizens to the database!");
      console.log("   Example ID:", citizens[0].national_id);

    } catch (e) {
      console.log("❌ Error:", e.message);
    }
    
    process.exit();
  })
  .catch(err => console.error(err));