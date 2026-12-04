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

export const INTRO_ART = Object.freeze({
  store: './assets/optimized/backgrounds/intro_store.png',
  nanayStanding: './assets/intro/nanay_standing.webp',
  childStanding: './assets/intro/child_standing.webp',
  childWalking: './assets/intro/walking_child.webp',
  childBack: './assets/intro/back_of_child.webp',
  nanayTalking: './assets/intro/nanay_talking.webp',
  nanayPointing: './assets/intro/nanay_pointing.webp',
  nanayWaving: './assets/intro/nanay_waving.webp',
  nanayWalking: './assets/intro/nanay_walking.webp',
  childListening: './assets/intro/child_listening.webp',
  childNodding: './assets/intro/child_nodding.webp',
  childWaving: './assets/intro/child_waving.webp',
  leaving: './assets/intro/bubble_nanay_leaving.webp',
  storeBubble: './assets/intro/bubble_store.webp',
  agreeing: './assets/intro/bubble_child_agreeing.webp',
});

export const PRODUCT_ART = Object.freeze({
  candy: Object.freeze([
    './assets/optimized/products/candy.webp',
    './assets/optimized/products/candy_two.webp',
    './assets/optimized/products/candy_three.webp',
    './assets/optimized/products/candy_four.webp',
    './assets/optimized/products/candy_five.webp',
  ]),
  lollipop: './assets/optimized/products/lollipop.webp',
  coffee: './assets/optimized/products/coffee.webp',
  wafer: './assets/optimized/products/wafer.webp',
  'mint-candies': './assets/optimized/products/mint_candies.webp',
  'iced-gem': './assets/optimized/products/iced_gem.webp',
  'pic-a': './assets/optimized/products/pic_a.webp',
  chippy: './assets/optimized/products/chippy.webp',
  moby: './assets/optimized/products/moby.webp',
  shampoo: './assets/optimized/products/shampoo.webp',
  tiger: './assets/optimized/products/tiger.webp',
  soap: './assets/optimized/products/soap_bar.webp',
  'ri-chee': './assets/optimized/products/ri_chee.webp',
  conditioner: './assets/optimized/products/conditioner.webp',
  noodles: './assets/optimized/products/noodles.webp',
  'cup-noodles': './assets/optimized/products/cup_noodles.webp',
  'meat-loaf': './assets/optimized/products/meat_loaf.webp',
  royal: './assets/optimized/products/royal.webp',
  'coca-cola': './assets/optimized/products/coca_cola.webp',
  nestea: './assets/optimized/products/nestea_bottle.webp',
  pocky: './assets/optimized/products/pocky.webp',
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
  svgFemale: './assets/optimized/characters/svg_female.webp',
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
  playtime: './assets/optimized/ui/congratulations.webp',
  siesta: './assets/optimized/ui/nice_try.webp',
  practice: './assets/optimized/ui/practice_complete.webp',
});

export const ENDING_BACKGROUNDS = Object.freeze({
  playtime: './assets/optimized/backgrounds/good_endingbg.webp',
  siesta: './assets/optimized/backgrounds/bad_endingbg.webp',
});

export const SCREEN_ART = Object.freeze({
  welcome: Object.freeze([
    './assets/optimized/backgrounds/store_outside.webp',
    './assets/optimized/ui/play_button2.webp',
    './assets/optimized/ui/how_startbtn.webp',
  ]),
  registration: './assets/optimized/backgrounds/log_bg.webp',
  menu: './assets/optimized/backgrounds/store_outside.webp',
  modes: './assets/optimized/ui/gamemode_bg.webp',
  gameplay: './assets/optimized/backgrounds/inside_store_bg.webp',
  progress: './assets/optimized/backgrounds/progress_bg.webp',
  results: Object.freeze({
    playtime: './assets/optimized/backgrounds/success_bg.webp',
    siesta: './assets/optimized/backgrounds/fail_bg.webp',
    practice: './assets/optimized/backgrounds/success_bg.webp',
  }),
});
