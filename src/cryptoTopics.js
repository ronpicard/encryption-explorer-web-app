import { SNIPPETS } from './snippets.js'

/**
 * Teaching content. Facts were checked against NIST pages and published records in December 2026;
 * break times are order-of-magnitude notes, not security proofs.
 */

/** @param {ReadonlyArray<{ sortYear?: number, effectivenessRank?: number }>} topics
 *  @param {string} sortMode */
export function sortTopics(topics, sortMode) {
  const base = [...topics]
  if (sortMode === 'timeline') {
    base.sort((a, b) => (a.sortYear ?? 0) - (b.sortYear ?? 0))
  } else if (sortMode === 'effectiveness') {
    base.sort((a, b) => (b.effectivenessRank ?? 0) - (a.effectivenessRank ?? 0))
  }
  return base
}

export const DISCLAIMER =
  'Times are rough teaching estimates for recovering a key by the best known general attack. Real systems usually fall to something cheaper: leaked keys, bugs, side channels or people. The strength order compares different kinds of tool, so treat it as a guide.'

export const GLOSSARY = {
  symmetric:
    'One secret key both locks and unlocks. Fast enough for bulk data, but both sides must already share the key.',
  asymmetric:
    'A public key anyone may hold and a private key that stays secret. It lets strangers agree on keys and check signatures, but it is slower, so it normally only sets up a symmetric key.',
}

export const TOPICS = [
  {
    id: 'caesar',
    title: 'Caesar cipher',
    short: 'Caesar',
    timeline: 'c. 50 BCE',
    sortYear: -50,
    kind: 'symmetric',
    effectivenessRank: 1,
    effectivenessLabel: 'No protection',
    hook: 'Turn one ring and the whole alphabet moves with it.',
    usedFor: 'Private and military letters in late Republican Rome. Today: puzzles, teaching and ROT13 spoilers.',
    replacedBy: 'Scrambled alphabets first, then ciphers that change alphabet as they go.',
    summary:
      'Every letter moves the same number of places along the alphabet. The shift is the entire secret, and there are only 25 useful ones.',
    origin: { lat: 41.9028, lng: 12.4964, city: 'Rome', label: 'Rome: where Suetonius places Caesar’s shifted letters' },
    invention: {
      who: 'Named after **Julius Caesar**. Suetonius, writing about AD 121, says he put D for A, a shift of three. We do not know who used a shift first.',
      where: 'Rome',
      when: 'Used around 50 BCE; described by Suetonius about 170 years later',
      narrative:
        'Few of Caesar’s enemies could read Latin at all, so even this thin disguise bought time. The rotating disk you see here is later: Leon Battista Alberti described cipher disks around 1467.',
    },
    math: {
      summary: 'Number the letters 0 to 25. Encrypting adds the key k, decrypting subtracts it, and both wrap around modulo 26.',
      formulas: ['c = (p + k) mod 26', 'p = (c − k) mod 26'],
    },
    implementationSteps: [
      'Pick a shift **k** from 1 to 25.',
      'Turn each letter into a number, A = 0 to Z = 25. Leave spaces and punctuation alone.',
      'Add **k** and wrap around modulo 26.',
      'Turn the number back into a letter.',
      'To decrypt, subtract **k**. Check the wrap: Z with k = 1 must give A.',
    ],
    flaws:
      'There are only 25 useful keys, and each letter keeps its habits: the common E simply becomes some other common letter. Changing one plaintext letter changes one ciphertext letter and nothing else.',
    classicalBreak:
      'By hand, minutes. By computer, instant. Try all the shifts and keep the one whose letter counts look most like English. **Break it** does exactly that.',
    quantumBreak: 'Irrelevant. There is nothing left to speed up when a person can try every key on paper.',
    timeToBreak: 'Instant',
    codeTitle: 'Shift every letter, then try every key',
    code: SNIPPETS.caesar,
  },
  {
    id: 'substitution',
    title: 'Monoalphabetic substitution',
    short: 'Substitution',
    timeline: 'Antiquity–1700s',
    sortYear: 850,
    kind: 'symmetric',
    effectivenessRank: 2,
    effectivenessLabel: 'Weak',
    hook: '400 septillion keys, undone by counting letters.',
    usedFor: 'Letters and diplomacy for centuries, often with extra code words. Mary, Queen of Scots relied on a richer version in 1586, and its decipherment helped convict her.',
    replacedBy: 'Polyalphabetic ciphers, then rotor machines, then modern block ciphers.',
    summary:
      'Swap every letter for another using one scrambled alphabet. The number of possible alphabets is enormous, yet the message keeps the rhythm of its language, and that gives it away.',
    origin: {
      lat: 33.3152,
      lng: 44.3661,
      city: 'Baghdad',
      label: 'Baghdad: where Al-Kindi wrote down how to break it',
    },
    invention: {
      who: 'The cipher has no single inventor. The breakthrough belongs to **Al-Kindi** (c. 801–873), who wrote the oldest known description of frequency analysis.',
      where: 'Used in many places. The marker shows **Baghdad**, home of the attack.',
      when: 'The cipher is ancient; Al-Kindi’s manuscript dates from around 850',
      narrative:
        'Al-Kindi’s advice still works: count the symbols in the message, count the letters in ordinary text of the same language, and match the most common to the most common.',
    },
    math: {
      summary:
        'The key is a permutation π of the alphabet. There are 26! of them, about 4 × 10²⁶ or 2⁸⁸, far more than DES has keys. The size of the key space does not save it.',
      formulas: ['c = π(p)', 'p = π⁻¹(c)', '26! ≈ 2^88.4'],
    },
    implementationSteps: [
      'Write the alphabet, then a scrambled alphabet below it. Every letter must appear exactly once.',
      'Build two lookup tables, one for each direction.',
      'Replace each letter by the one below it.',
      'A memorable key: write a keyword without repeats, then the unused letters.',
      'To break it: match letter counts to English, then keep swapping pairs that make the text read better.',
    ],
    flaws:
      'One plaintext letter always becomes the same ciphertext letter. Letter counts, pairs such as TH, doubled letters and word lengths all survive the disguise.',
    classicalBreak:
      'A few hundred letters are usually enough for a computer to solve it in well under a second. Very short messages are harder because the statistics are thin, and may have more than one sensible reading.',
    quantumBreak: 'No quantum computer needed. The attack climbs towards readable text instead of searching all 26! keys.',
    timeToBreak: 'Under a second, given a few hundred letters',
    codeTitle: 'Swap letters through a scrambled alphabet',
    code: SNIPPETS.substitution,
  },
  {
    id: 'vigenere',
    title: 'Vigenère cipher',
    short: 'Vigenère',
    timeline: '1553–1860s',
    sortYear: 1553,
    kind: 'symmetric',
    effectivenessRank: 3,
    effectivenessLabel: 'Weak when the key repeats',
    hook: 'The indecipherable cipher, until someone noticed the rhythm.',
    usedFor: 'Diplomatic and military messages, right up to the Confederate side in the American Civil War.',
    replacedBy: 'Keys that never repeat (the one-time pad), rotor machines, then modern ciphers.',
    summary:
      'A keyword chooses a different Caesar shift for each letter in turn. The same E can come out as several different letters, which flattens the counts that Al-Kindi used. For three centuries it was called the indecipherable cipher.',
    origin: { lat: 45.4408, lng: 12.3155, city: 'Venice', label: 'Venice: Bellaso’s booklet of 1553' },
    also: [{ lat: 48.8566, lng: 2.3522, city: 'Paris', label: 'Paris: Vigenère’s treatise, 1586' }],
    invention: {
      who: '**Giovan Battista Bellaso** published the repeating-keyword cipher. **Blaise de Vigenère** described a stronger autokey cipher and got the credit in the 19th century.',
      where: 'Bellaso’s booklet appeared in **Venice**; Vigenère’s treatise in **Paris**',
      when: '1553 (Bellaso) and 1586 (Vigenère)',
      narrative:
        'Charles Babbage broke it privately in the mid-1800s and never published. **Friedrich Kasiski** printed a general method in 1863: find the length of the keyword, and the cipher falls apart into simple Caesar ciphers.',
    },
    math: {
      summary:
        'Message letter i is shifted by key letter i mod m, where m is the length of the keyword. Every m-th letter therefore shares one Caesar shift.',
      formulas: ['cᵢ = (pᵢ + k[i mod m]) mod 26', 'pᵢ = (cᵢ − k[i mod m]) mod 26', 'IC ≈ 0.066 English, 0.038 random'],
    },
    implementationSteps: [
      'Reduce the keyword to letters and repeat it below the message.',
      'Find the message letter’s column and the key letter’s row in the table.',
      'Write down the letter where they cross. That is one Caesar shift.',
      'Move the key on only when you have used it on a letter.',
      'To break it: find the period with the **index of coincidence**, then solve each column as a Caesar cipher.',
    ],
    flaws:
      'The keyword repeats, so the shifts repeat. Split the text into columns at the right period and each column is just a Caesar cipher again.',
    classicalBreak:
      'With a short keyword and a few hundred letters, instant. The defence weakens as the message grows compared with the key.',
    quantumBreak:
      'Unnecessary. And if the key is truly random, as long as the message and used once, this becomes a one-time pad that no computer can break.',
    timeToBreak: 'Instant, for a short key and a long message',
    codeTitle: 'Repeat a keyword to choose each shift',
    code: SNIPPETS.vigenere,
  },
  {
    id: 'otp',
    title: 'One-time pad',
    short: 'One-time pad',
    timeline: '1882 / 1917–today',
    sortYear: 1917,
    kind: 'symmetric',
    effectivenessRank: 8,
    effectivenessLabel: 'Perfect, if never reused',
    hook: 'The only cipher proven unbreakable. Use the pad twice and it collapses.',
    usedFor: 'Diplomats, spies and high-security links that can afford to deliver key material by hand.',
    replacedBy: 'Not beaten, just impractical. Most systems share a short key and use AES or ChaCha20 instead.',
    summary:
      'Combine each bit of the message with a random bit from a pad that is as long as the message and used once. Every message of that length is then equally possible, so the ciphertext tells an eavesdropper nothing but its length.',
    origin: { lat: 40.7128, lng: -74.006, city: 'New York', label: 'New York: Vernam’s cipher at AT&T' },
    also: [{ lat: 38.5816, lng: -121.4944, city: 'Sacramento', label: 'Sacramento: Frank Miller’s earlier pad, 1882' }],
    invention: {
      who: '**Gilbert Vernam** of AT&T built the teleprinter version, and **Joseph Mauborgne** saw the key must be random and never repeat. **Frank Miller**, a Sacramento banker, had described a one-time pad in 1882.',
      where: 'New York, with Miller’s earlier idea in Sacramento',
      when: '1917 (patent granted in 1919); Shannon’s proof published in 1949',
      narrative:
        '**Claude Shannon** proved it perfectly secret, and that any perfectly secret cipher needs at least as much key as message. Soviet agents reused pad pages in the 1940s, and the US Venona project read some of their traffic as a result.',
    },
    math: {
      summary:
        'XOR gives 1 when two bits differ. Applying the same pad twice cancels it out, so encrypting and decrypting are the same step.',
      formulas: ['c = p ⊕ k', 'p = c ⊕ k', 'Reused pad: c₁ ⊕ c₂ = p₁ ⊕ p₂'],
    },
    implementationSteps: [
      'Get a pad from a **true or cryptographic** random source, never Math.random.',
      'Make it at least as long as the message.',
      'XOR message and pad, bit by bit.',
      'Deliver the pad to the receiver in advance by a safe route. This is the hard part.',
      'Destroy the pad after one use, and authenticate the message some other way.',
    ],
    flaws:
      'You need as much secret key as you have secrets. The pad also gives no protection against tampering: flip a ciphertext bit and the same message bit flips. Reuse removes the key completely.',
    classicalBreak:
      'Used properly: impossible, with any amount of computing. Used twice: XOR the two ciphertexts, the pad disappears, and the two messages can be teased apart.',
    quantumBreak: 'Still impossible when used properly. The proof is about information, not computing power, so faster machines change nothing.',
    timeToBreak: 'Never, if every pad is random and used once',
    codeTitle: 'XOR with a pad, and what reuse reveals',
    code: SNIPPETS.otp,
  },
  {
    id: 'des',
    title: 'DES',
    short: 'DES',
    timeline: '1977–2005',
    sortYear: 1977,
    kind: 'symmetric',
    effectivenessRank: 4,
    effectivenessLabel: 'Broken by brute force',
    hook: 'Sixteen rounds of crossing halves. Superb mixing, too few keys.',
    usedFor: 'Bank networks, cash machines and commercial products for a quarter of a century.',
    replacedBy: 'Triple DES as a stopgap, then AES.',
    summary:
      'DES cuts a 64-bit block into two halves. In each of 16 rounds one half is scrambled with a round key and XORed into the other, then the halves trade places. The design held up well. Its 56-bit key did not.',
    origin: { lat: 41.2707, lng: -73.7776, city: 'Yorktown Heights', label: 'Yorktown Heights, New York: IBM Research, home of Feistel’s work' },
    invention: {
      who: 'An IBM team building on **Horst Feistel’s** Lucifer cipher and led by **Walter Tuchman**, with **Don Coppersmith** among its designers. The NSA advised, and argued for a shorter key.',
      where: 'IBM in New York State: research in Yorktown Heights, development in Kingston',
      when: 'Published as FIPS 46 in January 1977; withdrawn in May 2005',
      narrative:
        'Outsiders feared that the unexplained S-boxes hid a back door. In fact they had been strengthened against differential cryptanalysis, a technique the public rediscovered around 1990.',
    },
    math: {
      summary:
        'A Feistel round is reversible whatever F does, because F’s input survives in the other half. F expands 32 bits to 48, XORs the round key, squeezes them through eight S-boxes and permutes the result.',
      formulas: ['Lᵢ = Rᵢ₋₁', 'Rᵢ = Lᵢ₋₁ ⊕ F(Rᵢ₋₁, Kᵢ)', '2⁵⁶ ≈ 7.2 × 10¹⁶ keys'],
    },
    implementationSteps: [
      'Pick 56 of the 64 key bits (the rest are parity) and derive sixteen 48-bit round keys.',
      'Shuffle the block with the initial permutation and split it into L and R.',
      'For each round: compute **F(R, Kᵢ)**, XOR it into L, swap the halves.',
      'Undo the last swap and apply the final permutation.',
      'To decrypt, run the same machine with the round keys in reverse order.',
    ],
    flaws:
      'The key has only 56 bits. The 64-bit block is a second problem: after about 2³² blocks under one key, repeats begin to leak information (the 2016 Sweet32 attack).',
    classicalBreak:
      'Volunteers took 96 days in 1997. The EFF’s purpose-built Deep Crack needed 56 hours in 1998, and 22 hours 15 minutes together with distributed.net in January 1999. By 2006 a roughly $10,000 FPGA machine averaged under nine days.',
    quantumBreak:
      'Grover’s algorithm would need about 2²⁸ steps in theory. Nobody would bother: ordinary hardware already does the job.',
    timeToBreak: 'About a day on dedicated hardware',
    codeTitle: 'A Feistel network that undoes itself',
    code: SNIPPETS.des,
  },
  {
    id: 'rsa',
    title: 'RSA public-key encryption',
    short: 'RSA',
    timeline: '1977–today',
    sortYear: 1977.5,
    kind: 'asymmetric',
    effectivenessRank: 5,
    effectivenessLabel: 'Strong today, not against quantum',
    hook: 'Publish the lock, keep the key. Multiplying is easy, un-multiplying is not.',
    usedFor: 'Digital signatures and certificates, secure email, and, before TLS 1.3, sending session keys to websites.',
    replacedBy: 'Elliptic curves for most new uses, and now post-quantum algorithms.',
    summary:
      'Anyone can lock a message with your public key, but only your private key opens it. Two people who have never met can communicate secretly. The security rests on how hard it is to split a huge number into its two prime factors.',
    origin: { lat: 42.3601, lng: -71.0942, city: 'Cambridge, MA', label: 'Cambridge, Massachusetts: Rivest, Shamir and Adleman at MIT' },
    also: [{ lat: 51.8994, lng: -2.0783, city: 'Cheltenham', label: 'Cheltenham: Clifford Cocks at GCHQ, 1973 (secret until 1997)' }],
    invention: {
      who: '**Ron Rivest, Adi Shamir and Leonard Adleman**. **Clifford Cocks** had found an equivalent method at GCHQ in 1973, kept secret until 1997.',
      where: 'MIT, Cambridge, Massachusetts',
      when: 'Devised in 1977, published in 1978',
      narrative:
        'Whitfield Diffie and Martin Hellman had proposed public-key cryptography in 1976 without a complete encryption scheme. RSA supplied one, and later made online shopping plausible.',
    },
    math: {
      summary:
        'Choose primes p and q, and publish n = p·q with an exponent e. The private exponent d undoes e, but finding it from the public key requires, as far as anyone knows, factoring n.',
      formulas: ['n = p·q     φ = (p−1)(q−1)', 'e·d ≡ 1 (mod φ)', 'c = mᵉ mod n     m = cᵈ mod n'],
    },
    implementationSteps: [
      'Generate two large random primes and multiply them. Real keys use n of 2048 bits or more.',
      'Pick **e**, usually 65537, sharing no factor with φ.',
      'Compute **d** with the extended Euclidean algorithm.',
      'Raise to a power by square-and-multiply, in constant time.',
      'Never encrypt raw numbers. Use **OAEP** padding for encryption and **PSS** for signatures.',
    ],
    flaws:
      'Textbook RSA, as shown here, is not secure: the same message always gives the same ciphertext. Weak random primes and bad padding have broken real systems. It is also slow, so it only ever protects a short key.',
    classicalBreak:
      'The largest RSA challenge number factored publicly is **RSA-896** (270 digits), in September 2026, on a large GPU cluster. That puts 1024-bit keys within reach of big organisations. 2048 bits remains far out of reach of known classical methods.',
    quantumBreak:
      '**Shor’s algorithm** would factor n efficiently on a large error-corrected quantum computer. Nobody has one. A 2025 estimate put RSA-2048 at under a million noisy qubits running for under a week, and some 2026 designs claim fewer on different hardware. NIST plans to deprecate quantum-vulnerable public-key algorithms after 2030 and disallow them after 2035.',
    timeToBreak: 'Out of reach at 2048 bits today; about a week on a future quantum computer',
    codeTitle: 'RSA from two small primes',
    code: SNIPPETS.rsa,
  },
  {
    id: 'aes',
    title: 'AES (Rijndael)',
    short: 'AES',
    timeline: '1998–today',
    sortYear: 1998,
    kind: 'symmetric',
    effectivenessRank: 7,
    effectivenessLabel: 'Trusted everywhere',
    hook: 'Four simple moves on a 4×4 grid, repeated until nothing is left of the message.',
    usedFor: 'Web traffic, Wi-Fi, disk encryption, messaging, VPNs. Most processors have instructions for it.',
    replacedBy: 'Nothing. It is still the standard. ChaCha20 is a common alternative where there is no AES hardware.',
    summary:
      'AES arranges 16 bytes in a 4×4 grid and stirs them: substitute each byte, slide the rows, mix the columns, add a round key. After two rounds every byte depends on every input byte. AES-128 does ten.',
    origin: { lat: 50.8798, lng: 4.7005, city: 'Leuven', label: 'Leuven, Belgium: Daemen and Rijmen’s Rijndael' },
    also: [{ lat: 39.1434, lng: -77.2014, city: 'Gaithersburg', label: 'Gaithersburg: NIST ran the open competition' }],
    invention: {
      who: '**Joan Daemen** and **Vincent Rijmen**. Their Rijndael cipher beat 14 other entries.',
      where: 'Belgium. Both studied at KU Leuven. NIST ran the contest from Gaithersburg, Maryland.',
      when: 'Submitted in 1998, chosen in October 2000, published as FIPS 197 in November 2001',
      narrative:
        'After the suspicion around DES, NIST chose its replacement in the open. Cryptographers around the world attacked the finalists for years, and that public scrutiny is a large part of why AES is trusted.',
    },
    math: {
      summary:
        'Bytes are elements of the finite field GF(2⁸). SubBytes takes an inverse in the field, the only non-linear step. MixColumns multiplies each column by a fixed matrix, so one changed byte changes all four.',
      formulas: ['SubBytes → ShiftRows → MixColumns → AddRoundKey', 'Last round skips MixColumns', 'Rounds: 10, 12 or 14 for 128, 192 or 256-bit keys'],
    },
    implementationSteps: [
      'Expand the key into one 16-byte round key per round, plus one.',
      'XOR the first round key into the block.',
      'Each round: **SubBytes, ShiftRows, MixColumns, AddRoundKey**.',
      'Leave out MixColumns in the last round.',
      'Handle long messages with an authenticated mode such as **AES-GCM**, with a fresh nonce every time.',
    ],
    flaws:
      'The cipher is sound; misuse is not. ECB mode shows patterns through the encryption, a repeated GCM nonce is disastrous, and careless software can leak the key through timing.',
    classicalBreak:
      'The best published attack on full AES-128 needs about 2¹²⁶ steps, barely less than trying all 2¹²⁸ keys. Testing a trillion keys a second, that would take about 10¹⁹ years.',
    quantumBreak:
      'Grover’s algorithm cuts 2¹²⁸ trials to about 2⁶⁴ steps on paper. They must run one after another and parallelise badly, so the real cost is far higher. AES-256 leaves an ample margin.',
    timeToBreak: 'No practical attack known',
    codeTitle: 'All of AES-128, checked against FIPS 197',
    code: SNIPPETS.aes,
  },
  {
    id: 'pqc',
    title: 'Post-quantum cryptography',
    short: 'Post-quantum',
    timeline: '2016–today',
    sortYear: 2016,
    kind: 'asymmetric',
    effectivenessRank: 6,
    effectivenessLabel: 'Built to outlast quantum',
    hook: 'Hide the secret in a little noise, in a space with hundreds of dimensions.',
    usedFor: 'Key exchange in browsers, messaging and cloud services, usually alongside an elliptic curve.',
    replacedBy: 'It is the replacement. More families are being standardised in case one of them fails.',
    summary:
      'Shor’s algorithm would break RSA and elliptic curves, so public-key cryptography needs different hard problems. The leading one is learning with errors: equations that would be easy to solve, if each answer were not slightly wrong.',
    origin: { lat: 39.1434, lng: -77.2014, city: 'Gaithersburg', label: 'Gaithersburg, Maryland: NIST’s open competition' },
    also: [{ lat: 40.7295, lng: -73.9965, city: 'New York', label: 'Learning with errors: Oded Regev, 2005 (now at NYU)' }],
    invention: {
      who: 'International teams competing in a process run by **NIST**. **Oded Regev** introduced learning with errors in 2005; ML-KEM grew out of the **CRYSTALS-Kyber** submission.',
      where: 'Worldwide. The marker shows NIST in Gaithersburg, Maryland.',
      when: 'Call for proposals in 2016; first three standards published on 13 August 2024',
      narrative:
        'The standards are **ML-KEM** (FIPS 203) for key exchange, and **ML-DSA** (FIPS 204) and **SLH-DSA** (FIPS 205) for signatures. FN-DSA (FIPS 206) is still in development, and HQC was chosen in 2025 as a backup. In 2026 about 73% of human web connections to Cloudflare used post-quantum key exchange.',
    },
    math: {
      summary:
        'Publish A and b = A·s + e, where s is secret and e is small noise. Finding s from A and b is learning with errors. ML-KEM does this with polynomials instead of plain numbers, which keeps keys small.',
      formulas: ['b = A·s + e  (mod q)', 'v − u·s ≈ bit · q/2', 'ML-KEM: q = 3329, polynomials of 256 terms'],
    },
    implementationSteps: [
      'Use a vetted library and the standard parameters: ML-KEM-768 is the usual choice.',
      'The receiver publishes an encapsulation key (1184 bytes for ML-KEM-768).',
      'The sender runs **Encaps**, which returns a ciphertext (1088 bytes) and a fresh shared secret.',
      'The receiver runs **Decaps** to get the same secret, then both use AES or ChaCha20.',
      'During the changeover combine it with X25519: both secrets feed the key derivation, so an attacker must break both.',
    ],
    flaws:
      'Keys and messages are larger than elliptic-curve ones, and implementations must resist side channels. The mathematics is younger than factoring, which is why hybrids and backup families matter.',
    classicalBreak:
      'No practical attack is known at the standard sizes. Cost estimates still shift as lattice attacks improve, so the parameters include a margin.',
    quantumBreak:
      'Shor’s algorithm does not apply. In November 2026 researchers at Anthropic published a quasi-polynomial quantum algorithm for structured lattices. It only wins at sizes far beyond real use: a review put its cost against ML-KEM-512 above 2¹⁰⁰⁰ operations. ML-KEM stands, but this is why designs should stay easy to change.',
    timeToBreak: 'No practical attack known, classical or quantum',
    codeTitle: 'Hide one bit with learning with errors',
    code: SNIPPETS.pqc,
  },
]

/** Highest effectivenessRank in TOPICS (contiguous 1…N scale). */
export const EFFECTIVENESS_MAX = Math.max(...TOPICS.map((t) => t.effectivenessRank))
