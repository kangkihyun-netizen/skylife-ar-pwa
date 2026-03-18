// ─────────────────────────────────────────
//  SVG Floor Plan Renderer
// ─────────────────────────────────────────
const FloorPlan = (() => {
  const PX = 90;        // 1m → px
  const PAD = 40;       // 여백 px
  const RACK_W  = 0.55 * PX;
  const RACK_H  = 0.9  * PX;

  const STATUS_COLOR = {
    normal:'#22c55e', caution:'#f59e0b', fault:'#ef4444', unknown:'#6b7280'
  };

  function render(room, statuses = {}, photoIds = new Set(), onRackClick) {
    const W = room.floorW * PX + PAD * 2;
    const H = room.floorD * PX + PAD * 2;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width',  W);
    svg.setAttribute('height', H);
    svg.setAttribute('id', 'fp-svg');
    svg.style.background = '#0d1321';

    // ── 격자 ──
    const grid = document.createElementNS(svgNS, 'g');
    grid.setAttribute('stroke', '#1e2d45');
    grid.setAttribute('stroke-width', '1');
    for (let x = 0; x <= room.floorW + 1; x += 1) {
      const line = document.createElementNS(svgNS, 'line');
      const px = PAD + x * PX;
      line.setAttribute('x1', px); line.setAttribute('y1', PAD);
      line.setAttribute('x2', px); line.setAttribute('y2', H - PAD);
      grid.appendChild(line);
    }
    for (let z = 0; z <= room.floorD + 1; z += 1) {
      const line = document.createElementNS(svgNS, 'line');
      const pz = PAD + z * PX;
      line.setAttribute('x1', PAD); line.setAttribute('y1', pz);
      line.setAttribute('x2', W - PAD); line.setAttribute('y2', pz);
      grid.appendChild(line);
    }
    svg.appendChild(grid);

    // ── 원점 표시 ──
    const originCircle = document.createElementNS(svgNS, 'circle');
    originCircle.setAttribute('cx', PAD); originCircle.setAttribute('cy', PAD);
    originCircle.setAttribute('r', 6); originCircle.setAttribute('fill', '#00d4ff');
    svg.appendChild(originCircle);
    const originLabel = document.createElementNS(svgNS, 'text');
    originLabel.setAttribute('x', PAD + 10); originLabel.setAttribute('y', PAD + 5);
    originLabel.setAttribute('fill', '#00d4ff'); originLabel.setAttribute('font-size', '11');
    originLabel.textContent = '원점';
    svg.appendChild(originLabel);

    // ── 랙 ──
    for (const rack of room.racks) {
      const cx   = PAD + rack.x * PX + RACK_W / 2;
      const cy   = PAD + rack.z * PX + RACK_H / 2;
      const rx   = PAD + rack.x * PX;
      const ry   = PAD + rack.z * PX;
      const col  = STATUS_COLOR[statuses[rack.id] || 'normal'];
      const hasPhoto = photoIds.has(rack.id);

      const g = document.createElementNS(svgNS, 'g');
      g.classList.add('fp-rack');
      g.setAttribute('data-id', rack.id);

      // 랙 사각형
      const rect = document.createElementNS(svgNS, 'rect');
      rect.setAttribute('x', rx); rect.setAttribute('y', ry);
      rect.setAttribute('width', RACK_W); rect.setAttribute('height', RACK_H);
      rect.setAttribute('rx', 6); rect.setAttribute('ry', 6);
      rect.setAttribute('fill', col + '22');
      rect.setAttribute('stroke', col);
      rect.setAttribute('stroke-width', '2');
      g.appendChild(rect);

      // 랙 번호 (가운데)
      const txt = document.createElementNS(svgNS, 'text');
      txt.setAttribute('x', cx); txt.setAttribute('y', cy - 4);
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('fill', col);
      txt.setAttribute('font-size', '12');
      txt.setAttribute('font-weight', '700');
      txt.textContent = rack.no;
      g.appendChild(txt);

      // 사진 아이콘
      const photo = document.createElementNS(svgNS, 'text');
      photo.setAttribute('x', cx); photo.setAttribute('y', cy + 13);
      photo.setAttribute('text-anchor', 'middle');
      photo.setAttribute('font-size', '12');
      photo.textContent = hasPhoto ? '📷' : '○';
      photo.setAttribute('fill', hasPhoto ? '#fff' : '#444');
      g.appendChild(photo);

      g.addEventListener('click', () => onRackClick(rack.id));
      svg.appendChild(g);
    }

    // ── 열 라벨 ──
    const rows = [...new Set(room.racks.map(r => ({ row: r.row, z: r.z }))
      .map(JSON.stringify))].map(JSON.parse);
    rows.forEach(({ row, z }) => {
      const label = document.createElementNS(svgNS, 'text');
      label.setAttribute('x', PAD - 6);
      label.setAttribute('y', PAD + z * PX + RACK_H / 2 + 4);
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('fill', '#4a6080');
      label.setAttribute('font-size', '11');
      label.textContent = row;
      svg.appendChild(label);
    });

    return svg;
  }

  return { render };
})();
