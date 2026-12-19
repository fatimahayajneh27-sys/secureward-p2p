const { addPatient, displayAllPatients, verifyBlockchain } = require('./bed-sync.js');

const patient = addPatient(
    'Khaled Omar',
    'Asthma',
    'Pulmonology',
    305,
    7,
    'Dr. Nour'
);

displayAllPatients();

if (patient) {
    verifyBlockchain(patient.id);
}
