// Bind only verified collaborator paths here.
export const AUDIO_ASSETS = Object.freeze({});

const characters = Object.freeze({
  impatientAdultFemale: './assets/characters/impatient_adult_female.png',
  impatientAdultMale: './assets/characters/impatient_adult_male.png',
  impatientChild: './assets/characters/impatient_child.png',
  impatientElderly: './assets/characters/impatient_elderly.png',
  normalAdultFemale: './assets/characters/normal_adult_female.png',
  normalAdultMale: './assets/characters/normal_adult_male.png',
  normalChild: './assets/characters/normal_child.png',
  normalElderly: './assets/characters/normal_elderly.png',
  patientAdultFemale: './assets/characters/patient_adult_female.png',
  patientAdultMale: './assets/characters/patient_adult_male.png',
  patientChild: './assets/characters/patient_child.png',
  patientElderlyFemale: './assets/characters/patient_elderly_female.png',
  svgFemale: './assets/characters/svg_female.png',
  svgMale: './assets/characters/svg_male.png',
});

export const CUSTOMER_ART = Object.freeze({
  patient: Object.freeze([characters.patientChild, characters.patientAdultMale, characters.patientElderlyFemale]),
  normal: Object.freeze([characters.normalChild, characters.normalAdultFemale, characters.normalAdultMale, characters.normalElderly]),
  impatient: Object.freeze([characters.impatientChild, characters.impatientAdultFemale, characters.impatientAdultMale, characters.impatientElderly]),
});

// The patient adult female original is labelled Nanay. Confirm whether it is
// a customer or story character. The two svg-named PNGs have no verified role.
export const UNASSIGNED_CHARACTER_ART = Object.freeze({
  patientAdultFemale: characters.patientAdultFemale,
  svgFemale: characters.svgFemale,
  svgMale: characters.svgMale,
});
