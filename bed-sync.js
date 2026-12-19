const fs = require('fs');
const DATA_FILE = './patients-data.json';

const Y = require('yjs');
const { WebrtcProvider } = require('y-webrtc');
const crypto = require('crypto');

const doc = new Y.Doc();
const provider = new WebrtcProvider('secure-ward-room', doc);
const patients = doc.getArray('patients');

function generateHash(data) {
    return crypto.createHash('sha256').update(data).digest('hex');
}

function getCurrentTimestamp() {
    return new Date().toISOString();
}

function generatePatientId() {
    const uniqueId = crypto.randomUUID().slice(0, 8);
    return `P-${uniqueId}`;
}

function createAuditBlock(history, field, oldValue, newValue, userName, timestamp = getCurrentTimestamp()) {
    const previousHash = history.length > 0
        ? history[history.length - 1].hash
        : 'GENESIS';

    const blockData = previousHash + field + oldValue + newValue + userName + timestamp;
    return {
        field,
        oldValue,
        newValue,
        timestamp,
        user: userName,
        previousHash,
        hash: generateHash(blockData)
    };
}

function addPatient(
    name,
    diagnosis,
    department,
    roomNumber,
    bedNumber,
    doctorName,
    phoneNumber,
    emergencyContact,
    allergies,
    medications,
    insuranceInfo
) {
    if (!name || !diagnosis || !department || !roomNumber || !bedNumber || !doctorName) {
        console.error('Missing required fields: name, diagnosis, department, roomNumber, bedNumber, doctorName');
        return null;
    }

    const allPatients = patients.toArray();
    const existingPatient = allPatients.find(
        p => p.bedNumber === bedNumber && p.roomNumber === roomNumber && p.bedStatus === 'occupied'
    );

    if (existingPatient) {
        console.error(`Bed #${bedNumber} in Room #${roomNumber} is already occupied by ${existingPatient.name} (${existingPatient.id})`);
        return null;
    }

    const now = getCurrentTimestamp();
    const newPatient = {
        id: generatePatientId(),
        name,
        diagnosis,
        department,
        roomNumber,
        bedNumber,
        bedStatus: 'occupied',
        createdBy: doctorName,
        phoneNumber: phoneNumber || 'N/A',
        emergencyContact: emergencyContact || {
            name: 'N/A',
            phone: 'N/A',
            relationship: 'N/A'
        },
        allergies: allergies || [],
        medications: medications || [],
        admissionDate: now,
        dischargeDate: null,
        insuranceInfo: insuranceInfo || {
            provider: 'N/A',
            policyNumber: 'N/A',
            expiryDate: 'N/A'
        },
        previousVisits: [],
        lastUpdated: now,
        history: []
    };

    patients.push([newPatient]);
    console.log(`Patient added: ${name} (${newPatient.id}) - Department: ${department}, Room #${roomNumber}, Bed #${bedNumber}`);

    saveDataToFile();
    return newPatient;
}

function findPatient(patientId) {
    const allPatients = patients.toArray();
    const index = allPatients.findIndex(p => p.id === patientId);
    if (index === -1) {
        console.error(`Patient not found: ${patientId}`);
        return null;
    }
    return { patient: allPatients[index], index };
}

function updatePatient(patientId, field, newValue, userName) {
    const result = findPatient(patientId);
    if (!result) return false;

    const { patient, index } = result;
    const oldValue = patient[field];

    if (oldValue === newValue) {
        console.log(`No change: ${field} is already "${newValue}"`);
        return false;
    }

    const now = getCurrentTimestamp();
    const block = createAuditBlock(patient.history || [], field, oldValue, newValue, userName, now);

    patient[field] = newValue;
    patient.lastUpdated = now;
    patient.history = [...(patient.history || []), block];

    patients.delete(index);
    patients.insert(index, [patient]);

    console.log(`Patient updated: ${patient.name} - ${field} changed from "${oldValue}" to "${newValue}"`);

    saveDataToFile();
    return true;
}

function updateBedStatus(patientId, newStatus, userName) {
    if (newStatus !== 'occupied' && newStatus !== 'available') {
        console.error(`Invalid status: ${newStatus}`);
        return false;
    }
    return updatePatient(patientId, 'bedStatus', newStatus, userName);
}

function deletePatient(patientId, userName) {
    const result = findPatient(patientId);
    if (!result) return false;

    const { patient, index } = result;
    const now = getCurrentTimestamp();
    const history = [...(patient.history || [])];

    if (patient.bedStatus === 'occupied') {
        history.push(createAuditBlock(history, 'bedStatus', 'occupied', 'available', userName, now));
        patient.bedStatus = 'available';
        patient.lastUpdated = now;
    }

    history.push(createAuditBlock(history, 'record', 'active', 'deleted', userName, now));
    patient.history = history;

    patients.delete(index);
    console.log(`Patient deleted: ${patient.name} (${patient.id})`);

    saveDataToFile();
    return true;
}

function dischargePatient(patientId, userName) {
    const result = findPatient(patientId);
    if (!result) return false;

    const { patient, index } = result;

    if (patient.bedStatus === 'available') {
        console.log(`Patient ${patient.name} is already discharged.`);
        return false;
    }

    const now = getCurrentTimestamp();
    const history = [...(patient.history || [])];
    const block = createAuditBlock(history, 'discharge', 'occupied', 'available', userName, now);

    patient.dischargeDate = now;
    patient.bedStatus = 'available';
    patient.lastUpdated = now;
    patient.history = [...history, block];

    patients.delete(index);
    patients.insert(index, [patient]);

    console.log(`Patient discharged: ${patient.name} (${patient.id})`);

    saveDataToFile();
    return true;
}

function displayAllPatients() {
    const allPatients = patients.toArray();
    if (allPatients.length === 0) {
        console.log('No patients found.');
        return;
    }

    console.log('\n========== PATIENT LIST ==========');
    allPatients.forEach((p, i) => {
        const medications = p.medications || [];
        const allergies = p.allergies || [];
        const phoneNumber = p.phoneNumber || 'N/A';
        const department = p.department || 'N/A';
        const roomNumber = p.roomNumber !== undefined ? p.roomNumber : 'N/A';
        const insuranceInfo = p.insuranceInfo || { provider: 'N/A', policyNumber: 'N/A', expiryDate: 'N/A' };
        const dischargeDate = p.dischargeDate || 'Not discharged yet';
        const admissionDate = p.admissionDate || 'N/A';
        const emergencyContact = p.emergencyContact || { name: 'N/A', phone: 'N/A', relationship: 'N/A' };

        console.log(`${i + 1}. ${p.name} (${p.id})`);
        console.log(`   Department: ${department}`);
        console.log(`   Room #${roomNumber} - Bed #${p.bedNumber}: ${p.bedStatus}`);
        console.log(`   Diagnosis: ${p.diagnosis}`);
        console.log(`   Phone: ${phoneNumber}`);
        console.log(`   Emergency Contact: ${emergencyContact.name} (${emergencyContact.phone}) - ${emergencyContact.relationship}`);
        console.log(`   Medications: ${medications.join(', ') || 'None'}`);
        console.log(`   Allergies: ${allergies.join(', ') || 'None'}`);
        console.log(`   Admission: ${admissionDate}`);
        console.log(`   Discharge: ${dischargeDate}`);
        console.log(`   Insurance: ${insuranceInfo.provider} (${insuranceInfo.policyNumber}) - Expires: ${insuranceInfo.expiryDate}`);
        console.log(`   History: ${(p.history || []).length} entries`);
        console.log('   ---');
    });
    console.log('=====================================\n');
}

function displayPatientHistory(patientId) {
    const result = findPatient(patientId);
    if (!result) return;

    const { patient } = result;
    const history = patient.history || [];

    console.log(`\n========== HISTORY FOR ${patient.name} (${patient.id}) ==========`);
    if (history.length === 0) {
        console.log('No history records.');
        return;
    }

    history.forEach((block, i) => {
        console.log(`Block #${i + 1}: ${block.field} | ${block.oldValue} -> ${block.newValue} | ${block.user} | ${block.timestamp}`);
        console.log(`  Hash: ${block.hash.substring(0, 12)}...`);
    });
    console.log('===========================================\n');
}

function verifyBlockchain(patientId) {
    const result = findPatient(patientId);
    if (!result) return false;

    const { patient } = result;
    const history = patient.history || [];

    if (history.length === 0) {
        console.log('Audit chain is valid (no records).');
        return true;
    }

    let isValid = true;
    let previousHash = 'GENESIS';

    for (let i = 0; i < history.length; i++) {
        const block = history[i];
        const expectedHash = generateHash(
            block.previousHash + block.field + block.oldValue +
            block.newValue + block.user + block.timestamp
        );

        if (block.hash !== expectedHash || block.previousHash !== previousHash) {
            console.error(`Block #${i + 1}: Invalid hash or broken chain`);
            isValid = false;
            break;
        }
        previousHash = block.hash;
    }

    console.log(isValid ? 'Audit chain is valid.' : 'Audit chain is corrupted.');
    return isValid;
}

function saveDataToFile() {
    try {
        const data = patients.toArray();
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
        console.log('Data saved to file.');
    } catch (error) {
        console.error('Error saving data:', error);
    }
}

function loadDataFromFile() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const fileContent = fs.readFileSync(DATA_FILE, 'utf8');
            const data = JSON.parse(fileContent);

            while (patients.length > 0) {
                patients.delete(0);
            }

            data.forEach(patient => {
                patients.push([patient]);
            });

            console.log(`Loaded ${data.length} patients from file.`);
            return true;
        }
        return false;
    } catch (error) {
        console.error('Error loading data:', error);
        return false;
    }
}

const dataLoaded = loadDataFromFile();

if (!dataLoaded || patients.length === 0) {
    console.log('No saved data found. Initializing sample data...');
    addPatient('Ahmed Mohammed', 'Hypertension', 'Cardiology', 203, 5, 'Dr. Khaled');
    addPatient('Sara Ali', 'Diabetes', 'Endocrinology', 102, 3, 'Dr. Laila');
    saveDataToFile();
}

module.exports = {
    patients,
    addPatient,
    updatePatient,
    updateBedStatus,
    deletePatient,
    dischargePatient,
    displayAllPatients,
    displayPatientHistory,
    verifyBlockchain,
    generateHash,
    saveDataToFile,
    loadDataFromFile
};
