/** The points of a star with many tips, around 0 and up to 60 away. */
export const burst = (tips: number) =>
  Array.from({ length: tips * 2 }, (_, index) => {
    const angle = (index * Math.PI) / tips;
    const reach = index % 2 ? 50 : 60;
    return `${reach * Math.cos(angle)},${reach * Math.sin(angle)}`;
  }).join(" ");
