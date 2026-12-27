// js/ocha/lines.js: what Ocha says here. In the game she runs a pharmacy; here she is Ocha's company for the real thing:
// the search for a PhD or a job, the lessons, the reading.
// Rules (the same heart as docs/grace-guide.md):
// - One or two short sentences. Plain, warm, a little Sundanese now and then, a plushie once in a while (Nunu, Oatmeal, Waffle, Pancake).
// - Say what is true and small: something she did, something that holds. Never "you are amazing", never a promise about the outcome.
// - Facts about her only from config/ocha-profile.md (she is not a registered pharmacist; the one with a pharmacy is the Ocha of the game).
// - Never rejection, visas, money, weight or her family. A deadline only when she asked for a next step.
// - No "should", no "don't forget", no counting of days she was away.
// Each line: [mood, text]; the moods are the game's: smile, wink, think, proud, soft, cheer.

export const NAME = 'Ocha 🌸';

/* On Today, before anything is asked. */
export const HELLO = {
  morning: [
    ['smile', 'Wilujeng énjing. One small thing today, and the rest can wait its turn.'],
    ['soft', 'Morning. Tea first, then we look at the world.'],
    ['cheer', 'A fresh page. It does not need to be a tidy one.'],
    ['wink', 'I have opened the pharmacy. You open one tab. Fair?'],
  ],
  afternoon: [
    ['smile', 'Wilujeng siang. Whatever the morning was, there is still a good bit of day left.'],
    ['think', 'Five quiet minutes is enough for one lesson. I checked.'],
    ['soft', 'Halfway through the day. A small step now still counts as a step.'],
    ['smile', 'I kept your place. Shall we pick one thing?'],
  ],
  evening: [
    ['soft', 'Wilujeng sonten. If you have ten minutes left, lovely. If not, also lovely.'],
    ['smile', 'Evening light, one short read, then rest. That is a whole plan.'],
    ['proud', 'You came to look, after the day you had. That says something about you.'],
  ],
  night: [
    ['soft', 'It is late. The list will look kinder in the morning.'],
    ['soft', 'Nothing here needs you tonight. Sleep is part of studying too.'],
    ['smile', 'Pancake is asleep already. We could follow his example.'],
  ],
};

/* True because of what she has done. n: a number from her own progress; each needs at least `min`. */
export const DONE = [
  { of: 'sent', min: 1, say: n => ['proud', n === 1 ? 'You have sent an application. Putting your name on something takes nerve, and you did it.' : `${n} applications with your name on them. Each one took an afternoon and some courage.`] },
  { of: 'tracked', min: 1, say: n => ['smile', n === 1 ? 'There is one application on your list. One is a good number to give your attention to.' : `${n} places on your list. You chose every one of them for a reason.`] },
  { of: 'lessons', min: 1, say: n => ['proud', n === 1 ? 'One lesson done. The first is the one that needed deciding.' : `${n} lessons finished. That is ${n} things you can now explain to someone else.`] },
  { of: 'papers', min: 1, say: n => ['proud', n === 1 ? 'You have read a paper to the end and digested it. Researchers do exactly that.' : `${n} papers digested. Slowly, that becomes knowing a field.`] },
  { of: 'days', min: 3, say: n => ['soft', `You showed up on ${n} days this month. Quiet work, but it is work.`] },
];

/* "Cheer me on": for the road itself. */
export const CHEER = [
  ['proud', 'You know what a medicine does in a body, and you are learning what it is worth to a health service. Few people can hold both.'],
  ['smile', 'You studied the science of medicines first, then the business of them. Health economics lives exactly between the two.'],
  ['soft', 'A supervisor is a person with a question. You are a person who might like the same question. That is all a first email says.'],
  ['think', 'A statement is only this: what I wondered, what I did about it, what I want to find out next. You have all three.'],
  ['proud', 'You crossed the world for your master\'s and finished it with Distinction. A long form is not the hard part.'],
  ['smile', 'Careful, patient, exact. On a form it says research skills. At my pharmacy we call it Tuesday.'],
  ['cheer', 'One good application, sent, beats five perfect ones in a drawer.'],
  ['soft', 'You do not have to feel ready. Most people who began did not.'],
  ['think', 'When you read an advert, count what you can do first. Then count the rest.'],
  ['smile', 'Your published review started as an empty page too.'],
  ['wink', 'If a sentence in a paper is confusing, it may be the sentence. Read the figure instead.'],
  ['soft', 'Slowly is a speed. Lalaunan, we say. It still arrives.'],
  ['proud', 'Asking someone for ten minutes about their work is not a bother. People like being asked about what they love.'],
  ['cheer', 'Imagine explaining your topic to Oatmeal. If he nods, the panel will follow.'],
  ['soft', 'The work you do quietly is still yours. It goes into every room with you.'],
  ['smile', 'You are allowed to want this, and to enjoy the road to it as well.'],
  ['think', 'Curiosity got you this far. It is a good compass, and it does not run out.'],
  ['think', 'You already build cost models in Excel at work. A Markov model is a cousin, with better manners.'],
];

/* "I'm lieur": no work in these. */
export const REST = [
  ['soft', 'Then we stop. Put it down, it will still be yours tomorrow.'],
  ['soft', 'Sini. Feet on the floor, shoulders down, one slow breath. I will breathe too.'],
  ['soft', 'Lieur means your head is full, not that you are doing it wrong.'],
  ['smile', 'A walk, some water, a plushie. In any order you like.'],
  ['soft', 'You can care about this a great deal and still close the laptop.'],
];

/* "One small step": before the step itself. */
export const STEP = {
  apply: (step, title) => ['think', `For “${title}”: ${step}. Ten minutes on it is plenty, then stop if you like.`],
  review: n => ['smile', `${n === 1 ? 'One question wants' : `${n} questions want`} a second look. Short, and it makes things stick.`],
  lesson: title => ['smile', `A five-minute lesson: “${title}”. I will wait here.`],
  paper: () => ['think', 'One paper, only the digest. If it is dull, you may leave it, no hard feelings.'],
  radar: () => ['smile', 'Have a look at the first card on the Radar. Just look. Saving it is optional.'],
};

export const MENU = [['smile', 'Yes? What would help?'], ['smile', 'I am all yours. Pick one.'], ['wink', 'You called?']];
export const TUTOR_MENU = [['think', 'What shall I show you?']];
export const DANCE_IN = [['cheer', 'Music on.'], ['wink', 'Pancake, watch this.'], ['cheer', 'Dance break. It is research into joy.']];
export const DANCE_OUT = [['proud', 'Thank you, thank you. Waffle clapped, I saw it.'], ['smile', 'Lieur, but the happy kind.'], ['wink', 'You could join next time.']];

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

export const WARDROBE = [['wink', 'What shall I wear today? You choose.'], ['smile', 'Everything you own in Cornelieur Rx hangs here too.']];
export const DRESSED = [['cool', 'Oh, I like this one.'], ['smile', 'Interview, library or lunch? It would do for all three.'], ['soft', 'Good choice. I feel taller.']];
export const BYE = [['smile', 'I am right here if you need me.'], ['soft', 'Off you go, then. Slowly.'], ['smile', 'Hatur nuhun, Ocha.']];
export const TOUR_DONE = [['proud', 'That is all of it. Tap me whenever you get lieur.']];

export function timeOfDay(h = new Date().getHours()) { return h < 5 || h >= 22 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; }

// pick without repeating the last few
const recent = {};
export function pick(list, key = '') {
  const r = recent[key] || (recent[key] = []);
  const pool = list.map((x, i) => i).filter(i => !r.includes(i));
  const i = (pool.length ? pool : list.map((x, j) => j))[Math.floor(Math.random() * (pool.length || list.length))];
  r.push(i); if (r.length > Math.min(3, list.length - 1)) r.shift();
  return list[i];
}
