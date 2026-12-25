// How wide a letter is in the page's own font, on average, in each script.
const WIDE = [[/[\u0900-\u097f]/, .46], [/[\u0980-\u09ff]/, .47], [/[\u0a00-\u0a7f]/, .47], [/[\u0a80-\u0aff]/, .47], [/[\u0b00-\u0b7f]/, .58], [/[\u0b80-\u0bff]/, .59], [/[\u0c00-\u0c7f]/, .45], [/[\u0c80-\u0cff]/, .58], [/[\u0d00-\u0d7f]/, .82], [/./, .48]];
export const real = t => [...t].length * WIDE.find(([re]) => re.test(t))[1];
