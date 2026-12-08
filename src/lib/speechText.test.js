import test from 'node:test';
import assert from 'node:assert/strict';
import { speechTextFor } from './speechText.js';

test('speech text: the English pronoun I is not read as a capital letter', () => {
  assert.equal(speechTextFor('I; me', 'en'), 'i, me');
  assert.equal(speechTextFor('I', 'en'), 'i');
  assert.equal(speechTextFor("I'm happy", 'en'), "i'm happy");
  assert.equal(speechTextFor('Ice; It', 'en'), 'Ice, It', 'only the lone I');
});

test('speech text: senses separated by « ; » are read as a list', () => {
  assert.equal(speechTextFor('ciel; jour', 'fr'), 'ciel, jour');
  assert.equal(speechTextFor('aujourd’hui ; maintenant', 'fr'), 'aujourd’hui, maintenant');
  assert.equal(speechTextFor('I', 'fr'), 'I', 'French text left as it is');
  assert.equal(speechTextFor('  ', 'en'), '');
  assert.equal(speechTextFor(undefined), '');
});
