require('dotenv').config();
const express = require('express');
const bodyParser = require('body-parser');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const { createChallenge, randomInt, verifySolution } = require('altcha-lib');
const { deriveKey } = require('altcha-lib/algorithms/pbkdf2');

const contactLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 Minuten
    max: 5, // max. 5 Anfragen pro IP
    message: 'Too many requests!'
});

const challengeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 Minuten
    max: 60,
    message: 'Too many requests!'
});

// ALTCHA (selbst gehosteter Proof-of-Work-Spamschutz)
// Die Schlüssel werden bei jedem Start neu erzeugt. Dadurch ist keine Konfiguration nötig,
// und alte Challenges werden nach einem Neustart ungültig.
const ALTCHA_SECRET = crypto.randomBytes(32).toString('hex');
const ALTCHA_KEY_SECRET = crypto.randomBytes(32).toString('hex');
const ALTCHA_COST = 5000; // PBKDF2-Iterationen pro Versuch
const ALTCHA_TTL_SECONDS = 60 * 60;

// Bereits eingelöste Lösungen (Signatur -> Ablaufzeit), verhindert Wiederverwendung.
// Liegt im Speicher und setzt daher eine einzelne Backend-Instanz voraus.
const usedChallenges = new Map();

setInterval(() => {
    const now = Date.now() / 1000;
    for (const [signature, expiresAt] of usedChallenges) {
        if (expiresAt < now) usedChallenges.delete(signature);
    }
}, 10 * 60 * 1000).unref();

async function redeemAltcha(payload) {
    try {
        const { challenge, solution } = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
        const result = await verifySolution({
            challenge,
            solution,
            deriveKey,
            hmacSignatureSecret: ALTCHA_SECRET,
            hmacKeySignatureSecret: ALTCHA_KEY_SECRET
        });

        if (!result.verified || usedChallenges.has(challenge.signature)) return false;

        usedChallenges.set(challenge.signature, challenge.parameters.expiresAt);
        return true;
    } catch {
        return false; // fehlerhafter Payload
    }
}

const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port: process.env.MAIL_PORT,
    secure: false,
    auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASSWORD
    }
});

async function sendContactEmail({ name, email, message }) {
    const mailOptions = {
        from: `"${process.env.MAIL_FROM_NAME}" <${process.env.MAIL_FROM}>`,
        to: process.env.MAIL_RECEIVER,
        replyTo: email,
        subject: `Neue Nachricht von ${name}`,
        text: `Name: ${name}\nEmail: ${email}\n\nNachricht:\n${message}`
    };

    await transporter.sendMail(mailOptions);
}


const app = express();
app.set('trust proxy', 1);
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());

app.get('/contact-form/challenge', challengeLimiter, async (req, res) => {
    try {
        const challenge = await createChallenge({
            algorithm: 'PBKDF2/SHA-256',
            cost: ALTCHA_COST,
            counter: randomInt(1500, 3500),
            deriveKey,
            expiresAt: Math.floor(Date.now() / 1000) + ALTCHA_TTL_SECONDS,
            hmacSignatureSecret: ALTCHA_SECRET,
            hmacKeySignatureSecret: ALTCHA_KEY_SECRET
        });

        res.set('Cache-Control', 'no-store').json(challenge);
    } catch (err) {
        console.error(err);
        res.status(500).send('Internal Server Error');
    }
});

app.post('/contact-form', contactLimiter, async (req, res) => {
    const { name, email, message, altcha, website } = req.body || {};

    // Honeypot: Das Feld ist für Menschen unsichtbar und muss leer bleiben
    if (website) {
        return res.status(400).send('Spam check failed.');
    }

    // 1. Eingaben validieren
    if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).send('Please enter a valid name.');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (typeof email !== 'string' || !emailRegex.test(email)) {
        return res.status(400).send('Please enter a valid email adress.');
    }

    if (typeof message !== 'string' || message.trim().length < 5) {
        return res.status(400).send('Message is too short.');
    }

    if (typeof altcha !== 'string' || !altcha) {
        return res.status(400).send('Please complete the spam check.');
    }

    // 2. ALTCHA Validierung
    if (!(await redeemAltcha(altcha))) {
        return res.status(400).send('Spam check failed. Please try again.');
    }

    try {
        // Nachricht verarbeiten
        await sendContactEmail({ name, email, message });

        res.send('Message sent!');
    } catch (err) {
        console.error(err);
        res.status(500).send('Internal Server Error');
    }
});


app.listen(process.env.PORT, () => {
    console.log(`Server läuft auf Port ${process.env.PORT}`);
});
