function isRpeChartData(data) {
  return data != null && typeof data === 'object' && ('BPMList' in data || 'META' in data || 'judgeLineGroup' in data);
}

export function shouldUseOptionalChartReader(name, data) {
  return /\.(pec)$/i.test(name) || (/\.json$/i.test(name) && (!/^twphigros-chart\.json$/i.test(name) || isRpeChartData(data)));
}
