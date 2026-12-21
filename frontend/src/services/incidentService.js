import { fetchApi } from './api';

export const triggerEmergencyIncident = async (payload) => {
  return await fetchApi('/emergency/trigger', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
};

export const sendTelemetryBatch = async (sessionId, telemetryBatch) => {
  return await fetchApi('/emergency/telemetry', {
    method: 'POST',
    body: JSON.stringify({ sessionId, telemetryBatch })
  });
};

export const resolveIncident = async (incidentId, outcome = 'resolved') => {
  return await fetchApi(`/emergency/resolve/${incidentId}`, {
    method: 'POST',
    body: JSON.stringify({ outcome })
  });
};
