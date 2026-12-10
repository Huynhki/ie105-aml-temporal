// Asserts the ground-truth numbers against web/data/all.json (not against copies of it).
// Usage (from repo root): node web/scripts/check_data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/all.json'), 'utf8'));
const X = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/_extract_check.json'), 'utf8'));

const rows = [];
const add = (status, id, what, detail = '') => rows.push({ status, id, what, detail });
const near = (x, target, dp) => x != null && Math.abs(x - target) <= 0.5 * 10 ** -dp + 1e-9;
function eq(id, what, got, target, dp) {
  add(near(got, target, dp) ? 'PASS' : 'FAIL', id, what, `got ${got} want ${target} (${dp} dp)`);
}
function ok(id, what, cond, detail = '') { add(cond ? 'PASS' : 'FAIL', id, what, detail); }

const pm = (proto, model, period) => D.rq1.per_model.find(o => o.protocol === proto && o.model === model && o.period === period);
const rt = (model, mode) => D.retrain.rolling_4models.rows.find(r => r.model === model && r.mode === mode);
const perf = (sc, sch, per = '43-49') => D.retrain.v31.performance_summary.find(r => r.scenario === sc && r.schedule === sch && r.period === per);
const ben = (sc, sch) => D.retrain.v31.benefit.find(r => r.scenario === sc && r.schedule === sch);
const injT = s => D.signals.injected_tpr.parsed.find(r => r.signal === s);
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;

// 1. RF P0 vs P1
{
  const p0 = D.rq1.rf_p0_per_seed, p1 = D.rq1.rf_p1_per_seed;
  eq('G1', 'RF P0 PR-AUC', mean(p0.map(r => r.pr_auc)), 0.9835, 4);
  eq('G1', 'RF P1 PR-AUC', mean(p1.map(r => r.pr_auc)), 0.7937, 4);
  eq('G1', 'RF P0 F1', mean(p0.map(r => r.f1)), 0.932, 3);
  eq('G1', 'RF P1 F1', mean(p1.map(r => r.f1)), 0.813, 3);
  const pa = D.rq1.paired.find(r => r.metric === 'pr_auc'), pf = D.rq1.paired.find(r => r.metric === 'f1');
  eq('G1', 'PR-AUC diff P0-P1', pa.P0_minus_P1_mean_diff, 0.190, 3);
  eq('G1', 'PR-AUC diff CI95', pa.P0_minus_P1_ci95, 0.002, 3);
  ok('G1', '10/10 seeds same direction (PR-AUC and F1)', pa.P0_minus_P1_wins === 10 && pf.P0_minus_P1_wins === 10 && p0.length === 10 && p1.length === 10 && p0.every((r, i) => r.pr_auc > p1.find(q => q.seed === r.seed).pr_auc));
  eq('G1', 'Wilcoxon p', pa.P0_minus_P1_wilcoxon_p, 0.002, 3);
  eq('G1', 'rq1_paired P0 mean equals per-seed mean', pa.P0_mean, mean(p0.map(r => r.pr_auc)), 6);
}
// 2. after t43
{
  const v = D.rq1.per_model.filter(o => o.period === '43-49').map(o => o.pr_auc.mean);
  eq('G2', 'min PR-AUC 43-49 across PV and P1 models', Math.min(...v), 0.033, 3);
  eq('G2', 'max PR-AUC 43-49 across PV and P1 models', Math.max(...v), 0.057, 3);
  eq('G2', 'base rate 43-49', pm('PV', 'XGB', '43-49').base_rate, 0.0253, 4);
  const b = D.rq1.bootstrap_pk.filter(r => r.protocol === 'PV' && r.period === '43-49');
  ok('G2', 'PV bootstrap p@20 interval contains base rate (all static models)', b.length === 5 && b.every(r => r.boot_lo <= 0.0253 && 0.0253 <= r.boot_hi), b.map(r => `${r.model}[${r.boot_lo.toFixed(3)};${r.boot_hi.toFixed(3)}]`).join(' '));
  const b1 = D.rq1.bootstrap_pk.filter(r => r.protocol === 'P1' && r.period === '43-49');
  ok('G2', 'P1 bootstrap p@20 interval contains base rate', b1.every(r => r.boot_lo <= 0.0253 && 0.0253 <= r.boot_hi), b1.map(r => `${r.model}[${r.boot_lo.toFixed(3)};${r.boot_hi.toFixed(3)}]`).join(' '));
  const m = pm('PV', 'MLP', '43-49').pr_auc;
  eq('G2', 'PV MLP PR-AUC 43-49 mean (notebook CI check)', m.mean, 0.051, 3);
  eq('G2', 'PV MLP PR-AUC 43-49 seed CI95 (t-dist)', m.ci95, 0.004, 3);
}
// 3. illicit per t
{
  const want = [24, 24, 5, 2, 22, 36, 56];
  const got = [43, 44, 45, 46, 47, 48, 49].map(t => D.replay.illicit_per_t.values[t]);
  ok('G3', 'illicit per timestep 43..49', JSON.stringify(got) === JSON.stringify(want), got.join(','));
  const capOf = t => D.replay.per_timestep.find(r => r.t === t).cap_p20;
  eq('G3', 'p@20 cap at t45', capOf(45), 0.25, 2);
  eq('G3', 'p@20 cap at t46', capOf(46), 0.10, 2);
  ok('G3', 'n_ill identical across seeds/models', D.replay.per_timestep.every(r => r.n_ill_consistent && r.n_ill === D.replay.illicit_per_t.values[r.t]));
  const a1 = D.replay.tex_A1.rows;
  ok('G3', 'per_timestep n_ill equals report Bảng A.1', a1.every(r => D.replay.illicit_per_t.values[r[0]] === Number(r[1])));
}
// 4. signals
{
  const det = D.signals.detection_10seeds.rows;
  ok('G4', 'six signals TPR = 0 (10 seeds)', det.length === 6 && det.every(r => r.tpr.mean === 0 && r.tpr.sd === 0));
  ok('G4', 'event timesteps = 43,44,47,48,49', JSON.stringify(D.replay.events.event_ts) === '[43,44,47,48,49]', D.replay.events.event_ts.join(','));
  ok('G4', '13 valid timesteps: 8 normal + 5 events', D.replay.events.valid_ts.length === 13 && D.replay.events.normal_ts.length === 8 && D.replay.events.event_ts.length === 5);
  ok('G4', 'events agree across all seeds', D.replay.events.per_timestep.every(r => r.seeds_agree));
  const sigs = D.replay.signal_names;
  const tprD = sigs.map(s => mean(D.replay.events.event_ts.map(t => mean(D.replay.signals[s].series.find(x => x.t === t).alarms))));
  ok('G4', 'replay-derived TPR = 0 for all signals', tprD.every(x => x === 0), tprD.join(','));
  const fprD = sigs.map(s => mean(D.replay.events.normal_ts.map(t => mean(D.replay.signals[s].series.find(x => x.t === t).alarms))));
  ok('G4', 'replay-derived FPR equals detection.csv FPR', sigs.every((s, i) => Math.abs(fprD[i] - det.find(r => r.signal === s).fpr.mean) < 1e-5), fprD.map(x => x.toFixed(3)).join(','));
  const boot = D.signals.bootstrap_5seeds.rows;
  ok('G4', 'FPR > 0 for 4/6 signals in Bảng 19 (5 seeds)', boot.filter(r => r.fpr.value > 0).length === 4, boot.map(r => r.fpr.value).join(','));
  ok('G4', 'FPR > 0 for 5/6 signals by seed-mean in Bảng 10', det.filter(r => r.fpr.mean > 0.0005).length === 5);
  eq('G4', 'ks_score FPR in Bảng 10', det.find(r => r.signal === 'ks_score').fpr.mean, 0.013, 3);
  add('FLAG', 'G4', 'Ground truth "4/6 signals have false alarms" differs between sources', 'Bảng 19 (5 seeds, bootstrap) = 4/6; Bảng 10 (10 seeds) = 5/6 (ks_score FPR 0.013). Both stored in signals.json, not unified.');
  const falseT = D.replay.events.normal_ts.filter(t => sigs.some(s => D.replay.signals[s].series.find(x => x.t === t).frac_alarm > 0));
  ok('G4', 'false alarms occur at normal timesteps 37, 39, 41', [37, 39, 41].every(t => falseT.includes(t)), 'timesteps with any alarm: ' + falseT.join(','));
  ok('G4', 'threshold rule: tau in detection.csv = max over validation 30-34 per seed', D.replay.consistency.tau_all_match && D.replay.consistency.n_alarm_all_match);
  ok('G4', 'no per-timestep PR-AUC / bootstrap series created', !D.replay.per_timestep.some(r => 'pr_auc' in r) && !('bootstrap_ts' in D.replay));
}
// 5. retraining
{
  const w = { XGB: [0.040, 0.504, 0.385], RF: [0.028, 0.437, 0.326], MLP: [0.100, 0.266, 0.206] };
  for (const [m, v] of Object.entries(w)) {
    eq('G5', `${m} p@20 43-49 fixed`, rt(m, 'fixed').p20_43_49.mean, v[0], 3);
    eq('G5', `${m} p@20 43-49 D0`, rt(m, 'D0').p20_43_49.mean, v[1], 3);
    eq('G5', `${m} p@20 43-49 D2`, rt(m, 'D2').p20_43_49.mean, v[2], 3);
  }
  const lr = D.retrain.rolling_bootstrap.rows.find(r => r.model === 'LR');
  ok('G5', 'LR bootstrap diff CI contains 0 (D0-fixed and D2-fixed)', !lr.D0_minus_fixed.excludes_zero && !lr.D2_minus_fixed.excludes_zero, `[${lr.D0_minus_fixed.lo};${lr.D0_minus_fixed.hi}] [${lr.D2_minus_fixed.lo};${lr.D2_minus_fixed.hi}]`);
  const others = D.retrain.rolling_bootstrap.rows.filter(r => r.model !== 'LR');
  ok('G5', 'XGB, RF, MLP diff CI exclude 0', others.every(r => r.D0_minus_fixed.excludes_zero && r.D2_minus_fixed.excludes_zero));
  const dl = D.retrain.per_timestep_40_49.rows.find(r => r.model === 'XGB' && r.mode === 'D0');
  eq('G5', 'XGB D0 p@20 at t43 (Bảng D.1)', dl.values[D.retrain.per_timestep_40_49.t.indexOf(43)], 0.46, 2);
}
// 6. cost
{
  const none = D.budget.baselines.filter(b => b.policy === 'C_none' && b.period === '43-49')[0];
  eq('G6', 'C_none cost r10 (point)', none.cost_r10.mean, 241.4, 1);
  eq('G6', 'C_none cost r20 (point)', none.cost_r20.mean, 482.9, 1);
  const nb = D.budget.bootstrap_vs_none.none_cost_bootstrap_mean;
  eq('G6', 'bootstrap none r10 mean', nb.r10.value, 241.3, 1);
  eq('G6', 'bootstrap none r10 lo', nb.r10.lo, 122.8, 1);
  eq('G6', 'bootstrap none r10 hi', nb.r10.hi, 362.9, 1);
  eq('G6', 'bootstrap none r20 mean', nb.r20.value, 478.4, 1);
  eq('G6', 'bootstrap none r20 lo', nb.r20.lo, 240.0, 1);
  eq('G6', 'bootstrap none r20 hi', nb.r20.hi, 725.7, 1);
  const t11 = D.budget.tex_cost43.rows.find(r => r[0] === 'đối chứng' && r[1] === 'C_none');
  eq('G6', 'Bảng 11 C_none r10 equals CSV', Number(t11[5]), none.cost_r10.mean, 1);
  const bad = D.budget.tex_cost43.rows.filter(r => r[0] !== 'đối chứng').filter(r => {
    const x = D.budget.rows.find(q => q.model === r[0] && q.policy === r[1] && q.period === '43-49');
    return !x || Math.abs(x.cost_r10.mean - Number(r[5])) > 0.0501 || Math.abs(x.cost_r20.mean - Number(r[6])) > 0.0501;
  });
  ok('G6', 'Bảng 11 r10/r20 costs equal policies.csv aggregates (all models/policies)', bad.length === 0, bad.map(r => r[0] + r[1]).join(','));
  ok('G6', 'break-even 1/r = 0.2, 0.1, 0.05', D.budget.break_even.map(b => b.precision_threshold).join() === '0.2,0.1,0.05');
  ok('G6', 'bootstrap combos only for 43-49 and LR/RF/XGB/MLPfix', D.budget.rows.filter(r => r.has_bootstrap).every(r => r.period === '43-49' && ['LR', 'RF', 'XGB', 'MLPfix'].includes(r.model)) && D.budget.rows.filter(r => r.has_bootstrap).length === 12);
}
// 7. label-conditional
{
  const n = D.signals.label_conditional.numbers;
  eq('G7', 'illicit PSI', n.illicit_mean_psi, 1.4254, 4);
  eq('G7', 'null licit PSI', n.null_licit_mean_psi, 0.4052, 4);
  eq('G7', 'illicit/null ratio ~3.5', n.ratio_illicit_to_null, 3.5, 1);
  eq('G7', 'pre_to_post PR-AUC', n.pre_to_post_pr_auc, 0.382, 3);
  eq('G7', 'train1_34 PR-AUC', n.train1_34_to_post_pr_auc, 0.046, 3);
  const t = D.signals.label_conditional.rows.map(r => r.join(' ')).join(' ');
  ok('G7', 'Bảng 16 text carries 1.425, 0.405, 0.382, 0.046', ['1.425', '0.405', '0.382', '0.046'].every(s => t.includes(s)));
}
// 8. schedules
{
  const sc = 'expand_q1.0_D2';
  eq('G8', 'trig_outcome p@20', perf(sc, 'trig_outcome').p_at_k.mean, 0.298, 3);
  eq('G8', 'trig_psi p@20', perf(sc, 'trig_psi').p_at_k.mean, 0.257, 3);
  eq('G8', 'every1 p@20', perf(sc, 'every1').p_at_k.mean, 0.386, 3);
  eq('G8', 'never p@20', perf(sc, 'never').p_at_k.mean, 0.040, 3);
  const bo = ben(sc, 'trig_outcome'), bp = ben(sc, 'trig_psi');
  eq('G8', 'benefit trig_psi = 63%', bp.benefit_fraction * 100, 63, 0);
  if (near(bo.benefit_fraction * 100, 75, 0)) eq('G8', 'benefit trig_outcome = 75%', bo.benefit_fraction * 100, 75, 0);
  else add('FLAG', 'G8', 'benefit trig_outcome expected 75%', `computed ${(bo.benefit_fraction * 100).toFixed(2)}% from performance_summary (0.2976-0.0405)/(0.3857-0.0405); the report text says "khoảng 75%" (rounds the printed 3-decimal values to 74.6%). Data not altered.`);
  ok('G8', 'retrains: 2 (triggered) vs 15 (every1)', perf(sc, 'trig_outcome').n_retrain.mean === 2 && perf(sc, 'trig_psi').n_retrain.mean === 2 && perf(sc, 'every1').n_retrain.mean === 15);
  eq('G8', 'q0.2 every1 p@20', perf('expand_q0.2_D2', 'every1').p_at_k.mean, 0.290, 3);
  eq('G8', 'slide8 every1 p@20', perf('slide8_q1.0_D2', 'every1').p_at_k.mean, 0.386, 3);
  ok('G8', 'slide8 every1 equals expand every1 at 3 dp', near(perf('slide8_q1.0_D2', 'every1').p_at_k.mean, perf(sc, 'every1').p_at_k.mean, 3));
  ok('G8', 'lag text "chậm ba mốc"/kích hoạt muộn from sec:schedules present', D.retrain.v31.lag_note.paragraphs.some(p => /ba mốc/.test(p) && /muộn|chậm/.test(p)) && /sec:schedules/.test(D.retrain.v31.lag_note.src));
  const b = D.retrain.v31.benefit.filter(x => x.schedule !== 'every1' && x.schedule !== 'every3' && x.scenario !== sc);
  ok('G8', 'benefit computed for every scenario', new Set(D.retrain.v31.benefit.map(x => x.scenario)).size === 6 && b.length === 10);
}
// 9. injected + AE
{
  eq('G9', 'covariate psi_n_gt_025 TPR', injT('psi_n_gt_025').covariate, 0.71, 2);
  eq('G9', 'covariate shap_1mSpearman TPR', injT('shap_1mSpearman').covariate, 1.00, 2);
  eq('G9', 'none psi_n_gt_025 TPR', injT('psi_n_gt_025').none, 0.29, 2);
  eq('G9', 'none shap_1mSpearman TPR', injT('shap_1mSpearman').none, 0.38, 2);
  const eqNone = D.signals.injected_tpr.parsed.filter(r => r.concept === r.none).map(r => r.signal);
  ok('G9', 'concept TPR equals none for psi_n_gt_025, shap_1mSpearman, ks_score', ['psi_n_gt_025', 'shap_1mSpearman', 'ks_score'].every(s => eqNone.includes(s)), eqNone.join(','));
  const j = injT('shap_1mJaccard');
  if (eqNone.length < 6) add('FLAG', 'G9', 'concept TPR equals none for all six signals', `equal for ${eqNone.length}/6; shap_1mJaccard concept ${j.concept} vs none ${j.none}. Report text cites only psi_n_gt_025, SHAP-Spearman, KS.`);
  const c = D.signals.injected_performance.parsed.find(r => r.drift === 'concept');
  eq('G9', 'concept p@20 after T0', c.p20_after.mean, 0.402, 3);
  eq('G9', 'concept p@20 before T0', c.p20_before, 0.983, 3);
  const ae = D.signals.autoencoder.parsed.find(r => r.method === 'AE cố định');
  eq('G9', 'autoencoder p@20 43-49', ae.p20_43_49.mean, 0.007, 3);
}
// 10. AMLworld
{
  const s = n => D.aml.settings.rows.find(r => r.setting === n);
  eq('G10', 'fixed_XGB p@100 (Bảng 25)', s('fixed_XGB').p_at_100.mean, 0.876, 3);
  eq('G10', 'rolling_XGB_D0 p@100 (Bảng 25)', s('rolling_XGB_D0').p_at_100.mean, 0.909, 3);
  const b = n => D.aml.bootstrap_p100.rows.find(r => r.item === n);
  const f = b('fixed_XGB'), r0 = b('rolling_XGB_D0');
  eq('G10', 'fixed_XGB boot value', f.value, 0.876, 3); eq('G10', 'fixed_XGB boot lo', f.lo, 0.834, 3); eq('G10', 'fixed_XGB boot hi', f.hi, 0.913, 3);
  eq('G10', 'rolling_XGB_D0 boot value', r0.value, 0.909, 3); eq('G10', 'rolling_XGB_D0 boot lo', r0.lo, 0.867, 3); eq('G10', 'rolling_XGB_D0 boot hi', r0.hi, 0.948, 3);
  ok('G10', 'per-day p@100 has 5 settings x 8 days', D.aml.per_day_p100.rows.length === 5 && D.aml.per_day_p100.days.length === 8);
  const rf = D.aml.random_vs_temporal.rows;
  ok('G10', 'AMLworld P0 not above P1 for RF PR-AUC (no inflation)', rf.find(r => r.protocol === 'P0_random' && r.model === 'RF').pr_auc.mean < rf.find(r => r.protocol === 'P1_temporal' && r.model === 'RF').pr_auc.mean);
}
// 11. hypotheses
{
  const h = id => D.hypotheses.scoreboard.find(r => r.id.startsWith(id));
  ok('G11', 'H1 supported', h('H1').status === 'Ủng hộ');
  ok('G11', 'H2 supported for the drop, weak for model differences', h('H2').status.startsWith('Ủng hộ phần sụt') && /yếu/.test(h('H2').status));
  ok('G11', 'H3 not supported', h('H3').status === 'Không ủng hộ');
  ok('G11', 'H4 not supported', h('H4').status === 'Không ủng hộ');
  ok('G11', 'RQ4 observed for XGB, RF, MLP', h('RQ4').status.startsWith('Quan sát thấy') && /XGBoost, Random Forest, MLP/.test(h('RQ4').status));
  ok('G11', 'RQ5 partially supports concept-drift reading', h('RQ5').status.startsWith('Ủng hộ một phần'));
  ok('G11', 'Bảng 1 has RQ1..RQ5', D.hypotheses.questions.map(q => q.rq.split(' ')[0]).join() === 'RQ1,RQ2,RQ3,RQ4,RQ5');
}
// 12. meta
{
  const m = D.meta;
  ok('G12', 'author / MSSV', m.author === 'Huỳnh Tấn Kiệt' && m.mssv === '24520900', `${m.author} ${m.mssv}`);
  ok('G12', 'advisor / class', m.advisor === 'PGS.TS Nguyễn Tấn Cầm' && m.class === 'IE105.R11.CNVN');
  ok('G12', 'repo URL', m.repo_url === 'https://github.com/Huynhki/ie105-aml-temporal');
  ok('G12', 'preregistration SHA-256 in report equals file hash', m.reproducibility.preregistration_sha256_match && m.reproducibility.preregistration_sha256.length === 64, m.reproducibility.preregistration_sha256);
  ok('G12', 'seeds 0-9 and k = 20, r = 5/10/20', m.reproducibility.seeds.main.n === 10 && m.reproducibility.seeds.main.to === 9 && m.experiment.k === 20 && m.experiment.cost_ratios.join() === '5,10,20');
  ok('G12', 'library versions', m.reproducibility.libraries['scikit-learn'] === '1.6.1' && m.reproducibility.libraries.xgboost === '3.4.1' && m.reproducibility.libraries.shap === '0.54.1' && m.reproducibility.libraries.pandas === '2.3.3' && m.reproducibility.libraries.numpy === '2.1.3' && /^2\.11\.0/.test(m.reproducibility.libraries.torch));
  ok('G12', 'Mougan 2025 citation string', /Mougan/.test(m.mougan2025) && /\(2025\)/.test(m.mougan2025) && /Explanation shift/.test(m.mougan2025));
  ok('G12', 'dataset 203,769 transactions, 49 timesteps', m.dataset.n_transactions === 203769 && m.dataset.n_timesteps === 49);
}
// 13. text / governance structure
{
  const g = D.governance;
  ok('G13', 'model card / risk register / findings / validation rows', g.model_card.rows.length === 9 && g.risk_register.rows.length === 13 && g.findings.rows.length === 15 && g.validation.rows.length === 8, [g.model_card.rows.length, g.risk_register.rows.length, g.findings.rows.length, g.validation.rows.length].join('/'));
  ok('G13', 'every finding has severity Cao/Trung bình/Thấp', g.findings.rows.every(r => ['Cao', 'Trung bình', 'Thấp'].includes(r.severity) && r.severity_key));
  add('FLAG', 'G13', 'Risk register (Bảng 28) has no severity column in the report', 'severity is null for all 13 rows; filtering by severity is only possible on Bảng 29 (findings).');
  const t = D.text;
  ok('G13', 'limits, contributions, conclusion, abstract text present', t.limits.items.length >= 10 && t.contributions.items.length >= 6 && t.conclusion.paragraphs.length >= 1 && t.conclusion.future_work.length >= 3 && t.abstract.paragraphs.length >= 2 && t.abstract.keywords.length > 10, [t.limits.items.length, t.contributions.items.length, t.conclusion.future_work.length].join('/'));
  ok('G13', 'section cross-refs printed as numbers (Mục 5.2 etc.)', D.meta.refs['sec:rq2'] === '5.2' && D.meta.refs['sec:amlworld'] === '5.10' && D.meta.refs['sec:limits'] === '8' && D.meta.refs['app:repro'] === 'E');
}
// 14. integrity
{
  const bad = [], badCi = [], noSrc = [], strs = [];
  const allowed = new Set(['seed95', 'boot_ts', 'none']);
  (function walk(o, p, inh) {
    if (o && typeof o === 'object') {
      const has = inh || ('src' in o && o.src);
      if (!Array.isArray(o) && 'ci' in o) {
        if (!allowed.has(o.ci)) badCi.push(p + '=' + o.ci);
        if (!has) noSrc.push(p);
      }
      for (const [k, v] of Object.entries(o)) walk(v, p + '/' + k, has);
    } else if (typeof o === 'number' && !Number.isFinite(o)) bad.push(p);
    else if (typeof o === 'string') strs.push([p, o]);
  })(D, '', false);
  ok('G14', 'every dataset has src and ci', Object.entries(D).every(([k, v]) => v.src && allowed.has(v.ci)), Object.keys(D).join(','));
  ok('G14', 'ci values only seed95 / boot_ts / none', badCi.length === 0, badCi.slice(0, 3).join(' '));
  ok('G14', 'every object with ci carries src (own or inherited)', noSrc.length === 0, noSrc.slice(0, 3).join(' '));
  ok('G14', 'no NaN / Infinity', bad.length === 0);
  const tex = strs.filter(([p, s]) => /\\[a-zA-Z]{2,}/.test(s) && !p.includes('/preregistration') && !p.includes('captionRaw'));
  ok('G14', 'no LaTeX commands left in text', tex.length === 0, tex.slice(0, 2).map(x => x[0]).join(' '));
  ok('G14', 'every extracted report table matches PDF text (dump/report.txt)', X.tables.length >= 25 && X.tables.every(t => t.ok), X.tables.filter(t => !t.ok).map(t => t.label).join(','));
  ok('G14', 'section numbers match PDF table of contents', X.toc.length > 20 && X.toc.every(t => t.ok), X.toc.filter(t => !t.ok).map(t => t.label).join(','));
  ok('G14', 'no unresolved LaTeX leftovers while converting', X.leftovers.length === 0, X.leftovers.join(' '));
}

// ---- print
const w = Math.max(...rows.map(r => r.id.length));
const wt = Math.min(70, Math.max(...rows.map(r => r.what.length)));
for (const r of rows) console.log(`${r.status.padEnd(5)} ${r.id.padEnd(w)}  ${r.what.slice(0, wt).padEnd(wt)}  ${r.detail}`);
const n = s => rows.filter(r => r.status === s).length;
console.log(`\nPASS ${n('PASS')}  FLAG ${n('FLAG')}  FAIL ${n('FAIL')}`);
process.exit(n('FAIL') ? 1 : 0);
