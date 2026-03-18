// ─────────────────────────────────────────────────────────
//  Skylife AR PWA  –  Main App
// ─────────────────────────────────────────────────────────
const App = (() => {
  let state = {
    tab:        'home',       // 현재 탭
    roomId:     null,         // 선택된 실
    rackId:     null,         // 선택된 랙
    statuses:   {},           // { rackId: 'normal'|'caution'|'fault' }
    photoIds:   new Set(),    // 사진 등록된 rackId 집합
  };

  // ── 헬퍼 ──
  const $  = id => document.getElementById(id);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if(cls) e.className=cls; if(html) e.innerHTML=html; return e; };
  const fmt = (ts) => new Date(ts).toLocaleString('ko-KR',{year:'2-digit',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  const statusLabel = s => ({'normal':'✅ 정상','caution':'⚠️ 주의','fault':'🔴 불량','unknown':'❓ 미확인'})[s]||'❓';
  const statusBadge = s => `<span class="badge badge-${s}">${statusLabel(s)}</span>`;

  function toast(msg, ms = 2000) {
    const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
    setTimeout(() => t.classList.add('hidden'), ms);
  }

  // ── 모달 ──
  function openModal(html, onClose) {
    $('modal-box').innerHTML = html;
    $('modal-overlay').classList.remove('hidden');
    $('modal-overlay').onclick = e => { if(e.target === $('modal-overlay')) closeModal(onClose); };
    $('modal-box').querySelectorAll('.modal-close-btn').forEach(b => b.onclick = () => closeModal(onClose));
  }
  function closeModal(cb) {
    $('modal-overlay').classList.add('hidden');
    $('modal-box').innerHTML = '';
    if (cb) cb();
  }

  // ── 네비바 / 탭바 ──
  function setNavbar({ title='Skylife AR', backCb=null, actionLabel='', actionCb=null } = {}) {
    $('nav-title').textContent = title;
    $('navbar').classList.remove('hidden');
    $('tabbar').classList.remove('hidden');
    const btnBack = $('btn-back');
    const btnAct  = $('btn-action');
    if (backCb) { btnBack.classList.remove('hidden'); btnBack.onclick = backCb; }
    else          btnBack.classList.add('hidden');
    if (actionLabel && actionCb) {
      btnAct.textContent = actionLabel; btnAct.classList.remove('hidden'); btnAct.onclick = actionCb;
    } else btnAct.classList.add('hidden');
  }
  function setActiveTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  }

  // ── 초기화 ──
  async function init() {
    await DB.init();
    state.statuses = await DB.getAllRackStatuses();
    const photoIds = await DB.getAllPhotoIds();
    state.photoIds = new Set(photoIds);

    // 탭 클릭
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.onclick = () => navigateTab(btn.dataset.tab);
    });

    // SW 등록
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('sw.js').catch(console.warn);
    }

    navigateTab('home');
  }

  function navigateTab(tab) {
    state.tab = tab;
    Camera.stop();
    setActiveTab(tab);
    if (tab === 'home')      renderHome();
    else if (tab === 'floorplan') renderFloorplanPage();
    else if (tab === 'camera')    renderCameraPage();
    else if (tab === 'history')   renderHistoryPage();
  }

  // ═══════════════════════════════════════
  //  HOME 페이지
  // ═══════════════════════════════════════
  function renderHome() {
    setNavbar({ title: 'Skylife AR 장비관리' });
    const totalRacks    = SKYLIFE_DATA.rooms.reduce((s,r)=>s+r.racks.length, 0);
    const photoCount    = state.photoIds.size;
    const faultCount    = Object.values(state.statuses).filter(s=>s==='fault').length;
    const cautionCount  = Object.values(state.statuses).filter(s=>s==='caution').length;

    $('page').innerHTML = `
      <div class="p16">

        <!-- 요약 카드 -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:20px">
          ${summaryCard('🗄️','전체 랙',totalRacks+'개','#00d4ff')}
          ${summaryCard('📷','사진 등록',photoCount+'/'+totalRacks,'#a855f7')}
          ${summaryCard('⚠️','주의',cautionCount+'개','#f59e0b')}
          ${summaryCard('🔴','불량',faultCount+'개','#ef4444')}
        </div>

        <!-- 실 선택 -->
        <div class="section-title" style="margin:0 0 10px">장비실 선택</div>
        <div class="card" style="margin-bottom:20px">
          ${SKYLIFE_DATA.rooms.map(room => {
            const reg   = room.racks.filter(r=>state.photoIds.has(r.id)).length;
            const total = room.racks.length;
            const pct   = Math.round(reg/total*100);
            return `
            <div class="list-item" onclick="App.openRoom('${room.id}')">
              <div class="list-icon cyan" style="font-size:24px">${room.icon}</div>
              <div class="list-meta">
                <div class="list-title">${room.name}</div>
                <div class="list-sub">랙 ${total}개 · 사진 ${reg}/${total}</div>
                <div class="progress-bar" style="margin-top:6px;width:140px">
                  <div class="progress-fill" style="width:${pct}%"></div>
                </div>
              </div>
              <span class="list-chev">›</span>
            </div>`;
          }).join('')}
        </div>

        <!-- 빠른 액션 -->
        <div class="section-title" style="margin:0 0 10px">빠른 액션</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <button class="btn btn-ghost" onclick="App.navigateTab('camera')">📷 QR 스캔</button>
          <button class="btn btn-secondary" onclick="App.navigateTab('floorplan')">🗺️ 도면 보기</button>
        </div>
      </div>
    `;
  }

  function summaryCard(icon, label, value, color) {
    return `<div class="card" style="padding:14px;text-align:center">
      <div style="font-size:24px;margin-bottom:4px">${icon}</div>
      <div style="font-size:11px;color:var(--text2)">${label}</div>
      <div style="font-size:20px;font-weight:700;color:${color}">${value}</div>
    </div>`;
  }

  // ═══════════════════════════════════════
  //  실 상세 페이지 (랙 목록)
  // ═══════════════════════════════════════
  async function openRoom(roomId) {
    state.roomId = roomId;
    const room   = SKYLIFE_DATA.rooms.find(r => r.id === roomId);
    Camera.stop();
    setNavbar({ title: room.name, backCb: () => renderHome() });

    const unregCount = room.racks.filter(r => !state.photoIds.has(r.id)).length;

    $('page').innerHTML = `
      <div class="p16">
        ${unregCount > 0 ? `
        <div class="card" style="margin-bottom:16px;background:rgba(245,158,11,.1);border-color:#f59e0b44">
          <div class="card-body row-between">
            <div>
              <div style="font-weight:600">📷 미등록 사진 ${unregCount}개</div>
              <div style="font-size:12px;color:var(--text2);margin-top:2px">앱에서 바로 촬영할 수 있습니다</div>
            </div>
            <button class="btn btn-sm" style="background:#f59e0b;color:#000;width:auto"
              onclick="App.startPhotoRegistration('${roomId}')">등록 시작</button>
          </div>
        </div>` : `
        <div class="card" style="margin-bottom:16px;background:rgba(34,197,94,.08);border-color:#22c55e44">
          <div class="card-body">✅ 모든 랙 사진 등록 완료</div>
        </div>`}

        <div class="card">
          ${room.racks.map(rack => {
            const status   = state.statuses[rack.id] || 'normal';
            const hasPhoto = state.photoIds.has(rack.id);
            return `
            <div class="list-item" onclick="App.openRack('${rack.id}')">
              <div class="thumb-placeholder">
                ${hasPhoto ? `<img id="thumb-${rack.id}" style="width:52px;height:52px;border-radius:10px;object-fit:cover" src="">` : '🗄️'}
              </div>
              <div class="list-meta">
                <div class="list-title">${rack.no} <span style="font-size:12px;color:var(--text2);font-weight:400">${rack.name}</span></div>
                <div class="list-sub" style="margin-top:4px">
                  ${statusBadge(status)}
                  ${hasPhoto ? '<span class="chip" style="margin-left:6px">📷</span>' : '<span class="chip" style="margin-left:6px;color:var(--orange)">📷 미등록</span>'}
                </div>
              </div>
              <span class="list-chev">›</span>
            </div>`;
          }).join('')}
        </div>
      </div>
    `;

    // 썸네일 비동기 로드
    for (const rack of room.racks) {
      if (state.photoIds.has(rack.id)) {
        DB.getPhoto(rack.id).then(b64 => {
          const img = document.getElementById('thumb-' + rack.id);
          if (img && b64) img.src = b64;
        });
      }
    }
  }

  // ═══════════════════════════════════════
  //  랙 상세 페이지
  // ═══════════════════════════════════════
  async function openRack(rackId) {
    state.rackId = rackId;
    const found  = findRack(rackId);
    if (!found) return;
    const { room, rack } = found;
    const status   = state.statuses[rackId] || 'normal';
    const hasPhoto = state.photoIds.has(rackId);
    const photo    = hasPhoto ? await DB.getPhoto(rackId) : null;
    const records  = await DB.getInspections(rackId);
    Camera.stop();

    setNavbar({
      title: rack.no,
      backCb: () => openRoom(room.id),
      actionLabel: '점검',
      actionCb: () => openInspectionForm(rackId)
    });

    $('page').innerHTML = `
      <!-- 사진 -->
      <div style="background:#000;text-align:center">
        ${photo
          ? `<img src="${photo}" style="max-width:100%;max-height:240px;object-fit:contain">`
          : `<div style="height:160px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px">
              <div style="font-size:48px;opacity:.3">📷</div>
              <div style="color:var(--text2);font-size:13px">사진 미등록</div>
            </div>`}
      </div>

      <div class="p16">
        <!-- 상태 + 사진 버튼 -->
        <div class="row-between" style="margin-bottom:16px">
          <div>
            ${statusBadge(status)}
            <div style="font-size:13px;color:var(--text2);margin-top:4px">${rack.row} · 장비 ${rack.equipments.length}개</div>
          </div>
          <button class="btn btn-sm btn-ghost" onclick="App.registerPhoto('${rackId}')">
            ${hasPhoto ? '📷 재촬영' : '📷 사진 등록'}
          </button>
        </div>

        <!-- 랙 이름 -->
        <div class="card" style="margin-bottom:16px">
          <div class="card-body">
            <div style="font-size:13px;color:var(--text2)">랙 이름</div>
            <div style="font-weight:600;margin-top:4px">${rack.name}</div>
          </div>
        </div>

        <!-- 상태 변경 -->
        <div class="section-title" style="margin:0 0 8px">상태 변경</div>
        <div class="seg-control" style="margin-bottom:20px" id="status-seg">
          ${['normal','caution','fault'].map(s =>
            `<button class="seg-btn ${status===s?'active':''}" data-status="${s}"
               onclick="App.setStatus('${rackId}','${s}')">${statusLabel(s)}</button>`
          ).join('')}
        </div>

        <!-- 수납 장비 -->
        <div class="section-title" style="margin:0 0 8px">수납 장비 (${rack.equipments.length}개)</div>
        <div class="card" style="margin-bottom:20px">
          ${rack.equipments.sort((a,b)=>b.u-a.u).map(eq => `
          <div class="list-item" style="padding:10px 16px">
            <span style="font-size:11px;color:var(--text2);font-family:monospace;width:30px">U${eq.u}</span>
            <div class="list-meta">
              <div class="list-title" style="font-size:13px">${eq.name}</div>
              ${eq.model ? `<div class="list-sub">${eq.model}</div>` : ''}
            </div>
          </div>`).join('')}
        </div>

        <!-- 점검 이력 -->
        <div class="row-between" style="margin-bottom:8px">
          <div class="section-title" style="margin:0">점검 이력</div>
          <button class="btn btn-sm btn-primary" style="width:auto" onclick="App.openInspectionForm('${rackId}')">
            + 새 점검
          </button>
        </div>
        <div class="card" id="inspection-list">
          ${records.length === 0
            ? `<div class="empty-state" style="padding:30px 20px">
                <div class="icon">📋</div><p>점검 이력이 없습니다</p>
               </div>`
            : records.map(r => inspectionRowHTML(r)).join('')}
        </div>
      </div>
    `;
  }

  function inspectionRowHTML(r) {
    const units = r.hpaUnits || [];
    const note  = r.notes || '';
    return `
    <div class="list-item" onclick="App.openInspectionDetail('${r.id}')">
      ${r.photoData
        ? `<img src="${r.photoData}" class="thumb">`
        : `<div class="thumb-placeholder">📋</div>`}
      <div class="list-meta">
        <div class="list-title">${fmt(r.date)}</div>
        <div class="list-sub">${r.inspector || '점검자 미입력'}
          ${units.map(u=>`<br><span style="font-family:monospace">${u.unitName}: RF ${u.lcd?.rfOutput||'-'}W / T ${u.measurement?.temperature||'-'}°C</span>`).join('')}
          ${note ? `<br>${note}` : ''}
        </div>
      </div>
      <span class="list-chev">›</span>
    </div>`;
  }

  // ═══════════════════════════════════════
  //  사진 등록
  // ═══════════════════════════════════════
  async function registerPhoto(rackId) {
    const found = findRack(rackId);
    if (!found) return;
    const { rack } = found;

    openModal(`
      <div class="modal-header">
        <div class="modal-title">📷 ${rack.no} 사진 등록</div>
        <button class="modal-close modal-close-btn">✕</button>
      </div>
      <div class="modal-body">
        <div style="text-align:center;padding:10px 0 20px">
          <div style="font-size:40px;margin-bottom:8px">🗄️</div>
          <div style="font-weight:600;margin-bottom:4px">${rack.name}</div>
          <div style="font-size:13px;color:var(--text2)">랙 전면이 잘 보이도록 촬영하세요</div>
        </div>
        <div style="display:grid;gap:10px">
          <button class="btn btn-primary" id="btn-cam-shoot">📷 카메라로 촬영</button>
          <button class="btn btn-secondary" id="btn-gallery-pick">🖼️ 갤러리에서 선택</button>
        </div>
      </div>
    `);

    document.getElementById('btn-cam-shoot').onclick = async () => {
      closeModal();
      const b64 = await Camera.capturePhoto();
      if (b64) await saveRackPhoto(rackId, b64);
    };
    document.getElementById('btn-gallery-pick').onclick = async () => {
      closeModal();
      const b64 = await Camera.pickFromGallery();
      if (b64) await saveRackPhoto(rackId, b64);
    };
  }

  async function saveRackPhoto(rackId, b64) {
    await DB.savePhoto(rackId, b64);
    state.photoIds.add(rackId);
    toast('✅ 사진이 등록되었습니다');
    openRack(rackId);
  }

  // ═══════════════════════════════════════
  //  랙 상태 변경
  // ═══════════════════════════════════════
  async function setStatus(rackId, status) {
    state.statuses[rackId] = status;
    await DB.setRackStatus(rackId, status);
    // seg-control 업데이트
    document.querySelectorAll('#status-seg .seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.status === status);
    });
    toast('상태가 변경되었습니다');
  }

  // ═══════════════════════════════════════
  //  점검 입력 폼
  // ═══════════════════════════════════════
  async function openInspectionForm(rackId) {
    const found = findRack(rackId);
    if (!found) return;
    const { rack } = found;
    const isHPA = rack.isHPA === true;

    // 임시 record 객체
    const record = {
      id:        crypto.randomUUID(),
      rackId:    rackId,
      rackName:  rack.name,
      date:      Date.now(),
      inspector: '',
      notes:     '',
      photoData: null,
      hpaUnits:  isHPA ? [
        { unitName:'HPA#1 (M)', lcd:{ state:'TRANSMIT', rfOutput:'', powerMode:'MANUAL' }, measurement:{} },
        { unitName:'HPA#2 (B)', lcd:{ state:'TRANSMIT', rfOutput:'', powerMode:'MANUAL' }, measurement:{} }
      ] : [
        { unitName: rack.no, lcd:{ state:'TRANSMIT', rfOutput:'', powerMode:'MANUAL' }, measurement:{} }
      ]
    };

    Camera.stop();
    setNavbar({ title:'점검 입력', backCb: () => openRack(rackId) });

    $('page').innerHTML = `
      <form id="inspection-form">

        <!-- 사진 섹션 -->
        <div class="p16">
          <div class="section-title" style="margin:0 0 8px">점검 사진</div>
          <div id="photo-area" class="card" style="text-align:center;padding:20px;cursor:pointer" onclick="App.captureInspectionPhoto()">
            <div id="photo-placeholder">
              <div style="font-size:40px;margin-bottom:8px">📷</div>
              <div style="color:var(--text2);font-size:13px">탭하여 현재 상태 촬영</div>
            </div>
          </div>
        </div>

        <!-- HPA 유닛 섹션 -->
        ${record.hpaUnits.map((u, i) => hpaUnitFormHTML(u, i)).join('')}

        <!-- 점검자 / 메모 -->
        <div class="p16">
          <div class="section-title" style="margin:0 0 8px">점검자 정보</div>
          <div class="card">
            <div class="card-body">
              <div class="form-group">
                <label class="form-label">점검자 이름</label>
                <input class="form-input" id="inp-inspector" placeholder="이름 입력" type="text"/>
              </div>
              <div class="form-group" style="margin-bottom:0">
                <label class="form-label">비고 / 특이사항</label>
                <textarea class="form-input" id="inp-notes" rows="3" placeholder="특이사항을 입력하세요..."></textarea>
              </div>
            </div>
          </div>
        </div>

        <!-- 저장 버튼 -->
        <div class="p16" style="padding-bottom:30px">
          <button type="button" class="btn btn-primary" onclick="App.saveInspection('${rackId}')">
            💾 점검 저장
          </button>
        </div>
      </form>
    `;

    // record를 전역 임시변수에 저장
    window._inspRecord = record;
  }

  function hpaUnitFormHTML(unit, idx) {
    return `
    <div class="p16">
      <div class="section-title" style="margin:0 0 8px">⚡ ${unit.unitName}</div>
      <div class="card">
        <div class="card-body">

          <!-- LCD 상태 -->
          <div style="font-size:12px;font-weight:700;color:var(--text2);margin-bottom:10px">LCD 화면 상태</div>

          <div class="form-group">
            <label class="form-label">State</label>
            <div class="seg-control" data-unit="${idx}" data-field="lcd.state">
              ${['TRANSMIT','STANDBY','FAULT'].map(v =>
                `<button type="button" class="seg-btn ${v==='TRANSMIT'?'active':''}"
                  onclick="App.setFormSeg(this,'${idx}','lcd.state','${v}')">${v}</button>`
              ).join('')}
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">RF Output (W)</label>
            <input class="form-input" type="number" inputmode="decimal"
              id="u${idx}-lcd-rf" placeholder="예: 80" onchange="App.updateRecord(${idx},'lcd.rfOutput',this.value)"/>
          </div>

          <div class="form-group">
            <label class="form-label">Power Mode</label>
            <div class="seg-control" data-unit="${idx}" data-field="lcd.powerMode">
              ${['MANUAL','AUTO'].map(v =>
                `<button type="button" class="seg-btn ${v==='MANUAL'?'active':''}"
                  onclick="App.setFormSeg(this,'${idx}','lcd.powerMode','${v}')">${v}</button>`
              ).join('')}
            </div>
          </div>

          <hr style="border-color:var(--border);margin:14px 0"/>

          <!-- 측정값 -->
          <div style="font-size:12px;font-weight:700;color:var(--text2);margin-bottom:10px">점검 측정값</div>

          ${measureRow(idx,'rfPower',      'RF Power',       'W')}
          ${measureRow(idx,'upcAtt',       'UPC ATT',        'dB')}
          ${measureRow(idx,'helixCurrent', 'Helix Current',  'mA')}
          ${measureRow(idx,'reflectedPower','Reflected Power','W',  'orange')}
          ${measureRow(idx,'temperature',  'Temperature',    '°C', 'red')}
        </div>
      </div>
    </div>`;
  }

  function measureRow(unitIdx, field, label, unit, alertColor='') {
    return `
    <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px">
      <label style="font-size:13px;color:var(--text2);min-width:130px">${label}</label>
      <input class="form-input" type="number" inputmode="decimal"
        id="u${unitIdx}-${field}" placeholder="0"
        style="flex:1;${alertColor?'border-color:var(--'+alertColor+')22':''}"
        onchange="App.updateRecord(${unitIdx},'measurement.${field}',this.value)"/>
      <span style="font-size:13px;color:var(--text2);min-width:26px">${unit}</span>
    </div>`;
  }

  // seg-control 토글
  window.App = window.App || {};
  function setFormSeg(btn, unitIdx, path, value) {
    btn.closest('.seg-control').querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateRecord(parseInt(unitIdx), path, value);
  }

  function updateRecord(unitIdx, path, value) {
    if (!window._inspRecord) return;
    const unit = window._inspRecord.hpaUnits[unitIdx];
    const parts = path.split('.');
    if (parts[0] === 'lcd')         unit.lcd[parts[1]]         = value;
    else if (parts[0] === 'measurement') unit.measurement[parts[1]] = parseFloat(value) || 0;
  }

  async function captureInspectionPhoto() {
    const b64 = await Camera.capturePhoto();
    if (!b64) return;
    window._inspRecord.photoData = b64;
    const area = document.getElementById('photo-area');
    if (area) {
      area.innerHTML = `<img src="${b64}" style="width:100%;max-height:220px;object-fit:contain;border-radius:10px">`;
    }
  }

  async function saveInspection(rackId) {
    const record = window._inspRecord;
    if (!record) return;

    record.inspector = document.getElementById('inp-inspector')?.value || '';
    record.notes     = document.getElementById('inp-notes')?.value     || '';

    // HPA 유닛 값 수집
    record.hpaUnits.forEach((unit, i) => {
      const lcd = unit.lcd;
      const mea = unit.measurement;
      const fields = ['rfPower','upcAtt','helixCurrent','reflectedPower','temperature'];
      fields.forEach(f => {
        const v = document.getElementById(`u${i}-${f}`)?.value;
        if (v) mea[f] = parseFloat(v);
      });
      const rfOut = document.getElementById(`u${i}-lcd-rf`)?.value;
      if (rfOut) lcd.rfOutput = rfOut;
    });

    await DB.saveInspection(record);
    window._inspRecord = null;
    toast('✅ 점검이 저장되었습니다');
    openRack(rackId);
  }

  // ═══════════════════════════════════════
  //  점검 상세
  // ═══════════════════════════════════════
  async function openInspectionDetail(recordId) {
    const all    = await DB.getAllInspections();
    const record = all.find(r => r.id === recordId);
    if (!record) return;

    Camera.stop();
    setNavbar({ title: '점검 상세', backCb: () => openRack(record.rackId) });

    $('page').innerHTML = `
      <div class="p16">
        ${record.photoData ? `<img src="${record.photoData}" class="photo-preview" style="margin-bottom:16px">` : ''}

        <div class="card" style="margin-bottom:16px">
          <div class="card-body">
            <div class="row-between"><span class="form-label">일시</span><span>${fmt(record.date)}</span></div>
            <div class="row-between mt8"><span class="form-label">점검자</span><span>${record.inspector||'미입력'}</span></div>
            <div class="row-between mt8"><span class="form-label">랙</span><span>${record.rackName}</span></div>
            ${record.notes?`<div class="mt8"><span class="form-label">비고</span><p style="margin-top:4px">${record.notes}</p></div>`:''}
          </div>
        </div>

        ${(record.hpaUnits||[]).map(u => `
          <div class="section-title" style="margin:0 0 8px">⚡ ${u.unitName}</div>
          <div class="card" style="margin-bottom:16px">
            <div class="card-body">
              <div class="row-between"><span class="form-label">State</span><span>${u.lcd?.state||'-'}</span></div>
              <div class="row-between mt8"><span class="form-label">RF Output</span><span>${u.lcd?.rfOutput||'-'} W</span></div>
              <div class="row-between mt8"><span class="form-label">Power Mode</span><span>${u.lcd?.powerMode||'-'}</span></div>
              <hr style="border-color:var(--border);margin:12px 0">
              ${detailRow('RF Power',       u.measurement?.rfPower,       'W')}
              ${detailRow('UPC ATT',        u.measurement?.upcAtt,        'dB')}
              ${detailRow('Helix Current',  u.measurement?.helixCurrent,  'mA')}
              ${detailRow('Reflected Power',u.measurement?.reflectedPower,'W', (u.measurement?.reflectedPower||0)>0)}
              ${detailRow('Temperature',    u.measurement?.temperature,   '°C',(u.measurement?.temperature||0)>70)}
            </div>
          </div>
        `).join('')}

        <button class="btn btn-danger" onclick="App.deleteInspection('${record.id}','${record.rackId}')">
          🗑️ 이 점검 삭제
        </button>
      </div>
    `;
  }

  function detailRow(label, value, unit, alert=false) {
    const color = alert ? 'var(--orange)' : 'var(--text)';
    return `<div class="row-between mt8">
      <span class="form-label">${label}</span>
      <span style="color:${color};font-weight:${alert?'700':'400'}">${value!=null?value+' '+unit:'-'}</span>
    </div>`;
  }

  async function deleteInspection(id, rackId) {
    if (!confirm('이 점검 기록을 삭제하시겠습니까?')) return;
    await DB.deleteInspection(id);
    toast('삭제되었습니다');
    openRack(rackId);
  }

  // ═══════════════════════════════════════
  //  도면 페이지 (SVG)
  // ═══════════════════════════════════════
  async function renderFloorplanPage() {
    state.statuses = await DB.getAllRackStatuses();
    const pIds     = await DB.getAllPhotoIds();
    state.photoIds = new Set(pIds);
    setNavbar({ title: '장비 도면' });

    const room = SKYLIFE_DATA.rooms.find(r => r.id === state.roomId) || SKYLIFE_DATA.rooms[0];

    $('page').innerHTML = `
      <!-- 실 선택 탭 -->
      <div class="seg-control" style="margin:12px 16px;border-radius:12px" id="room-seg">
        ${SKYLIFE_DATA.rooms.map(r =>
          `<button class="seg-btn ${r.id===room.id?'active':''}"
            onclick="App.switchFloorRoom('${r.id}')">${r.icon} ${r.name}</button>`
        ).join('')}
      </div>

      <div style="font-size:12px;color:var(--text2);text-align:center;margin-bottom:8px">
        랙을 탭하면 상세정보를 볼 수 있습니다
      </div>

      <!-- SVG 도면 -->
      <div id="floorplan-wrap" style="overflow:auto;-webkit-overflow-scrolling:touch;padding:0 0 20px">
        <div id="fp-container"></div>
      </div>
    `;

    renderSVG(room);
  }

  function renderSVG(room) {
    const container = document.getElementById('fp-container');
    if (!container) return;
    container.innerHTML = '';
    const svg = FloorPlan.render(room, state.statuses, state.photoIds, (rackId) => openRack(rackId));
    container.appendChild(svg);
  }

  function switchFloorRoom(roomId) {
    state.roomId = roomId;
    const room   = SKYLIFE_DATA.rooms.find(r => r.id === roomId);
    document.querySelectorAll('#room-seg .seg-btn').forEach(b => {
      b.classList.toggle('active', b.textContent.includes(room.name));
    });
    renderSVG(room);
  }

  // ═══════════════════════════════════════
  //  카메라 / QR 스캔 페이지
  // ═══════════════════════════════════════
  function renderCameraPage() {
    setNavbar({ title: '📷 QR 스캔' });
    $('page').innerHTML = `
      <div id="camera-wrap">
        <video id="cam-video" autoplay playsinline muted></video>
        <canvas id="cam-canvas"></canvas>
        <div class="cam-overlay">
          <div class="cam-frame"></div>
          <div class="cam-label">랙의 QR 코드를 네모 안에 위치시켜주세요</div>
        </div>
        <div class="cam-result" id="cam-result"></div>
      </div>
    `;

    const video  = document.getElementById('cam-video');
    const canvas = document.getElementById('cam-canvas');

    Camera.startQR(video, canvas, (qrData) => {
      const rackId = qrToRackId(qrData);
      if (rackId) {
        showQRResult(rackId, qrData);
      } else {
        showQRResult(null, qrData);
      }
    }).catch(err => {
      $('page').innerHTML = `
        <div class="empty-state">
          <div class="icon">🚫</div>
          <p>카메라에 접근할 수 없습니다<br><small>${err.message}</small></p>
          <button class="btn btn-secondary" style="margin-top:10px;width:200px"
            onclick="App.navigateTab('home')">홈으로</button>
        </div>`;
    });
  }

  function showQRResult(rackId, rawValue) {
    const result = document.getElementById('cam-result');
    if (!result) return;

    if (rackId) {
      const found = findRack(rackId);
      const rack  = found?.rack;
      result.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px">
          <div style="flex:1">
            <div style="font-weight:700;font-size:15px">${rack?.no} ${rack?.name||''}</div>
            <div style="font-size:12px;color:var(--text2);margin-top:2px">${rack?.row||''} · QR: ${rawValue}</div>
          </div>
          <button class="btn btn-primary btn-sm" style="width:auto"
            onclick="App.openRack('${rackId}')">상세 보기</button>
        </div>`;
    } else {
      result.innerHTML = `
        <div style="display:flex;align-items:center;gap:12px">
          <div style="flex:1">
            <div style="font-weight:700;color:var(--orange)">⚠️ 알 수 없는 QR</div>
            <div style="font-size:12px;color:var(--text2);margin-top:2px">${rawValue}</div>
          </div>
        </div>`;
    }
    result.classList.add('show');
    setTimeout(() => result.classList.remove('show'), 4000);
  }

  // ═══════════════════════════════════════
  //  이력 페이지
  // ═══════════════════════════════════════
  async function renderHistoryPage() {
    Camera.stop();
    setNavbar({ title: '점검 이력' });
    const records = await DB.getAllInspections();

    $('page').innerHTML = records.length === 0 ? `
      <div class="empty-state">
        <div class="icon">📋</div>
        <p>점검 이력이 없습니다<br>랙 상세에서 점검을 입력하세요</p>
      </div>
    ` : `
      <div class="p16">
        <div class="card">
          ${records.map(r => `
          <div class="list-item" onclick="App.openInspectionDetail('${r.id}')">
            ${r.photoData
              ? `<img src="${r.photoData}" class="thumb">`
              : `<div class="thumb-placeholder">📋</div>`}
            <div class="list-meta">
              <div class="list-title">${fmt(r.date)}</div>
              <div class="list-sub">${r.rackName}</div>
              <div class="list-sub">${r.inspector||'점검자 미입력'}</div>
            </div>
            <span class="list-chev">›</span>
          </div>`).join('')}
        </div>
      </div>
    `;
  }

  // ═══════════════════════════════════════
  //  사진 일괄 등록 (미등록 순차)
  // ═══════════════════════════════════════
  async function startPhotoRegistration(roomId) {
    const room  = SKYLIFE_DATA.rooms.find(r => r.id === roomId);
    const unreg = room.racks.filter(r => !state.photoIds.has(r.id));
    if (unreg.length === 0) { toast('모든 사진이 등록되어 있습니다'); return; }

    let idx = 0;

    async function next() {
      if (idx >= unreg.length) {
        toast('✅ 모든 사진 등록 완료!');
        openRoom(roomId);
        return;
      }
      const rack = unreg[idx];

      openModal(`
        <div class="modal-header">
          <div class="modal-title">📷 사진 등록 (${idx+1}/${unreg.length})</div>
          <button class="modal-close-btn modal-close">✕</button>
        </div>
        <div class="modal-body">
          <div style="text-align:center;padding:16px 0">
            <div style="font-size:48px;margin-bottom:10px">🗄️</div>
            <div style="font-weight:700;font-size:17px;margin-bottom:4px">${rack.no}</div>
            <div style="font-size:13px;color:var(--text2)">${rack.name}</div>
            <div style="font-size:12px;color:var(--text2);margin-top:4px">${rack.row}</div>
          </div>
          <div style="background:var(--surface);border-radius:10px;padding:12px;margin-bottom:20px">
            <div style="font-size:12px;color:var(--text2)">촬영 가이드</div>
            <div style="font-size:13px;margin-top:6px">📐 랙 전면이 꽉 차도록<br>💡 조명이 밝은 곳에서<br>📏 정면 수직으로 촬영</div>
          </div>
          <div style="display:grid;gap:10px">
            <button class="btn btn-primary" id="bulk-cam">📷 카메라 촬영</button>
            <button class="btn btn-secondary" id="bulk-gallery">🖼️ 갤러리 선택</button>
            <button class="btn btn-ghost" id="bulk-skip">건너뛰기 →</button>
          </div>
        </div>
      `, () => openRoom(roomId));

      document.getElementById('bulk-cam').onclick = async () => {
        closeModal();
        const b64 = await Camera.capturePhoto();
        if (b64) { await saveRackPhoto(rack.id, b64); idx++; } else { idx++; }
        setTimeout(next, 300);
      };
      document.getElementById('bulk-gallery').onclick = async () => {
        closeModal();
        const b64 = await Camera.pickFromGallery();
        if (b64) { await saveRackPhoto(rack.id, b64); idx++; } else { idx++; }
        setTimeout(next, 300);
      };
      document.getElementById('bulk-skip').onclick = () => {
        idx++; closeModal(); setTimeout(next, 300);
      };
    }
    next();
  }

  // ── 공개 API ──
  return {
    init, navigateTab, openRoom, openRack, registerPhoto, setStatus,
    openInspectionForm, saveInspection, captureInspectionPhoto,
    openInspectionDetail, deleteInspection,
    renderFloorplanPage, switchFloorRoom,
    renderCameraPage, renderHistoryPage,
    startPhotoRegistration, setFormSeg, updateRecord
  };
})();

// ── 앱 시작 ──
document.addEventListener('DOMContentLoaded', () => App.init());
