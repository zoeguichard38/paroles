import assert from 'node:assert/strict';
import test from 'node:test';
import { paginateItems } from '../public/js/pagination.js';

const items = Array.from({ length: 23 }, (_, index) => index + 1);

test('pagine les listes de plus de 10 éléments', () => {
  const firstPage = paginateItems(items, 1);
  const secondPage = paginateItems(items, 2);
  const thirdPage = paginateItems(items, 3);

  assert.equal(firstPage.items.length, 10);
  assert.equal(firstPage.totalPages, 3);
  assert.equal(secondPage.items.length, 10);
  assert.deepEqual(thirdPage.items, [21, 22, 23]);
});

test('limite la page à les bornes de la liste', () => {
  assert.equal(paginateItems(items, 99).page, 3);
  assert.equal(paginateItems(items, 0).page, 1);
});

test('gère une liste vide', () => {
  const result = paginateItems([], 1);

  assert.deepEqual(result.items, []);
  assert.equal(result.totalPages, 1);
  assert.equal(result.totalItems, 0);
});
