export function mergeRegion(previous, detected, region) {
  const {x, y, w, h} = region;
  const outside = previous?.groups.flatMap(group => {
    const words = group.words.filter(([, left, top, width, height, , fragments = []]) =>
      [[left,top,width,height], ...fragments].every(([left,top,width,height]) => {
        const cx = left + width / 2, cy = top + height / 2;
        return cx < x || cx > x + w || cy < y || cy > y + h;
      }));
    return words.length ? [{...group, words}] : [];
  }) || [];
  return {...detected, groups: [...outside, ...detected.groups]};
}
