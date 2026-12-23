// Numbers as words, and words the way the speech model writes them.
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
export const number = n => (n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''));
export const plain = text => text.toLowerCase().replace(/’/g, "'").replace(/[^a-z' ]+/g, ' ').trim().replace(/ +/g, ' ');
