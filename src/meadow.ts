// Scatter daisies and grass across the foreground.
document.getElementById("flowers")!.innerHTML = [3, 8, 14, 19, 26, 72, 81, 87, 91, 96].map((x,i) => {
  const flower = i % 3 !== 0;
  return `<svg viewBox="0 0 40 54" style="left:${x-2}%;bottom:${Math.abs(x-50)*.62}%;rotate:${i%2?12:-14}deg;scale:${i%3===1?1:.65}">
    <path fill="#6a995c" d="M19 51Q1 46 3 31Q15 32 19 46L18 16H21L21 46Q26 30 38 32Q35 47 19 51"/>
    ${flower ? '<path fill="#fffdf1" d="M20 8C23 -5 37 4 29 13C45 15 35 29 25 21C29 36 11 36 15 21C4 30 -4 14 11 13C3 2 18 -4 20 8"/><circle cx="20" cy="15" r="6" fill="#ffbd42"/>' : ''}
  </svg>`;
}).join("");
