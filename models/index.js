// Barrel export for all 21 FloodGuard MongoDB collections
module.exports = {
  User: require('./User'),
  CitizenProfile: require('./CitizenProfile'),
  EocProfile: require('./EocProfile'),
  CitizenLocation: require('./CitizenLocation'),
  District: require('./District'),
  MonitoringArea: require('./MonitoringArea'),
  FloodObservation: require('./FloodObservation'),
  WeatherObservation: require('./WeatherObservation'),
  RiverObservation: require('./RiverObservation'),
  Resource: require('./Resource'),
  CommunityReport: require('./CommunityReport'),
  RoadCondition: require('./RoadCondition'),
  EmergencyRequest: require('./EmergencyRequest'),
  Alert: require('./Alert'),
  Notification: require('./Notification'),
  ContactLog: require('./ContactLog'),
  RoadNode: require('./RoadNode'),
  RoadEdge: require('./RoadEdge'),
  PopulationExposure: require('./PopulationExposure'),
  PriorityAssessment: require('./PriorityAssessment'),
  AuditLog: require('./AuditLog')
};
