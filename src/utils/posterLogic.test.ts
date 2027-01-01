import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportFilename,
  clampCollageUpload,
  computeCoverCrop,
  extractDateParts,
  formatIndonesianDate,
  getDynamicCollageRects,
  getPhotoSlotLayout,
  getRatioDimensions,
  hitTestPhotoSlot,
  isLightColor,
  parseISODate,
  slugifyFilename,
  validatePostInput,
  wrapTextLines,
} from './posterLogic';

test('getRatioDimensions returns exact Instagram pixel specifications', () => {
  assert.deepEqual(
    { w: getRatioDimensions('4:5').width, h: getRatioDimensions('4:5').height },
    { w: 1080, h: 1350 }
  );
  assert.deepEqual(
    { w: getRatioDimensions('1:1').width, h: getRatioDimensions('1:1').height },
    { w: 1080, h: 1080 }
  );
  assert.deepEqual(
    { w: getRatioDimensions('9:16').width, h: getRatioDimensions('9:16').height },
    { w: 1080, h: 1920 }
  );
});

test('parseISODate validates calendar dates strictly', () => {
  assert.ok(parseISODate('2026-03-15'));
  assert.equal(parseISODate('2026-02-30'), null);
  assert.equal(parseISODate('15-03-2026'), null);
  assert.equal(parseISODate(''), null);
});

test('formatIndonesianDate formats dates with and without weekday and honors overrides', () => {
  assert.equal(formatIndonesianDate('2026-03-15', true), 'Minggu, 15 Maret 2026');
  assert.equal(formatIndonesianDate('2026-03-15', false), '15 Maret 2026');
  assert.equal(
    formatIndonesianDate('2026-03-15', true, '15–17 Maret 2026'),
    '15–17 Maret 2026'
  );
  assert.equal(formatIndonesianDate('invalid', true), '');
});

test('extractDateParts returns zero-padded day and Indonesian month labels', () => {
  assert.deepEqual(extractDateParts('2026-08-05'), {
    day: '05',
    monthShort: 'Agu',
    monthFull: 'Agustus',
    year: '2026',
    weekday: 'Rabu',
  });
});

test('computeCoverCrop handles zoom and clamps pan offsets inside image bounds', () => {
  // Square image into 4:5 portrait target (zoom 1)
  const crop = computeCoverCrop(1000, 1000, 1080, 1350, { zoom: 1, offsetX: 0, offsetY: 0 });
  assert.equal(crop.sw, 800);
  assert.equal(crop.sh, 1000);
  assert.equal(crop.sx, 100);
  assert.equal(crop.sy, 0);

  // Zoomed crop with extreme pan offset stays safely clamped
  const zoomed = computeCoverCrop(1000, 1000, 1000, 1000, { zoom: 2, offsetX: 5, offsetY: -5 });
  assert.equal(zoomed.sw, 500);
  assert.equal(zoomed.sh, 500);
  assert.equal(zoomed.sx, 0);
  assert.equal(zoomed.sy, 500);
});

test('wrapTextLines wraps cleanly and truncates with ellipsis past maxLines', () => {
  const measure = (s: string) => s.length * 10;
  const lines = wrapTextLines(
    'Rapat Koordinasi dan Seminar Pelayanan Publik Daerah Tahun Ini',
    160,
    measure,
    2
  );
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith('…'));
  assert.ok(measure(lines[1]) <= 160);
});

test('slugifyFilename and buildExportFilename create clean Instagram export names', () => {
  assert.equal(slugifyFilename('Rapat Koordinasi #1: Pelayanan!'), 'rapat-koordinasi-1-pelayanan');
  assert.equal(
    buildExportFilename('Workshop Literasi Digital', '2026-12-31', '4:5', 'png'),
    'bingkaipost-workshop-literasi-digital-2026-12-31-4x5.png'
  );
  assert.equal(
    buildExportFilename('Workshop Literasi Digital', '', '1:1', 'jpeg'),
    'bingkaipost-workshop-literasi-digital-tanpa-tanggal-1x1.jpg'
  );
});

test('validatePostInput catches empty title, missing photo, and invalid dates', () => {
  const invalid = validatePostInput({
    title: '   ',
    dateValue: '',
    dateOverride: '',
    photoSrc: null,
    showDate: true,
  });
  assert.ok(invalid.title);
  assert.ok(invalid.date);
  assert.ok(invalid.photo);

  const valid = validatePostInput({
    title: 'Pelatihan Humas',
    dateValue: '',
    dateOverride: '10–12 Mei 2026',
    photoSrc: 'data:image/png;base64,abc',
    showDate: true,
  });
  assert.deepEqual(valid, {});
});

test('validatePostInput enforces minimum 2 photos for collage templates', () => {
  const tooFew = validatePostInput({
    title: 'Rapat Koordinasi',
    dateValue: '2026-12-31',
    dateOverride: '',
    photoSrc: 'data:image/png;base64,abc',
    showDate: true,
    minPhotos: 2,
    photoCount: 1,
  });
  assert.ok(tooFew.photo?.includes('minimal 2'));

  const okTwo = validatePostInput({
    title: 'Rapat Koordinasi',
    dateValue: '2026-12-31',
    dateOverride: '',
    photoSrc: 'data:image/png;base64,abc',
    showDate: true,
    minPhotos: 2,
    photoCount: 2,
  });
  assert.equal(okTwo.photo, undefined);
});

test('getPhotoSlotLayout generates non-overlapping rects for 2 and 3 photos', () => {
  const area = { x: 40, y: 100, w: 1000, h: 800 };
  const gap = 20;

  const twoStacked = getPhotoSlotLayout(2, area, gap, 'hero-top');
  assert.equal(twoStacked.length, 2);
  assert.equal(twoStacked[0].w, 1000);
  assert.ok(twoStacked[1].y >= twoStacked[0].y + twoStacked[0].h + gap - 0.01);

  const twoSide = getPhotoSlotLayout(2, area, gap, 'split-vertical');
  assert.equal(twoSide.length, 2);
  assert.ok(twoSide[1].x >= twoSide[0].x + twoSide[0].w + gap - 0.01);

  const threeHero = getPhotoSlotLayout(3, area, gap, 'hero-top');
  assert.equal(threeHero.length, 3);
  assert.equal(threeHero[0].w, 1000);
  assert.ok(threeHero[2].x >= threeHero[1].x + threeHero[1].w + gap - 0.01);
  assert.ok(threeHero[1].y >= threeHero[0].y + threeHero[0].h + gap - 0.01);

  const threeSide = getPhotoSlotLayout(3, area, gap, 'split-vertical');
  assert.equal(threeSide.length, 3);
  assert.equal(threeSide[0].h, 800);
  assert.ok(threeSide[1].x >= threeSide[0].x + threeSide[0].w + gap - 0.01);
});

test('hitTestPhotoSlot identifies the exact slot under canvas coordinates', () => {
  const slots = getPhotoSlotLayout(3, { x: 0, y: 0, w: 1000, h: 1000 }, 20, 'hero-top');
  assert.equal(hitTestPhotoSlot(500, 200, slots), 0);
  assert.equal(hitTestPhotoSlot(100, 800, slots), 1);
  assert.equal(hitTestPhotoSlot(900, 800, slots), 2);
  assert.equal(hitTestPhotoSlot(1200, 500, slots), -1);
});

test('clampCollageUpload enforces maximum 3 photos and reports ignored extras', () => {
  const result = clampCollageUpload(['a', 'b'], ['c', 'd', 'e'], 3);
  assert.deepEqual(result.items, ['a', 'b', 'c']);
  assert.equal(result.ignoredCount, 2);

  const full = clampCollageUpload(['a', 'b', 'c'], ['d'], 3);
  assert.deepEqual(full.items, ['a', 'b', 'c']);
  assert.equal(full.ignoredCount, 1);
});

test('getDynamicCollageRects returns bottom hero plus 1 or 2 tilted floating cards within bounds', () => {
  const two = getDynamicCollageRects(2, 1080, 1350);
  assert.equal(two.length, 2);
  assert.equal(two[0].isHero, true);
  assert.equal(two[0].w, 1080);
  assert.equal(two[1].isHero, false);
  assert.ok(two[1].x >= 0 && two[1].x + two[1].w <= 1080);

  const three = getDynamicCollageRects(3, 1080, 1350);
  assert.equal(three.length, 3);
  assert.equal(three[0].isHero, true);
  assert.ok(three[1].tiltDeg < 0);
  assert.ok(three[2].tiltDeg > 0);
  assert.ok(three[2].x > three[1].x);
  assert.ok(three[2].x + three[2].w <= 1080);
});

test('isLightColor distinguishes dark vs light backgrounds for readable contrast', () => {
  assert.equal(isLightColor('#0F2A56'), false);
  assert.equal(isLightColor('#F8FAFC'), true);
});
