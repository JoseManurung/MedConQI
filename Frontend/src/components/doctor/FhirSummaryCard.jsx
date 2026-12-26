import React from 'react';
import ScienceIcon from '@mui/icons-material/Science';
import PsychologyIcon from '@mui/icons-material/Psychology';

import { useLanguage } from '../../context/LanguageContext';
import {
  localizeBiomarkerName,
  localizeConditionName,
  localizeInterpretation,
  localizeRiskLevel,
  localizeRoutingReason,
  localizeShapFactorLabel,
  localizeShapFeatureTitle,
  localizeSpecialty,
} from '../../utils/formatters';

const FhirSummaryCard = ({ fhirData, onClose }) => {
  const { lang, t } = useLanguage();

  if (!fhirData) return null;

  const entries = fhirData.fhirBundle?.entries || [];
  const conditions = entries
    .map((e) => e.resource)
    .filter((r) => r?.resourceType === 'Condition');
  const observations = entries
    .map((e) => e.resource)
    .filter((r) => r?.resourceType === 'Observation');

  const noShow = fhirData.noShowRisk || {};
  const triage = fhirData.triageMetadata || {};

  return (
    <div
      className="modal d-block"
      tabIndex="-1"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.78)', overflowY: 'auto' }}
    >
      <div className="modal-dialog modal-xl modal-dialog-scrollable my-3">
        <div
          className="modal-content p-2"
          style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
        >
          <div className="modal-header border-secondary border-opacity-25 flex-shrink-0">
            <div className="d-flex align-items-center gap-2">
              <ScienceIcon className="text-info" />
              <h5 className="modal-title fw-bold mb-0">{t.doctor.fhirModalTitle}</h5>
            </div>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>

          <div
            className="modal-body d-grid gap-4"
            style={{ overflowY: 'auto', flex: '1 1 auto' }}
          >
            {/* Triage Overview */}
            <div className="med-surface p-3 d-flex flex-wrap justify-content-between align-items-center gap-3">
              <div>
                <div className="small med-muted">{t.doctor.chiefComplaint}</div>
                <div className="fw-semibold">
                  {fhirData.translatedComplaint || fhirData.patientComplaint || '-'}
                </div>
                {triage.routingReason && (
                  <div className="small text-info mt-1">
                    {localizeRoutingReason(triage.routingReason, lang)}
                  </div>
                )}
              </div>
              <div className="d-flex flex-wrap gap-2">
                {triage.isRedFlag && (
                  <span className="badge text-bg-danger fs-6">
                    {t.doctor.redFlagEmergency}
                  </span>
                )}
                <span className="badge text-bg-info text-dark fs-6">
                  {localizeSpecialty(triage.recommendedSpecialty || 'General Practice', lang)} &bull;{' '}
                  {triage.estimatedDurationMinutes || 15} {t.common.mins}
                </span>
              </div>
            </div>

            {/* Conditions with NegEx Polarity */}
            <div>
              <h6 className="fw-bold mb-2">{t.doctor.conditionsTitle}</h6>
              {conditions.length === 0 ? (
                <div className="small med-muted">{t.doctor.noConditions}</div>
              ) : (
                <div className="d-flex flex-wrap gap-2">
                  {conditions.map((cond, idx) => {
                    const verCode = cond.verificationStatus?.coding?.[0]?.code;
                    const isNegated = verCode === 'refuted';
                    return (
                      <span
                        key={cond.id || idx}
                        className={`badge rounded-pill px-3 py-2 ${
                          isNegated
                            ? 'border border-secondary text-secondary bg-transparent'
                            : 'text-bg-warning text-dark'
                        }`}
                      >
                        {localizeConditionName(cond.code?.text, lang)} ({cond.code?.coding?.[0]?.code}) &mdash;{' '}
                        {isNegated ? t.doctor.refuted : t.doctor.confirmed}
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Observations (LOINC Biomarkers) */}
            <div>
              <h6 className="fw-bold mb-2">{t.doctor.observationsTitle}</h6>
              {observations.length === 0 ? (
                <div className="small med-muted">{t.doctor.noObservations}</div>
              ) : (
                <div className="table-responsive med-surface p-2">
                  <table className="table table-sm align-middle mb-0">
                    <thead>
                      <tr>
                        <th>{t.doctor.biomarker}</th>
                        <th>{t.doctor.loinc}</th>
                        <th>{t.doctor.value}</th>
                        <th>{t.doctor.reference}</th>
                        <th>{t.doctor.interpretation}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {observations.map((obs, idx) => {
                        const interpCode = obs.interpretation?.[0]?.coding?.[0]?.code;
                        const interpDisplay = obs.interpretation?.[0]?.coding?.[0]?.display;
                        const valText = obs.valueQuantity
                          ? `${obs.valueQuantity.value} ${obs.valueQuantity.unit}`
                          : obs.valueString || '-';
                        return (
                          <tr key={obs.id || idx}>
                            <td className="fw-semibold">
                              {localizeBiomarkerName(obs.code?.text, lang)}
                            </td>
                            <td>
                              <code>{obs.code?.coding?.[0]?.code}</code>
                            </td>
                            <td className="fw-semibold">{valText}</td>
                            <td className="small med-muted">
                              {obs.referenceRange?.[0]?.text || '-'}
                            </td>
                            <td>
                              <span
                                className={`badge ${
                                  interpCode === 'A' ? 'text-bg-danger' : 'text-bg-success'
                                }`}
                              >
                                {localizeInterpretation(interpDisplay || interpCode, lang)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* SHAP Explainable No-Show Risk */}
            <div>
              <div className="d-flex align-items-center gap-2 mb-2">
                <PsychologyIcon className="text-info" fontSize="small" />
                <h6 className="fw-bold mb-0">{t.doctor.shapTitle}</h6>
                <span
                  className={`badge ms-2 ${
                    noShow.riskLevel === 'HIGH'
                      ? 'text-bg-danger'
                      : noShow.riskLevel === 'MEDIUM'
                      ? 'text-bg-warning'
                      : 'text-bg-success'
                  }`}
                >
                  {localizeRiskLevel(noShow.riskLevel || 'LOW', lang)} (
                  {Math.round((noShow.probability || 0) * 100)}%)
                </span>
              </div>

              <div className="row g-2">
                {(noShow.shapTopFactors || []).map((factor, idx) => {
                  const isPositiveRisk = String(factor.impact || '').startsWith('+');
                  return (
                    <div className="col-md-4" key={idx}>
                      <div className="med-surface p-2 px-3">
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="small fw-semibold">
                            {localizeShapFeatureTitle(factor.feature, lang)}
                          </span>
                          <span
                            className={`badge ${
                              isPositiveRisk ? 'text-bg-danger' : 'text-bg-success'
                            }`}
                          >
                            {factor.impact}
                          </span>
                        </div>
                        <div className="small med-muted mt-1">
                          {localizeShapFactorLabel(factor.label, lang)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="modal-footer border-secondary border-opacity-25 flex-shrink-0">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              {t.common.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FhirSummaryCard;
