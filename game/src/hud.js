// SPDX-License-Identifier: MIT
// Club Hanging-Card Scoreboard, delivery & sweep HUD, on-ice call banners,
// Brazier story-choice card, and Story/Scenario/Free-Match mode selector.

import { TEAM, WEIGHT_PRESETS, FGZ_ROCK_LIMIT, STONES_PER_TEAM, clamp } from './constants.js';
import { CAMPAIGN_CHAPTERS, RIVAL_SKIPS, getTeamDisplayName } from './campaign.js';
import { TACTICAL_SCENARIOS } from './scenarios.js';
import { evaluateHouseStandings } from './rules.js';

export class HudController {
  constructor(state, audio) {
    this.state = state;
    this.audio = audio;
    this.activeTab = 'campaign';
    this.pickedChoiceId = null;
    this._bindDom();
    this._wireButtons();
  }

  _bindDom() {
    const q = (id) => document.getElementById(id);
    this.el = {
      badgeRed: q('badge-cinnabar'),
      badgeGold: q('badge-gold'),
      portraitGold: q('portrait-gold'),
      nameRed: q('name-cinnabar'),
      nameGold: q('name-gold'),
      hammerRed: q('hammer-cinnabar'),
      hammerGold: q('hammer-gold'),
      stonesRed: q('stones-cinnabar'),
      stonesGold: q('stones-gold'),
      context: q('match-context'),
      endPill: q('end-pill'),
      fgzPill: q('fgz-pill'),
      gridHead: q('grid-head'),
      rowRed: q('row-cinnabar'),
      rowGold: q('row-gold'),
      btnMenu: q('btn-menu'),
      btnZoom: q('btn-zoom'),
      btnIceView: q('btn-ice-view'),
      btnAudio: q('btn-audio'),
      skipCall: q('skip-call-banner'),
      callSpeaker: q('skip-call-speaker'),
      callText: q('skip-call-text'),
      ruleToast: q('rule-toast'),
      brazierCard: q('brazier-card'),
      brazierPortrait: q('brazier-portrait'),
      brazierKicker: q('brazier-kicker'),
      brazierTitle: q('brazier-title'),
      brazierQuote: q('brazier-quote'),
      brazierMeasure: q('brazier-measure'),
      brazierChoices: q('brazier-choices'),
      btnBrazierNext: q('btn-brazier-next'),
      modeOverlay: q('mode-overlay'),
      modeBody: q('mode-body'),
      btnCloseMenu: q('btn-close-menu'),
      btnCw: q('btn-turn-cw'),
      btnCcw: q('btn-turn-ccw'),
      weightReadout: q('weight-readout'),
      weightSlider: q('weight-slider'),
      weightPresets: q('weight-presets'),
      btnDeliver: q('btn-deliver'),
      sweepLabel: q('sweep-label'),
      sweepVal: q('sweep-value'),
      sweepFill: q('sweep-fill'),
      teleIce: q('tele-ice'),
      teleShot: q('tele-shot'),
    };
  }

  _wireButtons() {
    this.el.btnMenu.addEventListener('click', () => this.openMenu());
    this.el.btnCloseMenu.addEventListener('click', () => this.closeMenu());
    this.el.btnZoom.addEventListener('click', () => {
      this.state.showMagnifier = !this.state.showMagnifier;
      this.sync();
    });
    this.el.btnIceView.addEventListener('click', () => {
      this.state.showIceReader = !this.state.showIceReader;
      this.sync();
    });
    this.el.btnAudio.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.setEnabled(!this.audio.enabled);
      this.sync();
    });

    this.el.btnCw.addEventListener('click', () => { this.audio.unlock(); this.state.setTurn(1); this.sync(); });
    this.el.btnCcw.addEventListener('click', () => { this.audio.unlock(); this.state.setTurn(-1); this.sync(); });
    this.el.weightSlider.addEventListener('input', (e) => {
      this.state.setWeightSpeed(Number(e.target.value));
      this.sync();
    });
    this.el.weightPresets.querySelectorAll('.wt-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.unlock();
        this.state.setWeightPreset(btn.dataset.weight);
        this.sync();
      });
    });
    this.el.btnDeliver.addEventListener('click', () => {
      this.audio.unlock();
      this.state.deliverCurrentShot();
      this.sync();
    });
    this.el.btnBrazierNext.addEventListener('click', () => {
      this.audio.unlock();
      if (this.pickedChoiceId) {
        this.state.applyBrazierChoice(this.pickedChoiceId);
        this.pickedChoiceId = null;
      }
      this.state.proceedAfterEnd();
      this.sync();
    });

    document.querySelectorAll('.tab-btn').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        this.activeTab = tab.dataset.tab;
        this._renderMenuBody();
      });
    });
  }

  openMenu() {
    this._renderMenuBody();
    this.el.modeOverlay.classList.remove('hidden');
  }

  closeMenu() {
    this.el.modeOverlay.classList.add('hidden');
  }

  _renderMenuBody() {
    const body = this.el.modeBody;
    body.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'card-list';

    if (this.activeTab === 'campaign') {
      for (const ch of CAMPAIGN_CHAPTERS) {
        const rival = RIVAL_SKIPS[ch.rivalId];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'select-card';
        card.innerHTML = `
          <img src="${rival.portrait}" alt="${rival.name}" />
          <div>
            <h3>${ch.code} · ${ch.title} (${ch.ends} Ends)</h3>
            <p><strong>vs. ${rival.name}</strong> — ${rival.style}<br/>${ch.storyIntro}</p>
          </div>`;
        card.addEventListener('click', () => {
          this.audio.unlock();
          this.state.startCampaignChapter(ch.index, ch.index === 0);
          this.closeMenu();
          this.sync();
        });
        grid.appendChild(card);
      }
    } else if (this.activeTab === 'scenarios') {
      for (const sc of TACTICAL_SCENARIOS) {
        const rival = RIVAL_SKIPS[sc.rivalId];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'select-card';
        card.innerHTML = `
          <img src="${rival.portrait}" alt="${rival.name}" />
          <div>
            <h3>${sc.title} · [${sc.tag}]</h3>
            <p>${sc.desc}</p>
          </div>`;
        card.addEventListener('click', () => {
          this.audio.unlock();
          this.state.startScenario(sc.id);
          this.closeMenu();
          this.sync();
        });
        grid.appendChild(card);
      }
    } else {
      const quickOptions = [
        { title: '4-End Club Match vs. Old Master Shen', desc: 'Guard-heavy classic courtyard curling', fn: () => this.state.startQuickMatch('shen', 4, false), img: RIVAL_SKIPS.shen.portrait },
        { title: '4-End Drift Match vs. Lin Yao', desc: 'Fast swept seams & come-around freezes', fn: () => this.state.startQuickMatch('lin', 4, false), img: RIVAL_SKIPS.lin.portrait },
        { title: '6-End Championship vs. Lady Su', desc: 'Grandmaster full 6-end strategic duel', fn: () => this.state.startQuickMatch('su', 6, false), img: RIVAL_SKIPS.su.portrait },
        { title: '2-Player Pass & Play (4 Ends)', desc: 'Local Red vs. Gold alternating control on one keyboard/mouse', fn: () => this.state.startQuickMatch('su', 4, true), img: './assets/portrait_player.png' },
      ];
      for (const opt of quickOptions) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'select-card';
        card.innerHTML = `<img src="${opt.img}" alt="" /><div><h3>${opt.title}</h3><p>${opt.desc}</p></div>`;
        card.addEventListener('click', () => {
          this.audio.unlock();
          opt.fn();
          this.closeMenu();
          this.sync();
        });
        grid.appendChild(card);
      }
    }
    body.appendChild(grid);
  }

  _renderStonePips(container, team, remaining) {
    let html = '';
    for (let i = 0; i < STONES_PER_TEAM; i++) {
      const cls = i < remaining ? team : 'spent';
      html += `<span class="rack-pip ${cls}"></span>`;
    }
    container.innerHTML = html;
  }

  _closestWeightLabel(speed) {
    let best = WEIGHT_PRESETS[0];
    let minD = Infinity;
    for (const w of WEIGHT_PRESETS) {
      const d = Math.abs(w.speed - speed);
      if (d < minD) { minD = d; best = w; }
    }
    return best;
  }

  sync() {
    const st = this.state;
    this.el.nameRed.textContent = getTeamDisplayName(TEAM.CINNABAR, st);
    this.el.nameGold.textContent = getTeamDisplayName(TEAM.GOLD, st);
    if (st.rival?.portrait) this.el.portraitGold.src = st.rival.portrait;

    this.el.badgeRed.classList.toggle('active-turn', st.currentTurn === TEAM.CINNABAR);
    this.el.badgeGold.classList.toggle('active-turn', st.currentTurn === TEAM.GOLD);
    this.el.hammerRed.classList.toggle('hidden', st.hammer !== TEAM.CINNABAR);
    this.el.hammerGold.classList.toggle('hidden', st.hammer !== TEAM.GOLD);

    this._renderStonePips(this.el.stonesRed, 'cinnabar', st.stonesRemaining(TEAM.CINNABAR));
    this._renderStonePips(this.el.stonesGold, 'gold', st.stonesRemaining(TEAM.GOLD));

    // Context badge & End/FGZ pills
    if (st.mode === 'campaign') {
      const ch = CAMPAIGN_CHAPTERS[st.chapterIndex];
      this.el.context.textContent = `${ch.code} · ${ch.title.toUpperCase()}`;
    } else if (st.mode === 'scenario') {
      const sc = TACTICAL_SCENARIOS.find((x) => x.id === st.scenarioId);
      this.el.context.textContent = `TACTICAL · ${(sc?.tag || 'SCENARIO')}`;
    } else {
      this.el.context.textContent = st.mode === 'pvp' ? '2P LOCAL BONSPIEL' : 'COURTYARD MATCH';
    }
    this.el.endPill.textContent = `END ${st.currentEnd} / ${st.totalEnds}`;

    const fgzLeft = Math.max(0, FGZ_ROCK_LIMIT - st.stonesThrownInEnd);
    this.el.fgzPill.textContent = fgzLeft > 0 ? `FGZ · ${fgzLeft} LEFT` : 'FGZ OPEN';
    this.el.fgzPill.classList.toggle('off', fgzLeft === 0);

    // End-by-end Hanging-Card Score Grid
    const cols = st.totalEnds;
    let headHtml = '<th>TEAM</th>';
    let redHtml = '<td class="row-label lbl-cinnabar">RED</td>';
    let goldHtml = '<td class="row-label lbl-gold">GLD</td>';
    for (let e = 1; e <= cols; e++) {
      headHtml += `<th>${e}</th>`;
      const rVal = st.scores.cinnabar[e - 1];
      const gVal = st.scores.gold[e - 1];
      const cls = e === st.currentEnd ? ' class="active-end"' : '';
      redHtml += `<td${cls}>${rVal !== undefined ? rVal : '-'}</td>`;
      goldHtml += `<td${cls}>${gVal !== undefined ? gVal : '-'}</td>`;
    }
    headHtml += '<th class="col-total">TOT</th>';
    redHtml += `<td class="col-total">${st.totalScore(TEAM.CINNABAR)}</td>`;
    goldHtml += `<td class="col-total">${st.totalScore(TEAM.GOLD)}</td>`;
    this.el.gridHead.innerHTML = headHtml;
    this.el.rowRed.innerHTML = redHtml;
    this.el.rowGold.innerHTML = goldHtml;

    // Top action button states
    this.el.btnZoom.classList.toggle('active', st.showMagnifier);
    this.el.btnIceView.classList.toggle('active', st.showIceReader);
    this.el.btnAudio.textContent = this.audio.enabled ? 'SFX ON' : 'MUTED';

    // On-ice Skip Call banner (zero-interrupt)
    if (st.skipCall.ttl > 0 && st.skipCall.text) {
      this.el.skipCall.classList.remove('hidden');
      this.el.callSpeaker.textContent = st.skipCall.speaker;
      this.el.callSpeaker.classList.toggle('gold', st.skipCall.team === TEAM.GOLD);
      this.el.callText.textContent = st.skipCall.text;
    } else {
      this.el.skipCall.classList.add('hidden');
    }

    // Rule violation toast
    if (st.ruleToast.ttl > 0 && st.ruleToast.text) {
      this.el.ruleToast.classList.remove('hidden');
      this.el.ruleToast.textContent = st.ruleToast.text;
    } else {
      this.el.ruleToast.classList.add('hidden');
    }

    // Delivery & Weight dock
    this.el.btnCw.classList.toggle('active', st.aim.turn > 0);
    this.el.btnCcw.classList.toggle('active', st.aim.turn < 0);
    const closest = this._closestWeightLabel(st.aim.speed);
    this.el.weightReadout.textContent = `${closest.label} · ${st.aim.speed.toFixed(2)} m/s`;
    this.el.weightSlider.value = st.aim.speed.toFixed(2);
    this.el.weightPresets.querySelectorAll('.wt-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.weight === closest.id);
    });
    this.el.btnDeliver.disabled = st.phase !== 'aim';
    this.el.btnDeliver.textContent = st.phase === 'sliding' ? 'IN PLAY…' : st.phase === 'ai_think' ? 'RIVAL AIMING' : 'DELIVER STONE';

    // Sweep heat & frost meter (compact single-line labels that never crowd right telemetry)
    const activeStone = st.stones.find((s) => s.id === st.activeStoneId && s.inPlay);
    if (st.phase === 'sliding' && activeStone) {
      const sample = st.ice.sample(activeStone.x, activeStone.y);
      const swPct = Math.round(clamp(st.sweep.intensity * 100, 0, 100));
      this.el.sweepLabel.textContent = st.sweep.active ? 'SWEEPING · JADE' : 'SWEEP (SPACE)';
      this.el.sweepVal.textContent = `${swPct}% · FROST ${Math.round(sample.frost * 100)}%`;
      this.el.sweepFill.style.width = `${Math.max(12, swPct)}%`;
    } else {
      const frostPct = Math.round((st.ice.profile.frostLevel ?? 0.8) * 100);
      this.el.sweepLabel.textContent = 'SWEEP (SPACE)';
      this.el.sweepVal.textContent = `FROST ${frostPct}% · ${st.ice.cracks.length} CRK`;
      this.el.sweepFill.style.width = `${clamp(100 - frostPct * 0.5, 18, 70)}%`;
    }

    // Telemetry strip
    this.el.teleIce.textContent = (st.ice.profile.name || 'CELADON').toUpperCase();
    const house = evaluateHouseStandings(st.stones);
    if (!house.shotTeam) {
      this.el.teleShot.textContent = 'OPEN HOUSE';
    } else {
      const who = house.shotTeam === TEAM.CINNABAR ? 'RED' : 'GOLD';
      this.el.teleShot.textContent = `${who} LYING ${house.points} (${house.scoringStones[0].distCm.toFixed(0)} cm)`;
    }

    // Between-end / Match-over Brazier Card (docked left so house & brass caliper stay 100% visible!)
    this._syncBrazierCard();
  }

  _syncBrazierCard() {
    const st = this.state;
    const show = st.phase === 'end_measure' || st.phase === 'match_over';
    this.el.brazierCard.classList.toggle('hidden', !show);
    const dock = document.getElementById('control-dock');
    if (dock) dock.classList.toggle('dimmed', show);
    if (!show || !st.lastEndSummary) return;

    const sum = st.lastEndSummary;
    const isMatchOver = st.phase === 'match_over';
    const ch = CAMPAIGN_CHAPTERS[st.chapterIndex];
    this.el.brazierPortrait.src = st.rival?.portrait || './assets/portrait_su.png';

    const winnerTeam = sum.shotTeam === TEAM.CINNABAR ? getTeamDisplayName(TEAM.CINNABAR, st) : getTeamDisplayName(TEAM.GOLD, st);
    const hammerName = sum.nextHammer === TEAM.CINNABAR ? 'RED' : 'GOLD';

    if (isMatchOver) {
      const rTot = st.totalScore(TEAM.CINNABAR);
      const gTot = st.totalScore(TEAM.GOLD);
      const won = rTot >= gTot;
      this.el.brazierKicker.textContent = 'THE BRAZIER · SPIRIT OF CURLING';
      this.el.brazierTitle.textContent = won ? `Victory ${rTot}–${gTot} · ${st.rival.name} Toasts You` : `Match Complete ${rTot}–${gTot}`;
      this.el.brazierQuote.textContent = st.mode === 'campaign'
        ? `"${won ? st.rival.calls.endLose : st.rival.calls.endWin}" — ${ch.brazierPrompt}`
        : `"${won ? st.rival.calls.endLose : st.rival.calls.endWin}"`;
    } else {
      this.el.brazierKicker.textContent = `END ${sum.end} MEASURED · MICROMETER CALIPER`;
      this.el.brazierTitle.textContent = sum.points === 0
        ? `Blank End — ${hammerName} Retains Hammer`
        : `${winnerTeam} Scores +${sum.points} (${sum.outcomeType.toUpperCase()})`;
      this.el.brazierQuote.textContent = `"${sum.shotTeam === TEAM.CINNABAR ? st.rival.calls.endLose : st.rival.calls.endWin}"`;
    }

    // Caliper millimeter readout
    if (sum.scoringStones.length > 0) {
      const c1 = sum.scoringStones[0];
      const c2 = sum.secondTeamStone;
      const t1 = c1.team === TEAM.CINNABAR ? 'RED' : 'GOLD';
      const line2 = c2
        ? ` vs #2 ${c2.team === TEAM.CINNABAR ? 'RED' : 'GOLD'} ${c2.distCm.toFixed(1)} cm (Δ ${sum.gapCm.toFixed(1)} cm)`
        : ' (uncontested in house)';
      this.el.brazierMeasure.textContent = `CALIPER: #1 ${t1} ${c1.distCm.toFixed(1)} cm${line2} · NEXT HAMMER: ${hammerName}`;
    } else {
      this.el.brazierMeasure.textContent = `HOUSE CLEAR · BLANK END · NEXT HAMMER: ${hammerName}`;
    }

    // Render Brazier physical choices at the end of Campaign Chapters 1–3
    const choices = isMatchOver && st.mode === 'campaign' ? (ch.brazierChoices || []) : [];
    if (choices.length > 0 && this.el.brazierChoices.dataset.chapter !== `${st.chapterIndex}-${st.currentEnd}`) {
      this.el.brazierChoices.dataset.chapter = `${st.chapterIndex}-${st.currentEnd}`;
      this.pickedChoiceId = choices[0].id;
      this.el.brazierChoices.innerHTML = '';
      for (const c of choices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `choice-btn${c.id === this.pickedChoiceId ? ' picked' : ''}`;
        btn.innerHTML = `<span class="choice-title">${c.title}</span><span class="choice-desc">${c.desc}</span>`;
        btn.addEventListener('click', () => {
          this.pickedChoiceId = c.id;
          this.el.brazierChoices.querySelectorAll('.choice-btn').forEach((x) => x.classList.remove('picked'));
          btn.classList.add('picked');
        });
        this.el.brazierChoices.appendChild(btn);
      }
      this.el.brazierChoices.classList.remove('hidden');
    } else if (choices.length === 0) {
      this.el.brazierChoices.classList.add('hidden');
    }

    this.el.btnBrazierNext.textContent = isMatchOver
      ? (st.mode === 'campaign' && st.chapterIndex < CAMPAIGN_CHAPTERS.length - 1 ? 'NEXT CHAPTER' : 'PLAY AGAIN')
      : `BEGIN END ${st.currentEnd + 1}`;
  }
}
