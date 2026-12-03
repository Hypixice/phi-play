import test from 'node:test';
import assert from 'node:assert/strict';
import { shouldUseOptionalChartReader } from '../src/utils/reader-route.js';

test('shouldUseOptionalChartReader keeps twphigros-chart.json on the base JSON reader for PGS charts', () => {
  assert.equal(shouldUseOptionalChartReader('twphigros-chart.json', { formatVersion: 3, judgeLineList: [] }), false);
});

test('shouldUseOptionalChartReader still accepts PEC resources', () => {
  assert.equal(shouldUseOptionalChartReader('level.pec'), true);
});

test('shouldUseOptionalChartReader still accepts genuine optional chart JSON resources', () => {
  assert.equal(shouldUseOptionalChartReader('chart.json'), true);
});

test('shouldUseOptionalChartReader routes twphigros-chart.json to the optional reader for RPE charts', () => {
  assert.equal(shouldUseOptionalChartReader('twphigros-chart.json', { META: {}, BPMList: [], judgeLineGroup: [], judgeLineList: [] }), true);
});
