// SPDX-License-Identifier: MIT
// Compact scoreboard, frozen delivery telemetry, measure strip, Brazier card & mode menu.

import { TEAM, WEIGHT_PRESETS, FGZ_ROCK_LIMIT, STONES_PER_TEAM, clamp } from './constants.js';
import { CAMPAIGN_CHAPTERS, RIVAL_SKIPS, getTeamDisplayName } from './campaign.js';
import { TACTICAL_SCENARIOS } from './scenarios.js';
import { evaluateHouseStandings } from './rules.js';
import { inferShotIntent } from './matchState.js';

const $ = (id) => document.getElementById(id);

export class HudController {
  constructor(state, audio) {
    this.state = state;
    this.audio = audio;
    this.activeTab = 'campaign';
    this.pickedChoiceId = null;
    this._wire();
  }

  _wire() {
    $('btn-menu').onclick = () => this.openMenu();
    $('btn-close-menu').onclick = () => this.closeMenu();
    $('btn-cam').onclick = () => { this.state.cycleCameraMode(); this.sync(); };
    $('btn-ice-view').onclick = () => { this.state.showIceReader = !this.state.showIceReader; this.sync(); };
    $('btn-audio').onclick = () => { this.audio.unlock(); this.audio.setEnabled(!this.audio.enabled); this.sync(); };
    $('btn-turn-cw').onclick = () => { this.audio.unlock(); this.state.setTurn(1); this.sync(); };
    $('btn-turn-ccw').onclick = () => { this.audio.unlock(); this.state.setTurn(-1); this.sync(); };
    $('weight-slider').oninput = (e) => { this.state.setWeightSpeed(Number(e.target.value)); this.sync(); };
    $('weight-presets').querySelectorAll('.wt-btn').forEach((b) => {
      b.onclick = () => { this.audio.unlock(); this.state.setWeightPreset(b.dataset.weight); this.sync(); };
    });
    $('btn-deliver').onclick = () => { this.audio.unlock(); this.state.deliverCurrentShot(); this.sync(); };
    $('btn-brazier-next').onclick = () => this.confirmContinue();
    $('btn-measure-next').onclick = () => this.confirmContinue();
    $('btn-brazier-toggle').onclick = () => { this.state.brazierOpen = !this.state.brazierOpen; this.sync(); };
    $('btn-retry-16').onclick = () => { this.audio.unlock(); this.state.retryStone16Checkpoint(); this.sync(); };
    document.querySelectorAll('.tab-btn').forEach((tab) => {
      tab.onclick = () => {
        document.querySelectorAll('.tab-btn').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        this.activeTab = tab.dataset.tab;
        this._renderMenu();
      };
    });
  }

  confirmContinue() {
    this.audio.unlock();
    const st = this.state;
    if (st.phase !== 'end_measure' && st.phase !== 'match_over') return;
    if (st.phase === 'match_over' && st.mode === 'campaign' && this.pickedChoiceId) {
      const ch = CAMPAIGN_CHAPTERS[st.chapterIndex];
      if (ch?.brazierChoices?.length > 0 && st.totalScore(TEAM.CINNABAR) > st.totalScore(TEAM.GOLD)) st.applyBrazierChoice(this.pickedChoiceId);
      this.pickedChoiceId = null;
    }
    st.proceedAfterEnd();
    this.sync();
  }

  openMenu() { this._renderMenu(); $('mode-overlay').classList.remove('hidden'); }
  closeMenu() { $('mode-overlay').classList.add('hidden'); }

  _renderMenu() {
    const body = $('mode-body');
    body.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'card-list';
    const addCard = (img, title, desc, fn) => {
      const card = document.createElement('button');
      card.type = 'button'; card.className = 'select-card';
      card.innerHTML = `<img src="${img}" alt="" /><div><h3>${title}</h3><p>${desc}</p></div>`;
      card.onclick = () => { this.audio.unlock(); fn(); this.closeMenu(); this.sync(); };
      grid.appendChild(card);
    };
    if (this.activeTab === 'campaign') {
      for (const ch of CAMPAIGN_CHAPTERS) addCard(RIVAL_SKIPS[ch.rivalId].portrait, `${ch.code} · ${ch.title} (${ch.ends}E)`, `vs. ${RIVAL_SKIPS[ch.rivalId].name} — ${ch.storyIntro}`, () => this.state.startCampaignChapter(ch.index, ch.index === 0));
    } else if (this.activeTab === 'scenarios') {
      for (const sc of TACTICAL_SCENARIOS) addCard(RIVAL_SKIPS[sc.rivalId].portrait, `${sc.title} · [${sc.tag}]`, sc.desc, () => this.state.startScenario(sc.id));
    } else {
      addCard(RIVAL_SKIPS.shen.portrait, '4E vs. Old Master Shen', 'Guard-heavy classic curling', () => this.state.startQuickMatch('shen', 4, false));
      addCard(RIVAL_SKIPS.lin.portrait, '4E vs. Lin Yao', 'Swept seams & steals', () => this.state.startQuickMatch('lin', 4, false));
      addCard(RIVAL_SKIPS.su.portrait, '6E vs. Lady Su', 'Grandmaster bonspiel', () => this.state.startQuickMatch('su', 6, false));
      addCard('./assets/portrait_player.png', '2P Pass & Play (4E)', 'Local Red vs. Gold duel', () => this.state.startQuickMatch('su', 4, true));
    }
    body.appendChild(grid);
  }

  _pips(el, team, rem, inPlay) {
    let h = '';
    for (let i = 0; i < STONES_PER_TEAM; i++) h += `<span class="rack-pip ${i < rem ? team : (inPlay && i === rem ? `${team} in-play` : 'spent')}"></span>`;
    el.innerHTML = h;
  }

  sync() {
    const st = this.state;
    const hide = !st.showHud;
    $('scoreboard-bar').classList.toggle('hidden', hide);
    $('control-dock').classList.toggle('hidden', hide || st.phase === 'end_measure' || st.phase === 'match_over');
    $('name-cinnabar').textContent = getTeamDisplayName(TEAM.CINNABAR, st);
    $('name-gold').textContent = getTeamDisplayName(TEAM.GOLD, st);
    $('score-cinnabar').textContent = String(st.totalScore(TEAM.CINNABAR));
    $('score-gold').textContent = String(st.totalScore(TEAM.GOLD));
    if (st.rival?.portrait) $('portrait-gold').src = st.rival.portrait;
    $('badge-cinnabar').classList.toggle('active-turn', st.currentTurn === TEAM.CINNABAR);
    $('badge-gold').classList.toggle('active-turn', st.currentTurn === TEAM.GOLD);
    $('hammer-cinnabar').classList.toggle('hidden', st.hammer !== TEAM.CINNABAR);
    $('hammer-gold').classList.toggle('hidden', st.hammer !== TEAM.GOLD);
    this._pips($('stones-cinnabar'), 'cinnabar', st.stonesRemaining(TEAM.CINNABAR), st.phase === 'sliding' && st.currentTurn === TEAM.CINNABAR);
    this._pips($('stones-gold'), 'gold', st.stonesRemaining(TEAM.GOLD), st.phase === 'sliding' && st.currentTurn === TEAM.GOLD);

    const ctxTxt = st.mode === 'campaign'
      ? `${CAMPAIGN_CHAPTERS[st.chapterIndex].code} · ${CAMPAIGN_CHAPTERS[st.chapterIndex].title.toUpperCase()}`
      : st.mode === 'scenario' ? (TACTICAL_SCENARIOS.find((x) => x.id === st.scenarioId)?.tag || 'SCENARIO') : (st.mode === 'pvp' ? '2P LOCAL' : 'MATCH');
    $('match-context').textContent = ctxTxt;
    const dEnd = st.phase === 'match_over' ? st.scores.cinnabar.length : st.currentEnd;
    $('end-pill').textContent = dEnd > st.totalEnds ? `EE ${dEnd}` : `END ${Math.max(1, dEnd)}/${st.totalEnds}`;
    const fgz = Math.max(0, FGZ_ROCK_LIMIT - st.stonesThrownInEnd);
    const sTag = st.phase === 'end_measure' || st.phase === 'match_over' ? 'FINAL' : `S${Math.min(16, st.stonesThrownInEnd + (st.phase === 'sliding' ? 0 : 1))}`;
    $('fgz-pill').textContent = fgz > 0 && st.phase !== 'match_over' ? `${sTag} · FGZ ${fgz}` : `${sTag} · OPEN`;
    $('fgz-pill').classList.toggle('off', fgz === 0 || st.phase === 'match_over');

    const cols = Math.max(st.totalEnds, st.scores.cinnabar.length);
    let hh = '<th></th>', rh = '<td class="lbl-cinnabar">R</td>', gh = '<td class="lbl-gold">G</td>';
    for (let e = 1; e <= cols; e++) {
      hh += `<th>${e > st.totalEnds ? 'EE' : e}</th>`;
      const cls = e === st.currentEnd && st.phase !== 'match_over' ? ' class="active-end"' : '';
      rh += `<td${cls}>${st.scores.cinnabar[e - 1] ?? '·'}</td>`;
      gh += `<td${cls}>${st.scores.gold[e - 1] ?? '·'}</td>`;
    }
    $('grid-head').innerHTML = hh; $('row-cinnabar').innerHTML = rh; $('row-gold').innerHTML = gh;
    $('btn-cam').textContent = `CAM:${st.cameraMode.toUpperCase()}`;
    $('btn-ice-view').classList.toggle('active', st.showIceReader);
    $('btn-audio').textContent = this.audio.enabled ? 'SFX' : 'MUTE';

    const sc = $('skip-call-banner');
    sc.classList.toggle('hidden', !(st.skipCall.ttl > 0 && st.skipCall.text));
    if (st.skipCall.ttl > 0 && st.skipCall.text) {
      $('skip-call-speaker').textContent = st.skipCall.speaker;
      $('skip-call-speaker').classList.toggle('gold', st.skipCall.team === TEAM.GOLD);
      $('skip-call-text').textContent = st.skipCall.text;
    }
    const rt = $('rule-toast');
    rt.classList.toggle('hidden', !(st.ruleToast.ttl > 0 && st.ruleToast.text));
    if (st.ruleToast.ttl > 0 && st.ruleToast.text) rt.textContent = st.ruleToast.text;

    $('btn-turn-cw').classList.toggle('active', st.aim.turn > 0);
    $('btn-turn-ccw').classList.toggle('active', st.aim.turn < 0);
    const live = st.phase === 'sliding' && st.lastDelivery ? st.lastDelivery : null;
    const spd = live ? live.speed : st.aim.speed;
    const intent = live ? live.intent : inferShotIntent(st.aim.speed, st.aim.x);
    $('weight-readout').textContent = `${intent} · ${spd.toFixed(2)} m/s`;
    $('weight-slider').value = spd.toFixed(2);
    const preset = live ? intent.toLowerCase() : WEIGHT_PRESETS.reduce((a, b) => Math.abs(b.speed - st.aim.speed) < Math.abs(a.speed - st.aim.speed) ? b : a).id;
    $('weight-presets').querySelectorAll('.wt-btn').forEach((b) => b.classList.toggle('active', b.dataset.weight === preset));
    $('release-val').textContent = `${st.aim.releaseX.toFixed(2)} m`;
    $('btn-deliver').disabled = st.phase !== 'aim';
    $('btn-deliver').textContent = st.phase === 'sliding' ? 'IN PLAY' : st.phase === 'ai_think' ? 'RIVAL…' : 'DELIVER';

    const act = st.stones.find((s) => s.id === st.activeStoneId && s.inPlay);
    if (st.phase === 'sliding' && act) {
      const sw = Math.round(clamp(st.sweep.intensity * 100, 0, 100));
      const fp = Math.round(st.ice.sample(act.x, act.y).frost * 100);
      $('sweep-label').textContent = st.sweep.active ? 'SWEEPING' : 'SPACE: SWEEP';
      $('sweep-value').textContent = `${sw}% · FROST ${fp}%`;
      $('sweep-fill').style.width = `${Math.max(8, sw)}%`;
    } else {
      const fp = Math.round((st.ice.profile.frostLevel ?? 0.8) * 100);
      $('sweep-label').textContent = 'SPACE: SWEEP';
      $('sweep-value').textContent = `FROST ${fp}% · ${st.ice.cracks.length} CRK`;
      $('sweep-fill').style.width = `${clamp(100 - fp * 0.5, 18, 70)}%`;
    }

    const h = evaluateHouseStandings(st.stones);
    $('tele-shot').textContent = h.isTieMeasure ? 'DEAD TIE' : h.shotTeam ? `${h.shotTeam === TEAM.CINNABAR ? 'RED' : 'GLD'} ${h.points} (${h.scoringStones[0].distCm.toFixed(0)}cm)` : 'OPEN';
    this._syncMeasure();
  }

  _syncMeasure() {
    const st = this.state;
    const show = st.phase === 'end_measure' || st.phase === 'match_over';
    $('measure-strip').classList.toggle('hidden', !show);
    $('brazier-card').classList.toggle('hidden', !(show && st.brazierOpen));
    if (!show || !st.lastEndSummary) return;
    const sum = st.lastEndSummary, over = st.phase === 'match_over';
    const rTot = st.totalScore(TEAM.CINNABAR), gTot = st.totalScore(TEAM.GOLD);
    const who = sum.shotTeam === TEAM.CINNABAR ? 'RED' : sum.shotTeam === TEAM.GOLD ? 'GOLD' : 'BLANK';
    const ham = sum.nextHammer === TEAM.CINNABAR ? 'RED' : 'GOLD';

    if (st.mode === 'scenario' && st.scenarioResult) {
      $('measure-text').textContent = `${st.scenarioResult.passed ? 'PASS' : 'MISS'} · ${st.scenarioResult.title} — ${st.scenarioResult.detail}`;
    } else if (over) {
      const lbl = rTot > gTot ? `FINAL WIN ${rTot}–${gTot}` : rTot < gTot ? `FINAL ${rTot}–${gTot}` : `FINAL DRAW ${rTot}–${gTot}`;
      $('measure-text').textContent = sum.secondTeamStone ? `${lbl} · Δ ${sum.gapCm.toFixed(1)} cm` : lbl;
    } else if (sum.isExtraEndNext) {
      $('measure-text').textContent = `TIED ${rTot}–${gTot} · EXTRA END NEXT · HAMMER: ${ham}`;
    } else {
      $('measure-text').textContent = sum.isTieMeasure ? `DEAD TIE · BLANK · HAMMER: ${ham}` : `END ${sum.end}: ${who} +${sum.points} (${sum.outcomeType.toUpperCase()}) · HAMMER: ${ham}`;
    }

    $('btn-retry-16').classList.toggle('hidden', !st.trackCheckpoint);
    const nextLbl = over ? (st.mode === 'campaign' && st.chapterIndex < CAMPAIGN_CHAPTERS.length - 1 && rTot > gTot ? 'NEXT CHAPTER' : st.mode === 'scenario' ? 'NEXT SCENARIO' : 'PLAY AGAIN') : (sum.isExtraEndNext ? 'EXTRA END' : `END ${st.currentEnd + 1}`);
    $('btn-measure-next').textContent = nextLbl;
    if (!st.brazierOpen) return;

    const ch = CAMPAIGN_CHAPTERS[st.chapterIndex];
    $('brazier-portrait').src = st.rival?.portrait || './assets/portrait_su.png';
    $('brazier-kicker').textContent = over ? 'THE BRAZIER · MATCH COMPLETE' : `END ${sum.end} SUMMARY`;
    $('brazier-title').textContent = over ? (rTot > gTot ? `Victory ${rTot}–${gTot}` : `Final ${rTot}–${gTot}`) : (sum.points === 0 ? 'Blank End' : `${who} +${sum.points}`);
    $('brazier-quote').textContent = `"${rTot >= gTot ? st.rival.calls.endLose : st.rival.calls.endWin}"`;
    $('brazier-measure').textContent = over ? `FINAL ${rTot}–${gTot}` : `HAMMER NEXT END: ${ham}`;
    const choices = over && st.mode === 'campaign' && rTot > gTot ? (ch.brazierChoices || []) : [];
    const bc = $('brazier-choices');
    if (choices.length > 0 && bc.dataset.chapter !== `${st.chapterIndex}-${st.currentEnd}`) {
      bc.dataset.chapter = `${st.chapterIndex}-${st.currentEnd}`;
      this.pickedChoiceId = choices[0].id;
      bc.innerHTML = '';
      for (const c of choices) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = `choice-btn${c.id === this.pickedChoiceId ? ' picked' : ''}`;
        b.innerHTML = `<span class="choice-title">${c.title}</span><span class="choice-desc">${c.desc}</span>`;
        b.onclick = () => { this.pickedChoiceId = c.id; bc.querySelectorAll('.choice-btn').forEach((x) => x.classList.remove('picked')); b.classList.add('picked'); };
        bc.appendChild(b);
      }
      bc.classList.remove('hidden');
    } else if (choices.length === 0) bc.classList.add('hidden');
    $('btn-brazier-next').textContent = nextLbl;
  }
}
