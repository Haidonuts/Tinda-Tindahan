// Media paths resolved from the application root.
export const AUDIO_ASSETS = Object.freeze({
  click: './assets/audio/click_button.mp3',
  correctAnswer: './assets/audio/correct_answer.mp3',
  wrongAnswer: './assets/audio/wrong_answer.mp3',
  timeUp: './assets/audio/times_up.mp3',
  success: './assets/audio/success_sound.mp3',
  failure: './assets/audio/fail_sound.mp3',
  arrival: './assets/audio/customer_arrives.mp3',
  background: './assets/audio/background_music.mp3',
  ending: './assets/audio/ending_sound.mp3',
});

export const PRODUCT_ART = Object.freeze({
  candy: Object.freeze([
    './assets/products/candy.png',
    './assets/products/candy_two.png',
    './assets/products/candy_three.png',
    './assets/products/candy_four.png',
    './assets/products/candy_five.png',
  ]),
  lollipop: './assets/products/lollipop.png',
  coffee: './assets/products/coffee.png',
  wafer: './assets/products/wafer.png',
  'mint-candies': './assets/products/mint_candies.png',
  'iced-gem': './assets/products/iced_gem.png',
  'pic-a': './assets/products/pic_a.png',
  chippy: './assets/products/chippy.png',
  moby: './assets/products/moby.png',
  shampoo: './assets/products/shampoo.png',
  tiger: './assets/products/tiger.png',
  soap: './assets/products/soap_bar.png',
  'ri-chee': './assets/products/ri_chee.png',
  conditioner: './assets/products/conditioner.png',
  noodles: './assets/products/noodles.png',
  'cup-noodles': './assets/products/cup_noodles.png',
  'meat-loaf': './assets/products/meat_loaf.png',
  royal: './assets/products/royal.png',
  'coca-cola': './assets/products/coca_cola.png',
  nestea: './assets/products/nestea_bottle.png',
  pocky: './assets/products/pocky.png',
});

export const MONEY_DISPLAY_ART = Object.freeze({
  1: './assets/ui/one_coin.png',
  5: './assets/ui/five_coin.png',
  10: './assets/ui/ten_coin.png',
  20: './assets/ui/twenty_coin.png',
  50: './assets/ui/fifty_bill.png',
  100: './assets/ui/hundred_bill.png',
});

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
  patient: Object.freeze([characters.patientChild, characters.patientAdultFemale, characters.patientAdultMale, characters.patientElderlyFemale]),
  normal: Object.freeze([characters.normalChild, characters.normalAdultFemale, characters.normalAdultMale, characters.normalElderly]),
  impatient: Object.freeze([characters.impatientChild, characters.impatientAdultFemale, characters.impatientAdultMale, characters.impatientElderly]),
});

export const STORY_ART = Object.freeze({
  mother: characters.svgFemale,
  child: characters.svgMale,
});

export const RESULTS_BANNERS = Object.freeze({
  playtime: './assets/ui/congratulations.png',
  siesta: './assets/ui/nice_try.png',
  practice: './assets/ui/practice_complete.png',
});

export const ENDING_BACKGROUNDS = Object.freeze({
  playtime: './assets/backgrounds/good_endingbg.png',
  siesta: './assets/backgrounds/bad_endingbg.png',
});
