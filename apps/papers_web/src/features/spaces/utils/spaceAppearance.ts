function channels(color: string) {
  return /^#[0-9a-f]{6}$/i.test(color)
    ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    : null;
}
export function spaceTextColor(color: string) {
  const rgb = channels(color);
  return rgb && rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 155
    ? '#302d35'
    : '#ffffff';
}
export function lightFolderColor(color: string) {
  const rgb = channels(color);
  if (!rgb) return '#d9dee7';
  if (rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 >= 170) return color;
  return (
    '#' +
    rgb
      .map((c) =>
        Math.round(c * 0.25 + 255 * 0.75)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}
