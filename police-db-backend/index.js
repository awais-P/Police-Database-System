const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

// --- MODELS ---
const Officer = require('./models/Officer');
const Criminal = require('./models/Criminal');
const Case = require('./models/Case');
const Citizen = require('./models/Citizen'); 

const app = express();
app.use(express.json());
app.use(cors());

// Connect DB
mongoose.connect('mongodb://localhost:27017/police_db')
  .then(() => console.log('✅ Connected to MongoDB: police_db'))
  .catch(err => console.error(err));

// ==========================================
//              AUTH ROUTES
// ==========================================

// LOGIN
app.post('/api/login', async (req, res) => {
    try {
        const { badge_number, password } = req.body;
        
        const officer = await Officer.findOne({ badge_number });
        if (!officer) return res.status(400).json({ error: "Badge not found" });

        const isMatch = await bcrypt.compare(password, officer.password);
        if (!isMatch) return res.status(400).json({ error: "Invalid Password" });

        // Generate Token with Role & Details
        const token = jwt.sign({ 
            id: officer._id, 
            role: officer.role,
            badge: officer.badge_number,
            rank: officer.rank,
            last_name: officer.last_name
        }, 'secret_key');

        res.json({ token, role: officer.role });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
//           OFFICER MANAGEMENT
// ==========================================

// 1. GET ALL OFFICERS
app.get('/api/officers', async (req, res) => {
    try {
        const officers = await Officer.find().select('-password');
        res.json(officers);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 2. REGISTER NEW OFFICER (Add)
app.post('/api/officers/register', async (req, res) => {
    try {
        const { badge_number, password, rank, last_name, role } = req.body;
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const newOfficer = new Officer({
            badge_number,
            password: hashedPassword,
            rank,
            last_name,
            role // 'Lieutenant' or 'Officer'
        });
        
        await newOfficer.save();
        res.json({ message: "Officer Registered Successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 3. UPDATE OFFICER
app.put('/api/officers/:id', async (req, res) => {
    try {
        const updates = req.body;
        
        if (updates.password && updates.password.trim() !== "") {
            updates.password = await bcrypt.hash(updates.password, 10);
        } else {
            delete updates.password;
        }

        const updatedOfficer = await Officer.findByIdAndUpdate(
            req.params.id, 
            updates, 
            { new: true }
        ).select('-password');
        
        res.json(updatedOfficer);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 4. DELETE OFFICER
app.delete('/api/officers/:id', async (req, res) => {
    try {
        await Officer.findByIdAndDelete(req.params.id);
        res.json({ message: "Officer Dismissed" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
//             SEARCH & CITIZENS
// ==========================================

// REALISTIC SEARCH: Citizen DB -> then Criminal DB
app.get('/api/search/:nid', async (req, res) => {
    try {
        const nid = req.params.nid;

        // 1. Fetch Citizen
        const citizen = await Citizen.findOne({ national_id: nid });
        if (!citizen) {
            return res.json({ status: 'INVALID_ID', message: "Identity not found." });
        }

        // 2. Fetch Criminal Record
        const criminalRecord = await Criminal.findOne({ national_id: nid });

        // 3. NEW: Fetch Linked Cases
        const linkedCases = await Case.find({ suspect_id: nid });

        // Build Response
        let response = {
            status: 'CLEAN',
            citizen_data: citizen,
            criminal_data: null,
            cases: linkedCases // Send the cases to frontend
        };

        if (criminalRecord) {
            response.status = 'CRIMINAL_FOUND';
            response.criminal_data = criminalRecord;
        }

        res.json(response);

    } catch (err) { res.status(500).json({ error: err.message }); }
});
// ADD CITIZEN (Seeding helper)
app.post('/api/citizens', async (req, res) => {
    try {
        const newCitizen = new Citizen(req.body);
        await newCitizen.save();
        res.json(newCitizen);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.put('/api/citizens/:nid', async (req, res) => {
    try {
        // Update the Citizen Record
        const updatedCitizen = await Citizen.findOneAndUpdate(
            { national_id: req.params.nid },
            req.body,
            { new: true }
        );

        // OPTIONAL: If their name changed, sync it to Criminal table too (for consistency)
        if (req.body.full_name) {
            await Criminal.findOneAndUpdate(
                { national_id: req.params.nid },
                { full_name: req.body.full_name }
            );
        }

        res.json(updatedCitizen);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ==========================================
//            CRIMINAL RECORDS
// ==========================================

// GET ALL
app.get('/api/criminals', async (req, res) => {
    try {
        // 1. Get all criminals
        const criminals = await Criminal.find().lean(); // .lean() makes it a plain JS object we can modify

        // 2. Get all OPEN cases to check for active status
        const allCases = await Case.find({});

        // 3. Attach stats to each criminal
        const mergedList = criminals.map(criminal => {
            // Find cases involving this person
            const personsCases = allCases.filter(c => c.suspect_id === criminal.national_id);
            
            const activeCase = personsCases.find(c => c.status === 'Open');

            return {
                ...criminal,
                total_cases: personsCases.length,
                is_active_suspect: !!activeCase // True if they have an Open case
            };
        });

        res.json(mergedList);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// ADD NEW CRIMINAL (With Auto-Citizen Creation)
app.post('/api/criminals', async (req, res) => {
    try {
        // 1. Save the Criminal Record
        const newCriminal = new Criminal(req.body);
        await newCriminal.save();

        // 2. AUTO-FIX: Check if this person exists in Citizens Table
        const existingCitizen = await Citizen.findOne({ national_id: req.body.national_id });
        
        if (!existingCitizen) {
            const newCitizen = new Citizen({
                national_id: req.body.national_id,
                full_name: req.body.full_name,
                address: "Unknown / No Fixed Abode",
                gender: req.body.demographics?.gender || "Unknown",
                date_of_birth: new Date('1990-01-01')
            });
            await newCitizen.save();
            console.log(`Auto-created Citizen record for ${req.body.full_name}`);
        }

        res.json(newCriminal);
    } catch (err) {
        console.log("❌ SAVE ERROR:", err.message); 
        res.status(500).json({ error: err.message });
    }
});

// UPDATE CRIMINAL
app.put('/api/criminals/:id', async (req, res) => {
    try {
        const updated = await Criminal.findByIdAndUpdate(
            req.params.id, 
            req.body, 
            { new: true }
        );
        res.json(updated);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE CRIMINAL
app.delete('/api/criminals/:id', async (req, res) => {
    try {
        await Criminal.findByIdAndDelete(req.params.id);
        res.json({ message: "Record Deleted" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});



// ==========================================
//               CASE FILE ROUTES
// ==========================================

// 1. GET ALL CASES
app.get('/api/cases/:id', async (req, res) => {
    try {
        const caseFile = await Case.findById(req.params.id);
        if (!caseFile) return res.status(404).json({ error: "Case not found" });

        // "Smart Fetch": Loop through suspects and find their criminal records
        const suspectsEnriched = await Promise.all(caseFile.suspects.map(async (suspect) => {
            const record = await Criminal.findOne({ national_id: suspect.suspect_id });
            return {
                ...suspect.toObject(),
                criminal_record: record || null // Attach record if found, else null
            };
        }));

        res.json({
            case_info: caseFile,
            suspects_data: suspectsEnriched
        });

    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 2. CREATE CASE (Handle Multiple Suspects)
app.post('/api/cases', async (req, res) => {
    try {
        // req.body.suspects should be an array of objects
        const newCase = new Case(req.body);
        await newCase.save();
        res.json(newCase);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 3. UPDATE CASE
app.put('/api/cases/:id', async (req, res) => {
    try {
        const updated = await Case.findByIdAndUpdate(
            req.params.id, 
            req.body, 
            { new: true }
        );
        res.json(updated);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 4. GET ALL CASES (List View)
app.get('/api/cases', async (req, res) => {
    try {
        const cases = await Case.find().sort({ date_opened: -1 });
        res.json(cases);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

// 4. DELETE CASE (Admin/Lieutenant Only - logic handled on frontend button, but safe to have here)
app.delete('/api/cases/:id', async (req, res) => {
    try {
        await Case.findByIdAndDelete(req.params.id);
        res.json({ message: "Case File Destroyed" });
    } catch (err) { res.status(500).json({ error: err.message }); }
});


// ==========================================
//               START SERVER
// ==========================================
const PORT = 5000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));