const wrap = (body: string, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 48 48" fill="none" aria-hidden="true">${body}</svg>`;
export function icon(name: string, cls = ''): string {
  const shapes: { [key: string]: string } = {
    play: '<path fill="currentColor" d="M12 9Q12 3 18 6l23 14q5 4 0 8L18 42q-6 3-6-3Z"/>',
    pause: '<path stroke="currentColor" stroke-width="9" stroke-linecap="round" d="M15 11v26m18-26v26"/>',
    skip: '<path fill="currentColor" d="M8 12q0-4 4-2l19 11q4 3 0 6L12 38q-4 2-4-2Z"/><path stroke="currentColor" stroke-width="5" stroke-linecap="round" d="M38 11v26"/>',
    next: '<path d="M7 24h33M25 9l15 15-15 15" stroke="currentColor" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>',
    tick: '<path d="m11 24 9 10 17-20" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
    cross: '<path d="m13 13 22 22m0-22L13 35" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
    erase: '<path d="M17 10h22q4 0 4 4v20q0 4-4 4H17q-2 0-4-2L4 25q-1-1 0-2l9-11q2-2 4-2Z M22 18l12 12m0-12L22 30" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>',
    wave: '<path d="M6 21v6m9-14v22M24 6v36m9-27v18m9-13v8" stroke="currentColor" stroke-width="5.4" stroke-linecap="round"/>',
    home: '<path d="M5 22 21 8q3-3 6 0l16 14m-34-2v17q0 4 4 4h7V29h8v12h7q4 0 4-4V20" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
    again: '<path d="M7 23A17 17 0 1 1 12 36M6 10v14h14" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>',
    adults: '<g stroke="currentColor" stroke-linecap="round" stroke-width="3.7"><circle cx="18" cy="14" r="8"/><path d="M4 39c0-15 14-16 20-12m1 14c0-12 18-12 18 0"/><circle cx="34" cy="21" r="6"/></g>',
    combine: '<path d="m4 9 13 14L4 37m40-28L31 23l13 14" stroke="currentColor" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>',
    drop: '<path d="M24 4Q10 22 10 29a14 14 0 0 0 28 0Q38 22 24 4Z" fill="currentColor"/><path d="M16 29q0 5 5 7" stroke="#fff" stroke-linecap="round" stroke-width="3"/>',
    point: '<path d="M18 24V9a4 4 0 0 1 8 0v9c2-5 8-3 8 1 4-3 8 1 8 6v6l-5 11H19L6 27c-4-6 2-10 7-6l5 5Z" fill="#fffaf1" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="3.5"/>',
    flower: '<path d="M24 31v13m0-6c-10 0-12-7-12-7 9-1 12 7 12 7m0-4c8 0 11-6 11-6-8-1-11 6-11 6" stroke="#779664" stroke-width="2.5" stroke-linecap="round"/><g fill="#e6a2b2"><ellipse cx="24" cy="12" rx="6" ry="9"/><ellipse cx="24" cy="26" rx="6" ry="9"/><ellipse cx="17" cy="19" rx="9" ry="6"/><ellipse cx="31" cy="19" rx="9" ry="6"/></g><circle cx="24" cy="19" r="6" fill="#f7d575"/>',
    seed: '<path d="M25 38V21" stroke="#78955d" stroke-width="2.5" stroke-linecap="round"/><path d="M25 26C10 27 8 13 8 13c14-1 18 7 17 13Z" fill="#bacd8a"/><path d="M25 21C24 10 37 8 37 8c2 12-5 16-12 13Z" fill="#8cab72"/><ellipse cx="24" cy="39" rx="14" ry="4" fill="#e2c59c"/>',
    sprout: '<path d="M25 43V19" stroke="#79975f" stroke-width="2.5" stroke-linecap="round"/><path d="M25 31C9 33 7 18 7 18c15-2 19 6 18 13Z" fill="#b4cd8b"/><path d="M25 22C23 9 39 6 39 6c2 14-5 18-14 16Z" fill="#87a96f"/>',
    sun: '<g stroke="#d7ad53" stroke-width="2.5" stroke-linecap="round"><path d="M24 4v4m0 32v4M4 24h4m32 0h4M10 10l3 3m22 22 3 3M10 38l3-3m22-22 3-3"/></g><circle cx="24" cy="24" r="12" fill="#f1d17c"/><path d="M19 26q5 6 10 0" stroke="#9d7c44" stroke-width="1.8" stroke-linecap="round"/><g fill="#9d7c44"><circle cx="20" cy="21" r="1"/><circle cx="28" cy="21" r="1"/></g>',
    print: '<g stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"><path d="M14 17V7h20v10M14 34H8V18h32v16h-6M14 28h20v14H14z"/><path d="M32 23h2M19 34h10m-10 4h10" stroke-linecap="round"/></g>',
    arrow: '<path d="M9 24h29M27 13l11 11-11 11" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    heart: '<path d="M24 39S5 28 5 16C5 4 20 3 24 14 28 3 43 4 43 16c0 12-19 23-19 23Z" fill="#e5a2ae"/>',
    back: '<path d="m27 12-12 12 12 12" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    check: '<path d="m11 25 9 9 18-20" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>',
    help: '<circle cx="24" cy="24" r="17" stroke="currentColor" stroke-width="2.5"/><path d="M18 18c0-8 15-7 12 1-1 3-6 3-6 8m0 6v1" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
    sound: '<path d="M8 19h8L28 9v30L16 29H8Z" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M34 17q7 7 0 14m5-20q12 13 0 26" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
    silent: '<path d="M8 19h8L28 9v30L16 29H8Z" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="m35 19 10 10m0-10L35 29" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
    close: '<path d="m14 14 20 20m0-20L14 34" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  };
  return wrap(shapes[name] || shapes.flower, cls);
}

function daisy(petals: string, center = '#ffc940') {
  return `<g fill="${petals}">${Array.from({ length: 6 }, (_, i) =>
    `<ellipse cy="-12" rx="8.8" ry="12" transform="rotate(${60*i})"/>`).join('')}<circle r="9" fill="${center}"/></g>`;
}

const berryShape = `<path d="M8 19C10 8 38 8 40 19c3 11-10 24-16 24S5 30 8 19Z" fill="#ff5961" stroke="#b63141" stroke-width="2.3"/>
  <path d="M10 23q0-4 5-5" stroke="#ffbfb1" stroke-width="3" stroke-linecap="round"/>
  <path d="M23 10q-6-6-13-2l6 4-6 5 10-1 4 6 4-6 10 1-6-5 6-4q-6-3-12 1l2-6-5-1Z" fill="#72ae42" stroke="#407435" stroke-width="1.9" stroke-linejoin="round"/>
  <path d="M17 24v1m14-2v1m-7 3v1m-6 3v1m12-2v1m-6 4v1" stroke="#ffe99b" stroke-linecap="round" stroke-width="2.4"/>`;
export const berry = () => wrap(berryShape, 'berry');
export function basket(filled = true) {
  return wrap(`<g stroke="#94562e" stroke-linejoin="round">
    <path d="M10 29C9 0 39 0 38 29" stroke-width="6"/><path d="M10 29C9 0 39 0 38 29" stroke="#ffcd7b" stroke-width="2.5"/>
    <ellipse cx="24" cy="25" rx="21" ry="5" fill="#954f32" stroke-width="2"/>
    ${filled ? `<g transform="translate(4 6) rotate(-12 10 10) scale(.51)">${berryShape}</g><g transform="translate(18 5) rotate(15 10 10) scale(.55)">${berryShape}</g>` : ''}
    <path d="M5 26h38l-5 14q-14 6-28 0Z" fill="#ffbe66" stroke-width="2.5"/>
    <path d="m15 28 2 13m16-13-2 13m-7-13v14M8 34q16 4 32 0" stroke="#d9893b" stroke-width="2"/>
    <path d="M5 24q19 4 38 0c4 0 4 5 0 6q-19 4-38 0c-4-1-4-6 0-6Z" fill="#ffdd96" stroke-width="2"/></g>`, 'basket');
}

export type Mood = 'hello' | 'read' | 'think' | 'help' | 'count' | 'happy' | 'water' | 'clap';
export function rabbit(mood: Mood) {
  const thought = mood === 'think' || mood === 'help';
  const joy = mood === 'happy' || mood === 'water' || mood === 'clap';
  const arm = (path: string, cls = '') => `<g class="${cls}"><path d="${path}" stroke-width="23"/><path d="${path}" stroke="#fffef8" stroke-width="17"/></g>`;
  const ear = (x: number, angle: number) => `<g transform="rotate(${angle} ${x} 72)">
    <ellipse cx="${x}" cy="47" rx="17" ry="42" fill="#fffef8"/>
    <ellipse cx="${x}" cy="47" rx="8.8" ry="31" fill="#ffbbbf" stroke="none"/></g>`;
  return `<svg class="bunny bunny-${mood}" viewBox="0 0 200 213" fill="none" aria-hidden="true">
    <ellipse cx="100" cy="202" rx="63" ry="8" fill="#586529" opacity=".17"/>
    <g class="bunny-body" stroke="#704638" stroke-width="3.7" stroke-linejoin="round" stroke-linecap="round">
    <circle cx="54" cy="175" r="14" fill="#fffef8"/>
    <path d="M73 123Q44 165 68 193q32 11 64 0 21-29-4-70Z" fill="#fffef8"/>
    <ellipse cx="76" cy="194" rx="19" ry="10" fill="#fffef8"/><ellipse cx="125" cy="194" rx="19" ry="10" fill="#fffef8"/>
    <path d="m72 135 54-2q0 27 15 46-34 20-81 2 12-27 12-46Z" fill="#f78096"/>
    <path d="M85 157h30v13c0 15-30 15-30 0Z" fill="#ffb3bb" stroke="#c45769" stroke-width="2.7"/>
    <path d="M100 174c-16-10-5-15 0-10 5-6 16 0 0 10Z" fill="#fff4dc" stroke="none"/>
    ${mood === 'happy' ? arm('M69 151Q44 156 30 133') : mood === 'hello' ? arm('M70 150Q46 166 30 139','wave-paw') : ''}
    <g class="bunny-head" transform="rotate(${thought ? -10 : mood === 'hello' ? 5 : 0} 100 124)">
      ${ear(78,joy ? -8 : -15)}${ear(122,thought ? 26 : 12)}
      <path d="M39 101C40 65 70 54 100 54s60 12 61 47c12 34-18 46-61 46s-73-12-61-46Z" fill="#fffef8"/>
      <path d="M42 121q12 22 59 21 41 1 56-19-6 22-57 22-51 0-58-24" stroke="none" fill="#f7e3cc"/>
      <g stroke="none" fill="#ffb2ac"><ellipse cx="59" cy="119" rx="12" ry="7"/><ellipse cx="141" cy="119" rx="12" ry="7"/></g>
      <g stroke="#ee8078" stroke-width="2"><path d="m54 120 2-4m4 5 2-4m74 3 2-4m4 5 2-4"/></g>
      ${joy ? '<path d="M65 108q9-17 18 0m34 0q9-17 18 0" stroke-width="5"/>' :
        `<g class="eyes" transform="translate(${mood === 'read' ? 4 : 0} ${thought ? -1 : 1})" fill="#513327" stroke="none">
          <ellipse cx="74" cy="103" rx="6.7" ry="8.5"/><ellipse cx="126" cy="103" rx="6.7" ry="8.5"/>
          <g fill="white"><circle cx="72" cy="100" r="2.5"/><circle cx="124" cy="100" r="2.5"/></g></g>`}
      ${thought ? '<path d="m66 91 9-5m49 1 9 2M95 125q5-6 10 0" stroke-width="3.5"/>' :
        joy || mood === 'hello' ? '<path d="M91 116q9 3 18 0c-1 18-16 18-18 0Z" fill="#f78382" stroke-width="3"/>' :
        '<path d="M89 117q5 8 11 0 6 8 11 0" stroke-width="3"/>'}
      <path d="M96 110h8l-4 4Z" fill="#814739" stroke-width="2.7"/>
      <g transform="translate(143 66) scale(.7)" stroke="#ad6837" stroke-width="2.8">${daisy('#ffcf46','#f5803a')}</g>
    </g>
    ${mood === 'think' ? arm('M68 159Q80 158 87 139') : mood === 'clap' ? arm('M67 155Q80 161 91 153','clap-paw') : !['happy','hello'].includes(mood) ? arm('M63 149Q56 158 64 166') : ''}
    ${arm(mood === 'help' ? 'M137 150Q148 154 155 173' : mood === 'read' ? 'M137 150Q159 156 172 142' :
       mood === 'happy' || mood === 'hello' ? 'M135 151Q160 156 174 134' : mood === 'clap' ? 'M134 156Q118 160 110 153' : 'M136 150Q136 161 128 166')}
    ${mood === 'water' ? `<g class="watering" transform="translate(128 146) rotate(15)">
      <path d="M5 5Q-15-8-14 10T4 23M34 20l25-22 5 6-29 27" stroke="#296869" stroke-width="5" fill="#75d4d7"/>
      <path d="M0 1h39v31Q19 39 0 32Z" fill="#75d4d7" stroke="#296869"/>
      <path d="M56-7 69 7" stroke="#296869" stroke-width="7"/><path d="M6 12v13" stroke="#d9fcfb" stroke-width="5"/></g>` : ''}
    ${mood === 'count' ? `<g transform="translate(104 140) scale(.34)" stroke="none">${basket()}</g>` : ''}
    </g></svg>`;
}

const colors = ['#fb7693','#ffbf3e','#a786ec','#ff8a4e'];
export function pot(stage: number, i: number) {
  return `<svg class="pot" viewBox="0 0 80 96" aria-hidden="true">
    <ellipse cx="40" cy="89" rx="33" ry="5" fill="#595842" opacity=".18"/>
    <path d="M13 55h54l-7 31q-20 8-40 0Z" stroke="#995538" stroke-width="3.5" fill="#ef8d57"/>
    <path d="M18 63q20 6 44 0" fill="none" stroke="#cc6438" stroke-width="5"/>
    <rect x="8" y="48" width="64" height="14" rx="6" stroke="#995538" stroke-width="3.5" fill="#ffb579"/>
    <ellipse cx="40" cy="50" rx="27" ry="5" fill="#815038"/>
    ${stage === 1 ? '<path d="M35 48q-3-13 13-17 1 18-13 17Z" fill="#fdd672" stroke="#986127" stroke-width="3"/>' : ''}
    ${stage > 1 ? `<g stroke="#39724a" stroke-width="3" fill="#8fd059" stroke-linejoin="round">
    <path d="M40 51V${stage > 2 ? 23 : 37}" stroke-width="4"/>
    <path d="M40 46Q21 49 18 32q19-2 22 14ZM40 40q16 3 21-15-16-1-21 15Z"/>
    ${stage === 3 ? '<path d="M40 31Q22 32 24 15q17 3 16 16Z"/>' : ''}</g>` : ''}
    ${stage === 4 ? `<path d="M40 32Q23 29 32 11l7 5 7-9q13 16-6 25Z" stroke="#935049" stroke-width="3" fill="${colors[i]}"/>` : ''}
    ${stage === 5 ? `<g class="blossom"><g transform="translate(40 24) scale(.98)" stroke="#8b5337" stroke-width="2.3">${daisy(colors[i], '#ffe57c')}</g></g>` : ''}
    <g fill="#603e2a"><circle cx="30" cy="73" r="2.6"/><circle cx="50" cy="73" r="2.6"/></g>
    <path d="M36 76q4 6 8 0" stroke="#603e2a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
  </svg>`;
}
