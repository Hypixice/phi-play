import { PEC } from '@sim-phi/extends';
import { reader, splitPath } from './reader';
import { shouldUseOptionalChartReader } from './reader-route.js';
import { structChart } from './Chart';
import { structInfoData, structLineData } from './structInfo';
import md5 from 'md5';
reader.use({
  pattern: /\.(json|pec)$/i,
  type: 'json',
  read(i: ByteData): ChartReaderData | null {
    const { name, path } = splitPath(i.pathname);
    if (!shouldUseOptionalChartReader(name, i.data)) return null;
    const rpeData = PEC.parseRPE(i.text!, i.pathname, name);
    const { data, messages } = structChart(rpeData.data, i.pathname);
    const info = structInfoData([rpeData.info], path);
    const line = structLineData(rpeData.line, path);
    const { messages: msg, format } = rpeData;
    messages.push(...msg);
    return { pathname: i.pathname, type: 'chart', md5: md5(i.text!), data, msg: messages, info, line, format };
  }
});
reader.use({
  pattern: /\.pec$/i,
  type: 'text',
  read(i: ByteData): ChartReaderData {
    const pecData = PEC.parse(i.text!, i.pathname);
    const { data, messages } = structChart(pecData.data, i.pathname);
    const { messages: msg, format } = pecData;
    (messages as (BetterMessage | string)[]).push(...msg);
    return { pathname: i.pathname, type: 'chart', md5: md5(i.text!), data, msg: messages, format };
  }
});
reader.use({
  pattern: /^(Settings|info)\.txt$/i,
  type: 'text',
  mustMatch: true,
  read(i: ByteData): ChartInfoReaderData {
    const { path } = splitPath(i.pathname);
    const data = i.text!;
    const chartInfo = structInfoData(PEC.readInfo(data), path);
    return { pathname: i.pathname, type: 'info', data: chartInfo };
  }
});
// Phira/RPE 归档里的 info.yml 才是带 backgroundDim / level / charter 等完整信息的那份
reader.use({
  pattern: /(^|\/)info\.yml$/i,
  type: 'text',
  mustMatch: true,
  read(i: ByteData): ChartInfoReaderData {
    const { path } = splitPath(i.pathname);
    const raw: Record<string, string> = {};
    for (const line of i.text!.split(/\r?\n/)) {
      const m = /^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/.exec(line.trim());
      if (m == null) continue;
      const value = m[2].trim().replace(/^['"]|['"]$/g, "");
      if (value === "" || value === "null" || value === "~") continue;
      raw[m[1]] = value;
    }
    const mapped: Record<string, string | null> = {};
    if (raw.chart != null) mapped.Chart = raw.chart;
    if (raw.name != null) mapped.Name = raw.name;
    if (raw.level != null) mapped.Level = raw.level;
    if (raw.illustrator != null) mapped.Illustrator = raw.illustrator;
    if (raw.charter != null) mapped.Charter = raw.charter;
    if (raw.composer != null) mapped.Composer = raw.composer;
    if (raw.illustration != null) mapped.Image = raw.illustration;
    if (raw.music != null) mapped.Music = raw.music;
    if (raw.backgroundDim != null) mapped.BackgroundDim = raw.backgroundDim;
    if (raw.offset != null) mapped.Offset = raw.offset;
    if (raw.lineLength != null) mapped.LineLength = raw.lineLength;
    const chartInfo = structInfoData([mapped], path);
    return { pathname: i.pathname, type: 'info', data: chartInfo };
  }
});
reader.use({
  pattern: /(^|\/)extra\.json$/i,
  type: 'text',
  mustMatch: true,
  read(i: ByteData): ExtraReaderData {
    return { pathname: i.pathname, type: 'extra', data: i.text! };
  }
});
// Phira/RPE 谱面效果可以通过 "/xxx.glsl"、"/xxx.fs" 引用归档内的着色器
reader.use({
  pattern: /\.(glsl|fs|frag)$/i,
  type: 'text',
  read(i: ByteData): ShaderReaderData {
    const { name } = splitPath(i.pathname);
    return { pathname: i.pathname, type: 'shader', data: { name, source: i.text! } };
  }
});
if (Object.hasOwn(self, 'webp')) {
  reader.use({
    pattern: /\.webp$/i,
    type: 'binary',
    async read(i: ByteData): Promise<ImageReaderData> {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      const webp2canvas = Object.getOwnPropertyDescriptor(self, 'webp')?.value.default as (buffer: ArrayBuffer) => Promise<HTMLCanvasElement>;
      const img = await webp2canvas(i.buffer);
      const bitmap = await createImageBitmap(img);
      return { pathname: i.pathname, type: 'image', data: bitmap };
    }
  });
}
// reader.use({
//   pattern: /^\.ogg$/i,
//   type: 'binary',
//   async read(i: ByteData): Promise<MediaReaderData> {
//     const { OggVorbisDecoder } = await import('@wasm-audio-decoders/ogg-vorbis');
//     const decoder = new OggVorbisDecoder();
//     await decoder.ready;
//     const { channelData, samplesDecoded, sampleRate } = await decoder.decodeFile(new Uint8Array(i.buffer));
//     decoder.free();
//     const actx = new (window.AudioContext || window.webkitAudioContext)();
//     const ab = actx.createBuffer(channelData.length, samplesDecoded, sampleRate);
//     channelData.forEach((channel, idx) => ab.getChannelData(idx).set(channel));
//     return { pathname: i.pathname, type: 'media', data: { audio: ab, video: null } };
//   }
// });
