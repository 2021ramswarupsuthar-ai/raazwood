import test from 'node:test';
import assert from 'node:assert/strict';
import { faqsToText, parseFaqText, readFaqs } from '../../src/lib/faq.ts';
import { stockAlertSchema } from '../../src/lib/validators.ts';

test('faq text: Q/A pairs, optional A: prefix, blank lines ignored', () => {
  const faqs = parseFaqText('Q: Is it assembled?\nA: Yes, only legs to fit.\n\nQ: Mattress included?\nNo, sold separately.\nSee sizes above.');
  assert.deepEqual(faqs, [
    { q: 'Is it assembled?', a: 'Yes, only legs to fit.' },
    { q: 'Mattress included?', a: 'No, sold separately.\nSee sizes above.' },
  ]);
});

test('faq text: a question without an answer is dropped, text before the first Q is ignored', () => {
  assert.deepEqual(parseFaqText('hello\nQ: Lonely question?\nQ: Real one?\nA: Yes.'), [{ q: 'Real one?', a: 'Yes.' }]);
  assert.deepEqual(parseFaqText(''), []);
});

test('faq text: at most 12, and round-trips through the text form', () => {
  const many = Array.from({ length: 20 }, (_, i) => `Q: Question ${i}?\nA: Answer ${i}.`).join('\n');
  assert.equal(parseFaqText(many).length, 12);
  const two = [{ q: 'A?', a: 'B.' }, { q: 'C?', a: 'D.' }];
  assert.deepEqual(parseFaqText(faqsToText(two)), two);
});

test('faq json from the database: bad shapes are ignored', () => {
  assert.deepEqual(readFaqs(null), []);
  assert.deepEqual(readFaqs('x'), []);
  assert.deepEqual(readFaqs([{ q: 'Ok?', a: 'Yes' }, { q: '', a: 'x' }, { q: 'No answer', a: 5 }, null]), [{ q: 'Ok?', a: 'Yes' }]);
});

test('stock alert: accepts a mobile number or an email, needs consent', () => {
  const id = 'abcdefgh1234';
  const phone = stockAlertSchema.safeParse({ productId: id, contact: '+91 98765-43210', consent: true });
  assert.ok(phone.success);
  assert.equal(phone.data.phone, '9876543210');
  assert.equal(phone.data.email, null);
  const mail = stockAlertSchema.safeParse({ productId: id, contact: ' Me@Example.COM ', consent: true });
  assert.ok(mail.success);
  assert.equal(mail.data.email, 'me@example.com');
  assert.equal(mail.data.contact, 'me@example.com');
  assert.ok(!stockAlertSchema.safeParse({ productId: id, contact: '12345', consent: true }).success);
  assert.ok(!stockAlertSchema.safeParse({ productId: id, contact: 'not-an-email@', consent: true }).success);
  assert.ok(!stockAlertSchema.safeParse({ productId: id, contact: '9876543210', consent: false }).success);
});
