/**
 * Dynamic poetic scripts, Nakhre teasing lines, floating whispers,
 * and the customizable secret love letter.
 * Every helper takes `name` and injects it seamlessly.
 */

export const getTeasingLines = (name) => [
  `Itni jaldi nahi, ${name} 😉`,
  'Pakad ke dikhao pehle!',
  'Thoda sa effort toh banta hai na? ✨',
  'Nakhre dekh rahe ho mere... try again 😌',
  'Okay okay, last time—promise! ❤️',
];

export const getRainQuotes = (name) => [
  `With you, ${name}, even the rain feels safe.`,
  `Every storm turns quiet the moment I think of you, ${name}.`,
  `Under one sky, one umbrella, one heartbeat — always ${name}.`,
  `If the world keeps raining, ${name}, I will still hold the light for you.`,
];

export const getGlobeQuotes = (name) => [
  `Every country says it differently. Every heart means ${name}.`,
  `Across oceans and time zones, every compass still points to ${name}.`,
  `Seven billion voices, and my favorite sound is still ${name}.`,
  `No matter which corner of Earth I stand on, home is ${name}.`,
];

export const getRoseQuotes = (name) => [
  `Love has no language, ${name} — yet every language knows how to say your name.`,
  `Every petal learned a new way to whisper that I adore you, ${name}.`,
  `If roses could speak, ${name}, every bloom in the garden would spell you.`,
  `Some things bloom once in a lifetime — for me, that was meeting you, ${name}.`,
];

export const getLoveWhispers = (name) => [
  `In every universe, I'd still find you, ${name}`,
  'My favorite notification is always you',
  `You make ordinary moments feel cinematic, ${name}`,
  'Somewhere between hello and forever, you became home',
  `Still my favorite daydream, ${name}`,
  'Even silence sounds gentle with you',
  `Every star feels closer when you smile, ${name}`,
  'You are the calm in my loudest nights',
];

export const getLoveLetter = (name) => ({
  salutation: `My Dearest ${name},`,
  paragraphs: [
    `If I could gather every quiet midnight star, every gentle drop of monsoon rain, and every word for love ever spoken across this earth, it still would not come close to explaining what you mean to me.`,
    `Somehow, without even trying, you turned my ordinary days into my favorite memories. You are the warmth in the cold, the softness in the noise, and the very first person I want to tell whenever something good happens.`,
    `So I built this little universe just for you—not because a screen could ever hold a feeling this real, but because you deserve a place where every language, every light, and every petal stops just to say your name.`,
    `Thank you for being you, ${name}. Thank you for your patience, your laugh, and the way you make my whole world feel lighter simply by being in it.`,
  ],
  closing: 'Always, endlessly yours,',
  signature: 'With all my heart',
  postscript: `P.S. In every version of forever, I still choose you, ${name}.`,
});
