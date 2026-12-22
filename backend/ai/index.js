/**
 * ResQnow — Single AI Module Entry Point
 * Exports the AI Accident Severity Classification Agent.
 */
const {
  classifyAccidentSeverity,
  ruleBasedFallback,
  getModelInfo
} = require('./severityClassifier');

module.exports = {
  classifyAccidentSeverity,
  ruleBasedFallback,
  getModelInfo
};
