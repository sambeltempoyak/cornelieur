// js/ocha/lines.js — what Little Ocha says. Short, warm, a little Sundanese.
// Rules: one or two short sentences; plushies are Nunu, Oatmeal (teddy), Waffle and Pancake (pups);
// Barbie and Disney Princess nods by character traits only (no lyrics, no long quotes);
// no nudges about jobs or deadlines, and nothing about stress, rejections, visas or money.

export const NAME = 'Little Ocha';

export const GREET = {
  morning: [
    'Wilujeng énjing, Ochaaa! 🌸 Hug first, everything else later.',
    'Good morning, sunshine! Come here, come here!',
    'Morning, geulis! I saved the very first hug of the day for you.',
  ],
  afternoon: [
    'Ocha is here! Big hug incoming!',
    'Wilujeng siang! I missed you. Hug?',
    'Hiii! Sini, peluk dulu 🤗',
  ],
  evening: [
    'Good evening, Ocha! Hug time 🤗',
    "You're back! I kept your seat warm.",
    'Wilujeng sonten! One cosy hug coming up.',
  ],
  night: [
    'Still awake, Ocha? A soft, sleepy hug then.',
    'Psst, night owl! Gentle hug, very quiet.',
  ],
};

export const AGAIN = ['You came back! Mini hug!', 'Again? Yay! Hug!', 'Hehe, hello again 🌸'];

// after the hug: a plushie or a princess, alternating
export const PLUSH = [
  'Oatmeal says you give the best hugs. He is a teddy, he would know.',
  'Waffle and Pancake say hi! That\'s a whole breakfast of cuteness. 🧇🥞',
  'Did Nunu get a squeeze today? Nunu\'s softness is legendary.',
  'Pancake\'s floppy ears are the cutest thing in London. Fact.',
  'Waffle is so fluffy, even Elsa would want to cuddle him. No ice though!',
  'If Oatmeal were a Disney sidekick, he\'d be the one who hugs everybody.',
  'Tell Nunu, Oatmeal, Waffle and Pancake I said hello. In that order. Okay, any order.',
  'I think Pancake is taking a nap on your pillow again. Shhh.',
];

export const PRINCESS = [
  'Belle loved her library. You have one too, the Library tab! 📚',
  'Today has Moana energy: one little wave at a time. 🌊',
  'Merida would say: be brave, and bring snacks.',
  'Mulan learned everything step by step. So can we. 🌸',
  'Barbie has her dream house. You have a dream flower stall. 🌷',
  'Tiana says a dream needs a little work and a lot of beignets.',
  'Snow White sings to the birds. I just hum to Pancake.',
  'Aurora would nap right here. Honestly? Valid.',
  'Odette in Barbie of Swan Lake was braver than she knew. Like you.',
  'Rapunzel finally saw her lanterns. Little lights find you too. ✨',
];

export const MENU = ['Hmm? You called me? 🌸', 'What shall we do, Ocha?', 'Hehe, hi! Pick one!', 'I\'m all yours. What\'s it gonna be?'];
export const TUTOR_MENU = ['What shall I show you?', 'Okay, Professor Little Ocha is ready! 🎓'];

export const DANCE_IN = [
  'Music on! 🎶 Twelve Dancing Princesses style!',
  'A little twirl, like Aurora in the forest?',
  'Dance break! Pancake, watch this.',
  'Barbie ballet mode: on. 🩰',
];
export const DANCE_OUT = ['Ta-da! *curtsy*', 'Did Waffle clap? I think Waffle clapped.', 'Hehe, I\'m dizzy. Lieur, but happy!', 'Encore? Okay maybe later 😆'];

export const JOKES = [
  ['Why did Cinderella get kicked off the football team?', 'She kept running away from the ball! 😆'],
  ['What do you call a dog magician?', 'A labracadabrador! Pancake loved that one. 🐶✨'],
  ['Why don\'t teddy bears ever want dessert?', 'Because they\'re always stuffed! Sorry, Oatmeal.'],
  ['Why did Waffle sit in the shade?', 'He didn\'t want to be a hot dog! 🌭'],
  ['What did Snow White say while waiting for her photos?', 'Someday my prints will come! 📸'],
  ['How does Rapunzel send messages?', 'Hair mail! 💌'],
  ['What do you call a sleepy dinosaur?', 'A dino-snore! Like Aurora, but bigger. 🦕'],
  ['Why are fish so clever?', 'Because they live in schools! Ariel told me. 🐟'],
  ['What does a cloud wear under its raincoat?', 'Thunderwear! ⛈️'],
  ['Why did the teddy bear cross the road?', 'To give Ocha a hug on the other side! 🧸'],
];

export const WARDROBE = ['What shall I wear today? You choose! 👗', 'Dress-up time! Pick something for me.'];
export const OUTFIT = {
  dress: ['The white dress. Classic!', 'Simple and sweet, like Oatmeal.'],
  casual: ['Tank top day: comfy and ready for anything.', 'Casual Ocha, off for a little walk. 🌿'],
  gym: ['Gym set on! Even just a stretch counts. 💪', 'Sporty! Waffle wants to come jogging too.'],
};
export const HAIR = { long: ['My long hair, the usual. 🌸', 'Long and dark, just how I like it.'], waves: ['Soft brown waves! A little new me. ✨', 'Waves today. Do you like them?'] };

export const BYE = ['Okay! I\'ll be right here. 🌸', 'Tap me anytime!', 'Bye-bye for now! *waves*', 'Hatur nuhun, Ocha!'];

export const TOUR_DONE = ['That\'s it! You know Cornelieur now. Proud of you! 🎓', 'Tour complete! Tap me whenever you get lieur.'];

export function timeOfDay(h = new Date().getHours()) { return h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 22 ? 'evening' : 'night'; }

// pick without repeating the last few
const recent = {};
export function pick(list, key = '') {
  const r = recent[key] || (recent[key] = []);
  const pool = list.map((x, i) => i).filter(i => !r.includes(i));
  const i = (pool.length ? pool : list.map((x, j) => j))[Math.floor(Math.random() * (pool.length || list.length))];
  r.push(i); if (r.length > Math.min(3, list.length - 1)) r.shift();
  return list[i];
}
