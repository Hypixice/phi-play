interface Size {
  width: number;
  height: number;
}
const isSize = (value: unknown): value is Size => {
  const size = value as Size | null | undefined;
  return size != null && Number.isFinite(size.width) && Number.isFinite(size.height) && size.width > 0 && size.height > 0;
};
// 调节画面尺寸和全屏相关(返回source播放aegleseeker会出现迷之error)
// 注意：source 可能在背景/视频还没加载时就传进来（练习模式预览、切谱瞬间），
// 以前直接解构会在 null 上抛 "Cannot destructure property 'width' of 'e' as it is null"。
export function adjustSize(source: Size, dest: Size, scale: number): [number, number, number, number] {
  const dw = isSize(dest) ? dest.width : 0;
  const dh = isSize(dest) ? dest.height : 0;
  if (!isSize(source) || dw <= 0 || dh <= 0) return [0, 0, Math.max(0, dw), Math.max(0, dh)];
  const sw = source.width;
  const sh = source.height;
  if (dw * sh > dh * sw) return [dw * (1 - scale) / 2, (dh - dw * sh / sw * scale) / 2, dw * scale, dw * sh / sw * scale];
  return [(dw - dh * sw / sh * scale) / 2, dh * (1 - scale) / 2, dh * sw / sh * scale, dh * scale];
}